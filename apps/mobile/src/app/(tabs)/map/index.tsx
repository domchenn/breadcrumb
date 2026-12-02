/**
 * Map tab (redesign, Map · Prototype Functional): Boston on Apple Maps with every trail as
 * a photo pin at its first stop, your blue dot (read on the phone only, never stored) and
 * Center on me. A floating search bar narrows the trails; the round button opens the
 * same filter sheet as Explore. The sheet has three positions (drag or tap the handle):
 * peek ("N trails in view", quick filters, a hint), cards (swipe them and the map glides
 * to that pin, like Resy), and the full list. Selecting a trail fades the others and
 * draws its real walking / cycling / driving route with numbered stops (no line for
 * bus, T or ferry legs). Tapping the map clears it; tapping the selected card opens it.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Animated, FlatList, PanResponder, Pressable, StyleSheet, TextInput, useWindowDimensions, View } from 'react-native'
import { useRouter } from 'expo-router'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import MapView, { Marker, Polyline, type Region } from 'react-native-maps'
import { LocateFixed, Search, SlidersHorizontal } from 'lucide-react-native'
import type { FeedTrail, TrailDetail } from '@breadcrumb/contracts'
import { AppText } from '@/components/AppText'
import { StateView } from '@/components/StateView'
import { FilterSheet } from '@/features/explore/FilterSheet'
import { activeFilterCount, matchesSearch, NO_FILTERS, type Filters } from '@/features/explore/filters'
import { fetchTrails, useSaving, type TrailsState } from '@/features/explore/trailData'
import { CARD_WIDTH, MapTrailCard } from '@/features/map/MapTrailCard'
import { PhotoPin } from '@/features/map/PhotoPin'
import { api } from '@/lib/api'
import { tapLight } from '@/lib/haptics'
import { useSession } from '@/lib/session'
import { useStopRoutes } from '@/lib/travelRoutes'
import { colors, fonts, radius, text } from '@/theme/tokens'

/** Boston, between Back Bay, Cambridge and downtown. */
const BOSTON: Region = { latitude: 42.355, longitude: -71.075, latitudeDelta: 0.09, longitudeDelta: 0.09 }
/** How close the map zooms when it glides to a trail. */
const NEAR = { latitudeDelta: 0.025, longitudeDelta: 0.025 }
const CARD_GAP = 14
/** Apple's tab bar, above the home indicator. */
const TAB_BAR = 49

type Snap = 'peek' | 'half' | 'full'
type Pin = { trail: FeedTrail; latitude: number; longitude: number }

/** The design's quick filters on the sheet: each sets one filter, tap again to clear it. */
const QUICK: { label: string; on: (f: Filters) => boolean; toggle: (f: Filters) => Partial<Filters> }[] = [
  { label: 'Food', on: (f) => f.category === 'food_drink', toggle: (f) => ({ category: f.category === 'food_drink' ? null : 'food_drink' }) },
  { label: 'Free', on: (f) => f.cost === 0, toggle: (f) => ({ cost: f.cost === 0 ? null : 0 }) },
  { label: 'Under 2 hr', on: (f) => f.maxMinutes === 120, toggle: (f) => ({ maxMinutes: f.maxMinutes === 120 ? null : 120 }) },
  { label: 'Late night', on: (f) => f.late, toggle: (f) => ({ late: !f.late }) },
]

const inRegion = (pin: Pin, r: Region) =>
  Math.abs(pin.latitude - r.latitude) <= r.latitudeDelta / 2 && Math.abs(pin.longitude - r.longitude) <= r.longitudeDelta / 2

export default function MapScreen() {
  const router = useRouter()
  const insets = useSafeAreaInsets()
  const { height } = useWindowDimensions()
  const { session } = useSession()
  const userId = session?.user.id ?? null
  const saving = useSaving(userId)
  const map = useRef<MapView>(null)
  const cards = useRef<FlatList<Pin>>(null)

  const [filters, setFilters] = useState<Filters>(NO_FILTERS)
  const [query, setQuery] = useState('')
  const [sheetOpen, setSheetOpen] = useState(false)
  const [result, setResult] = useState<{ key: string; state: TrailsState } | null>(null)
  const [attempt, setAttempt] = useState(0)
  const [region, setRegion] = useState<Region>(BOSTON)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [me, setMe] = useState<{ latitude: number; longitude: number } | null>(null)
  const [detail, setDetail] = useState<TrailDetail | null>(null)

  // ---------------------------------------------------------------- trails
  const key = JSON.stringify([filters, userId, attempt])
  const state = useMemo<TrailsState>(() => (result?.key === key ? result.state : { status: 'loading' }), [result, key])
  useEffect(() => {
    let cancelled = false
    fetchTrails(filters, userId !== null).then((next) => !cancelled && setResult({ key, state: next }))
    return () => {
      cancelled = true
    }
  }, [filters, userId, key])

  const pins = useMemo<Pin[]>(() => {
    if (state.status !== 'ready') return []
    return state.trails
      .filter((t) => matchesSearch(t, query))
      .flatMap((trail) => {
        const start = trail.places.find((p) => p.latitude !== null && p.longitude !== null)
        return start ? [{ trail, latitude: start.latitude!, longitude: start.longitude! }] : []
      })
  }, [state, query])
  const inView = useMemo(() => pins.filter((p) => inRegion(p, region)), [pins, region])

  // The selected trail's stops, for its real route (the feed has no stop ids).
  useEffect(() => {
    if (!api || !selectedId) return
    let cancelled = false
    api
      .getTrail(selectedId)
      .then((d) => !cancelled && setDetail(d))
      .catch(() => undefined)
    return () => {
      cancelled = true
    }
  }, [selectedId])
  const shownDetail = detail && detail.id === selectedId ? detail : null
  const routes = useStopRoutes(shownDetail?.stops ?? [])

  // ---------------------------------------------------------------- the sheet
  const bottom = TAB_BAR + insets.bottom
  const fullHeight = height - insets.top - 70
  const visible = useMemo<Record<Snap, number>>(() => ({ peek: 150 + bottom, half: 300 + bottom, full: fullHeight }), [bottom, fullHeight])
  const yOf = useCallback((s: Snap) => fullHeight - visible[s], [fullHeight, visible])
  const [snap, setSnapState] = useState<Snap>('peek')
  const [offset] = useState(() => new Animated.Value(fullHeight - (150 + bottom)))

  const setSnap = useCallback(
    (next: Snap) => {
      setSnapState(next)
      Animated.spring(offset, { toValue: yOf(next), useNativeDriver: true, bounciness: 2, speed: 14 }).start()
    },
    [offset, yOf],
  )

  const pan = useMemo(() => {
    let start = 0
    const order: Snap[] = ['full', 'half', 'peek']
    return PanResponder.create({
      onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dy) > 6,
      onPanResponderGrant: () => {
        offset.stopAnimation((value) => {
          start = value
        })
      },
      onPanResponderMove: (_, g) => offset.setValue(Math.min(yOf('peek'), Math.max(0, start + g.dy))),
      onPanResponderRelease: (_, g) => {
        const at = start + g.dy
        // A flick moves one position; otherwise the nearest one.
        let next = order.reduce((best, s) => (Math.abs(yOf(s) - at) < Math.abs(yOf(best) - at) ? s : best), 'peek' as Snap)
        if (g.vy < -0.5) next = at > yOf('half') ? 'half' : 'full'
        if (g.vy > 0.5) next = at < yOf('half') ? 'half' : 'peek'
        tapLight()
        setSnap(next)
      },
    })
  }, [offset, yOf, setSnap])

  const cycle = () => {
    tapLight()
    setSnap(snap === 'peek' ? 'half' : snap === 'half' ? 'full' : 'peek')
  }

  // ---------------------------------------------------------------- selecting
  const select = useCallback(
    (pin: Pin, scrollCards: boolean) => {
      tapLight()
      setSelectedId(pin.trail.id)
      if (snap === 'peek') setSnap('half')
      map.current?.animateToRegion({ latitude: pin.latitude, longitude: pin.longitude, ...NEAR }, 350)
      const index = inView.findIndex((p) => p.trail.id === pin.trail.id)
      if (scrollCards && index >= 0) cards.current?.scrollToOffset({ offset: index * (CARD_WIDTH + CARD_GAP), animated: true })
    },
    [snap, setSnap, inView],
  )

  const clear = () => {
    if (!selectedId && snap === 'peek') return
    setSelectedId(null)
    setSnap('peek')
  }

  const neighborhoods = useNeighborhoodList()
  const filtersOn = activeFilterCount(filters) > 0
  const count = inView.length

  return (
    <View style={styles.screen}>
      <MapView
        ref={map}
        style={StyleSheet.absoluteFill}
        initialRegion={BOSTON}
        showsUserLocation
        showsMyLocationButton={false}
        showsPointsOfInterests={false}
        showsCompass={false}
        userInterfaceStyle="light"
        mapPadding={{ top: insets.top + 60, right: 0, bottom: visible[snap === 'full' ? 'half' : snap], left: 0 }}
        onUserLocationChange={(e) => {
          const c = e.nativeEvent.coordinate
          if (c && !me) setMe({ latitude: c.latitude, longitude: c.longitude })
        }}
        // Only your own panning changes which trails are "in view", so gliding to a pin
        // doesn't reshuffle the cards you're swiping.
        onRegionChangeComplete={(next, details) => {
          if (details?.isGesture) setRegion(next)
        }}
        onPress={(e) => {
          if (e.nativeEvent.action !== 'marker-press') clear()
        }}
      >
        {shownDetail?.stops.map((stop) => {
          const route = routes[stop.id]
          return route ? (
            <Polyline
              key={stop.id}
              coordinates={route.coordinates}
              strokeColor={colors.crumb}
              strokeWidth={4}
              lineCap="round"
              lineJoin="round"
              lineDashPattern={[1, 8]}
            />
          ) : null
        })}
        {shownDetail?.stops.slice(1).map((stop, i) =>
          stop.latitude !== null && stop.longitude !== null ? (
            <Marker key={`stop-${stop.id}`} coordinate={{ latitude: stop.latitude, longitude: stop.longitude }} anchor={{ x: 0.5, y: 0.5 }} tracksViewChanges={false}>
              <View style={styles.stopPin}>
                <AppText style={styles.stopNumber}>{i + 2}</AppText>
              </View>
            </Marker>
          ) : null,
        )}
        {pins.map((pin) => (
          <PhotoPin
            key={pin.trail.id}
            trail={pin.trail}
            latitude={pin.latitude}
            longitude={pin.longitude}
            selected={pin.trail.id === selectedId}
            dimmed={selectedId !== null && pin.trail.id !== selectedId}
            onPress={() => select(pin, true)}
          />
        ))}
      </MapView>

      <View style={[styles.top, { top: insets.top + 6 }]}>
        <View style={[styles.glass, styles.searchBar]}>
          <Search size={18} strokeWidth={2} color={colors.ink2} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Search a place or neighborhood"
            placeholderTextColor={colors.ink2}
            accessibilityLabel="Search trails"
            returnKeyType="search"
            clearButtonMode="while-editing"
            autoCorrect={false}
            style={styles.searchInput}
          />
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={filtersOn ? 'Filters, some on' : 'Filters'}
          onPress={() => setSheetOpen(true)}
          style={[styles.glass, styles.filterButton]}
        >
          <SlidersHorizontal size={20} strokeWidth={2} color={colors.ink} />
          {filtersOn ? <View style={styles.dot} /> : null}
        </Pressable>
      </View>

      {me ? (
        // Rides 12 pt above the sheet's top edge as it moves.
        <Animated.View style={[styles.locateWrap, { bottom: fullHeight + 12, transform: [{ translateY: offset }] }]} pointerEvents="box-none">
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Center on me"
            onPress={() => {
              tapLight()
              map.current?.animateToRegion({ ...me, ...NEAR }, 350)
            }}
            style={[styles.glass, styles.locate]}
          >
            <LocateFixed size={20} strokeWidth={2} color={colors.blue} />
          </Pressable>
        </Animated.View>
      ) : null}

      <Animated.View style={[styles.sheet, { height: fullHeight, transform: [{ translateY: offset }] }]}>
        <View {...pan.panHandlers}>
          <Pressable accessibilityRole="button" accessibilityLabel="Resize sheet" onPress={cycle} style={styles.handleArea}>
            <View style={styles.handle} />
          </Pressable>
          <View style={styles.sheetTitleRow}>
            <AppText style={styles.sheetTitle}>
              {state.status === 'loading' ? 'Loading trails…' : `${count} ${count === 1 ? 'trail' : 'trails'} in view`}
            </AppText>
          </View>
          <FlatList
            horizontal
            data={QUICK}
            keyExtractor={(q) => q.label}
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chips}
            style={snap === 'full' ? styles.chipsLine : undefined}
            ListHeaderComponent={
              <Pressable accessibilityRole="button" onPress={() => setSheetOpen(true)} style={[styles.chip, styles.chipFilters]}>
                <SlidersHorizontal size={15} strokeWidth={2} color={colors.ink} />
                <AppText style={[styles.chipText, styles.chipTextStrong]}>Filters</AppText>
              </Pressable>
            }
            renderItem={({ item }) => {
              const on = item.on(filters)
              return (
                <Pressable
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: on }}
                  onPress={() => {
                    tapLight()
                    setFilters((f) => ({ ...f, ...item.toggle(f) }))
                  }}
                  style={[styles.chip, on && styles.chipOn]}
                >
                  <AppText style={[styles.chipText, on && styles.chipTextOn]}>{item.label}</AppText>
                </Pressable>
              )
            }}
          />
        </View>

        {state.status === 'error' ? (
          <StateView
            kind="message"
            title="Couldn’t load trails"
            body="Check your connection and try again."
            action={{ label: 'Try again', onPress: () => setAttempt((n) => n + 1) }}
          />
        ) : state.status === 'signin' ? (
          <StateView
            kind="message"
            title="See what’s trending"
            body="Log in to sort trails by what people are doing lately."
            action={{ label: 'Log in', onPress: () => router.push('/sign-in') }}
          />
        ) : snap === 'peek' ? (
          <AppText style={styles.hint}>
            {count === 0 && state.status === 'ready' ? 'No trails here. Move the map or change the filters.' : 'Tap a pin, or pull up to see the list.'}
          </AppText>
        ) : snap === 'half' ? (
          <FlatList
            ref={cards}
            horizontal
            data={inView}
            keyExtractor={(pin) => pin.trail.id}
            showsHorizontalScrollIndicator={false}
            snapToInterval={CARD_WIDTH + CARD_GAP}
            decelerationRate="fast"
            contentContainerStyle={styles.cards}
            getItemLayout={(_, index) => ({ length: CARD_WIDTH + CARD_GAP, offset: (CARD_WIDTH + CARD_GAP) * index, index })}
            // A swipe settles on a card: move the map to its pin.
            onMomentumScrollEnd={(e) => {
              const index = Math.min(inView.length - 1, Math.max(0, Math.round(e.nativeEvent.contentOffset.x / (CARD_WIDTH + CARD_GAP))))
              const pin = inView[index]
              if (pin && pin.trail.id !== selectedId) select(pin, false)
            }}
            ListEmptyComponent={<AppText style={styles.hint}>No trails here. Move the map or change the filters.</AppText>}
            renderItem={({ item }) => (
              <MapTrailCard
                trail={item.trail}
                variant="card"
                selected={item.trail.id === selectedId}
                saved={saving.statusOf(item.trail.id) !== null}
                onToggleSave={() => void saving.toggle(item.trail.id)}
                onPress={() => (item.trail.id === selectedId ? router.push(`/trail/${item.trail.id}`) : select(item, true))}
              />
            )}
          />
        ) : (
          <FlatList
            data={inView}
            keyExtractor={(pin) => pin.trail.id}
            contentContainerStyle={[styles.list, { paddingBottom: bottom + 24 }]}
            ListEmptyComponent={<AppText style={styles.hint}>No trails here. Move the map or change the filters.</AppText>}
            renderItem={({ item }) => (
              <MapTrailCard
                trail={item.trail}
                variant="row"
                saved={saving.statusOf(item.trail.id) !== null}
                onToggleSave={() => void saving.toggle(item.trail.id)}
                onPress={() => router.push(`/trail/${item.trail.id}`)}
              />
            )}
          />
        )}
      </Animated.View>

      <FilterSheet
        open={sheetOpen}
        filters={filters}
        neighborhoods={neighborhoods}
        onClose={() => setSheetOpen(false)}
        onApply={(next) => {
          setFilters(next)
          setSheetOpen(false)
        }}
      />
    </View>
  )
}

/** Neighborhoods with a published trail, for the filter sheet (loaded once). */
function useNeighborhoodList(): string[] {
  const [list, setList] = useState<string[]>([])
  useEffect(() => {
    let cancelled = false
    api
      ?.getNeighborhoods()
      .then((names) => !cancelled && setList(names))
      .catch(() => undefined)
    return () => {
      cancelled = true
    }
  }, [])
  return list
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.sand },
  top: { position: 'absolute', left: 12, right: 12, flexDirection: 'row', gap: 8 },
  glass: {
    backgroundColor: 'rgba(250,249,246,0.94)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.75)',
    shadowColor: colors.ink,
    shadowOpacity: 0.14,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 8 },
  },
  searchBar: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10, height: 48, paddingHorizontal: 16, borderRadius: 999 },
  searchInput: { flex: 1, fontFamily: fonts.regular, fontSize: text.base, color: colors.ink },
  filterButton: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
  dot: {
    position: 'absolute',
    top: 4,
    right: 4,
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: colors.crumbStrong,
    borderWidth: 2,
    borderColor: colors.white,
  },
  locateWrap: { position: 'absolute', right: 14 },
  locate: { width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center' },
  stopPin: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: colors.white,
    borderWidth: 2.5,
    borderColor: colors.crumb,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stopNumber: { fontFamily: fonts.bold, fontSize: text.xxs, color: colors.ink },
  sheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: colors.white,
    borderTopLeftRadius: radius.sheet,
    borderTopRightRadius: radius.sheet,
    shadowColor: colors.ink,
    shadowOpacity: 0.14,
    shadowRadius: 15,
    shadowOffset: { width: 0, height: -8 },
  },
  handleArea: { alignItems: 'center', paddingTop: 10, paddingBottom: 6 },
  handle: { width: 40, height: 5, borderRadius: 3, backgroundColor: colors.lineStrong },
  sheetTitleRow: { paddingHorizontal: 18, paddingTop: 2, paddingBottom: 10 },
  sheetTitle: { fontFamily: fonts.extrabold, fontSize: 19, color: colors.ink, letterSpacing: -0.4 },
  chips: { gap: 8, paddingHorizontal: 18, paddingBottom: 14 },
  chipsLine: { borderBottomWidth: 1, borderBottomColor: colors.line },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 34,
    paddingHorizontal: 13,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.lineStrong,
    backgroundColor: colors.white,
  },
  chipFilters: { borderColor: colors.ink, marginRight: 8 },
  chipOn: { backgroundColor: colors.ink, borderColor: colors.ink },
  chipText: { fontFamily: fonts.regular, fontSize: 14, color: colors.ink2 },
  chipTextStrong: { fontFamily: fonts.semibold, color: colors.ink },
  chipTextOn: { fontFamily: fonts.semibold, color: colors.white },
  hint: { paddingHorizontal: 18, paddingTop: 2, fontFamily: fonts.regular, fontSize: text.sm, color: colors.muted },
  cards: { gap: CARD_GAP, paddingHorizontal: 18, paddingTop: 4 },
  list: { paddingHorizontal: 18 },
})
