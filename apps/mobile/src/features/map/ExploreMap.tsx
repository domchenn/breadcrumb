/**
 * Explore's map (prototype Explore board): a sheet with rounded corners that slides up
 * over the feed from the Map pill. Boston on Apple Maps with each trail as a photo pin at
 * its first stop and your blue dot (read on the phone only, never stored). A glass
 * "Search this area" bar and Filters share Explore's search and filters. Trail cards
 * swipe along the bottom: the card in the middle marks its pin (orange frame), and
 * tapping a pin scrolls to its card; tapping a card opens the trail. When trails are off
 * screen, a bubble at the map's edge ("Allston · 1") points the way; tapping it picks the
 * nearest one and brings it into view. Drag the handle (or the search row) down, or tap
 * the dimmed strip above, to go back to the feed (the board's 450 ms slide both ways, on
 * the UI thread). The map mounts once Explore has settled, so the first slide is smooth.
 */
import { useEffect, useMemo, useRef, useState } from 'react'
import { FlatList, Pressable, StyleSheet, TextInput, useWindowDimensions, View } from 'react-native'
import { useRouter } from 'expo-router'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Gesture, GestureDetector } from 'react-native-gesture-handler'
import Reanimated, { Easing, Extrapolation, interpolate, runOnJS, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated'
import MapView, { type Region } from 'react-native-maps'
import { ListFilter, MapPin, Search } from 'lucide-react-native'
import type { FeedTrail } from '@breadcrumb/contracts'
import { AppText } from '@/components/AppText'
import { activeFilterCount, matchesSearch, type Filters } from '@/features/explore/filters'
import { fetchTrails, type TrailsState } from '@/features/explore/trailData'
import { tapLight } from '@/lib/haptics'
import { useSession } from '@/lib/session'
import { colors, fonts, text } from '@/theme/tokens'
import { CARD_WIDTH, MapTrailCard } from './MapTrailCard'
import { PhotoPin } from './PhotoPin'

/** Boston, between Back Bay, Cambridge and downtown. */
const BOSTON: Region = { latitude: 42.355, longitude: -71.075, latitudeDelta: 0.09, longitudeDelta: 0.09 }
const CARD_GAP = 10
/** How far down the handle must be dragged to close (the board's 110 px). */
const CLOSE_DRAG = 110
/** The board's slide: 450 ms, cubic-bezier(0.2, 0.8, 0.2, 1). */
const SLIDE = { duration: 450, easing: Easing.bezier(0.2, 0.8, 0.2, 1) }
/** Room the off-screen bubble keeps from the map's edges. */
const EDGE = 10

type SheetDrag = ReturnType<typeof Gesture.Pan>

type Pin = { trail: FeedTrail; latitude: number; longitude: number }

const inRegion = (pin: Pin, r: Region) =>
  Math.abs(pin.latitude - r.latitude) <= r.latitudeDelta / 2 && Math.abs(pin.longitude - r.longitude) <= r.longitudeDelta / 2

export function ExploreMap({
  open,
  onClose,
  filters,
  query,
  onQuery,
  onOpenFilters,
  bottomInset,
}: {
  open: boolean
  onClose: () => void
  filters: Filters
  query: string
  onQuery: (query: string) => void
  onOpenFilters: () => void
  /** Space taken by the tab bar at the bottom of the screen. */
  bottomInset: number
}) {
  const insets = useSafeAreaInsets()
  const { height } = useWindowDimensions()
  const top = insets.top + 4
  const sheetHeight = height - top
  /** Where the sheet rests when closed: just below the screen (the board's 104%). */
  const closed = sheetHeight * 1.04
  const y = useSharedValue(closed)
  // Mounted once Explore has settled (or when first opened), so the first slide up is smooth.
  const [mounted, setMounted] = useState(open)
  if (open && !mounted) setMounted(true)
  useEffect(() => {
    const timer = setTimeout(() => setMounted(true), 800)
    return () => clearTimeout(timer)
  }, [])

  useEffect(() => {
    y.set(withTiming(open ? 0 : closed, SLIDE))
  }, [open, y, closed])

  // Drag the handle (or the search row) down; past 110 pt, or flicked, it closes.
  const drag = () =>
    Gesture.Pan()
      .activeOffsetY(8)
      .failOffsetX([-20, 20])
      .onUpdate((e) => {
        y.set(Math.max(0, e.translationY))
      })
      .onEnd((e) => {
        if (e.translationY > CLOSE_DRAG || e.velocityY > 800) {
          y.set(withTiming(closed, SLIDE))
          runOnJS(tapLight)()
          runOnJS(onClose)()
        } else {
          y.set(withTiming(0, SLIDE))
        }
      })
  const handleDrag = drag()
  const rowDrag = drag()

  const sheetStyle = useAnimatedStyle(() => ({ transform: [{ translateY: y.get() }] }))
  const scrimStyle = useAnimatedStyle(() => ({ opacity: interpolate(y.get(), [0, 500], [1, 0], Extrapolation.CLAMP) }))

  if (!mounted) return null
  return (
    // Above Explore's floating header (zIndex 2), so the sheet reaches the top with its handle.
    <View style={[StyleSheet.absoluteFill, styles.layer]} pointerEvents={open ? 'box-none' : 'none'}>
      <Reanimated.View style={[styles.scrim, scrimStyle]}>
        <Pressable accessibilityRole="button" accessibilityLabel="Close map" style={StyleSheet.absoluteFill} onPress={onClose} />
      </Reanimated.View>
      <Reanimated.View
        style={[styles.sheet, { top }, sheetStyle]}
        accessibilityViewIsModal={open}
        importantForAccessibility={open ? 'auto' : 'no-hide-descendants'}
      >
        <MapContent handleDrag={handleDrag} rowDrag={rowDrag} filters={filters} query={query} onQuery={onQuery} onOpenFilters={onOpenFilters} bottomInset={bottomInset} />
      </Reanimated.View>
    </View>
  )
}

function MapContent({
  handleDrag,
  rowDrag,
  filters,
  query,
  onQuery,
  onOpenFilters,
  bottomInset,
}: {
  handleDrag: SheetDrag
  rowDrag: SheetDrag
  filters: Filters
  query: string
  onQuery: (query: string) => void
  onOpenFilters: () => void
  bottomInset: number
}) {
  const router = useRouter()
  const userId = useSession().session?.user.id ?? null
  const map = useRef<MapView>(null)
  const cards = useRef<FlatList<Pin>>(null)

  const [result, setResult] = useState<{ key: string; state: TrailsState } | null>(null)
  const [attempt, setAttempt] = useState(0)
  const [region, setRegion] = useState<Region>(BOSTON)
  const [size, setSize] = useState({ width: 0, height: 0 })
  const [selectedId, setSelectedId] = useState<string | null>(null)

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
  // The chosen trail, else the first card (the board opens with one picked).
  const selectedTrailId = (pins.find((p) => p.trail.id === selectedId) ?? pins[0])?.trail.id ?? null

  /** Marks a trail's pin; from a pin tap, also scrolls its card into the middle. */
  const select = (pin: Pin, scrollCards: boolean) => {
    tapLight()
    setSelectedId(pin.trail.id)
    const index = pins.findIndex((p) => p.trail.id === pin.trail.id)
    if (scrollCards && index >= 0) cards.current?.scrollToOffset({ offset: index * (CARD_WIDTH + CARD_GAP), animated: true })
  }

  // ---------------------------------------------------------------- off-screen bubble
  const bubble = useMemo(() => {
    if (size.width === 0) return null
    const outside = pins.filter((p) => !inRegion(p, region))
    if (outside.length === 0 || outside.length === pins.length) return null
    // Screen offset from the middle, in map halves (-1…1 is on screen).
    const offset = (p: Pin) => ({
      x: (p.longitude - region.longitude) / (region.longitudeDelta / 2),
      y: (region.latitude - p.latitude) / (region.latitudeDelta / 2),
    })
    const nearest = outside.reduce((best, p) => (Math.hypot(offset(p).x, offset(p).y) < Math.hypot(offset(best).x, offset(best).y) ? p : best))
    const hood = nearest.trail.neighborhood
    const count = hood ? outside.filter((p) => p.trail.neighborhood === hood).length : 1
    const o = offset(nearest)
    const scale = Math.max(Math.abs(o.x), Math.abs(o.y))
    // Where the line from the middle to the trail crosses the edge.
    return {
      pin: nearest,
      label: `${hood ?? 'More'} · ${count}`,
      x: (size.width / 2) * (1 + o.x / scale),
      y: (size.height / 2) * (1 + o.y / scale),
    }
  }, [pins, region, size])

  const filtersOn = activeFilterCount(filters) > 0
  const cardsBottom = bottomInset + 12
  const message =
    state.status === 'loading'
      ? { text: 'Loading trails…' }
      : state.status === 'error'
        ? { text: 'Couldn’t load trails.', action: { label: 'Try again', onPress: () => setAttempt((n) => n + 1) } }
        : state.status === 'signin'
          ? { text: 'Log in to sort trails by what’s trending.', action: { label: 'Log in', onPress: () => router.push('/sign-in') } }
          : state.status === 'location'
            ? { text: 'Closest needs your location. Allow it in Settings, or change the sort.' }
            : state.status === 'stations'
              ? { text: 'Couldn’t check T stations.', action: { label: 'Try again', onPress: () => setAttempt((n) => n + 1) } }
              : pins.length === 0
                ? { text: 'No trails match. Change the search or the filters.' }
                : null

  return (
    <View style={styles.fill} onLayout={(e) => setSize({ width: e.nativeEvent.layout.width, height: e.nativeEvent.layout.height })}>
      <MapView
        ref={map}
        style={StyleSheet.absoluteFill}
        initialRegion={BOSTON}
        showsUserLocation
        showsMyLocationButton={false}
        showsPointsOfInterests={false}
        showsCompass={false}
        userInterfaceStyle="light"
        onRegionChangeComplete={setRegion}
      >
        {pins.map((pin) => (
          <PhotoPin
            key={pin.trail.id}
            trail={pin.trail}
            latitude={pin.latitude}
            longitude={pin.longitude}
            selected={pin.trail.id === selectedTrailId}
            onPress={() => select(pin, true)}
          />
        ))}
      </MapView>

      {bubble ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${bubble.label} off screen. Show it`}
          onPress={() => {
            select(bubble.pin, true)
            map.current?.animateToRegion({ ...region, latitude: bubble.pin.latitude, longitude: bubble.pin.longitude }, 350)
          }}
          style={[
            styles.glass,
            styles.bubble,
            {
              left: Math.min(Math.max(EDGE, bubble.x - 50), size.width - 110),
              top: Math.min(Math.max(90, bubble.y - 16), size.height - cardsBottom - 150),
            },
          ]}
        >
          <MapPin size={14} strokeWidth={2.25} color={colors.ink} />
          <AppText style={styles.bubbleText}>{bubble.label}</AppText>
        </Pressable>
      ) : null}

      <GestureDetector gesture={handleDrag}>
        <View style={styles.handleArea} accessibilityLabel="Drag down to close the map">
          <View style={styles.handle} />
        </View>
      </GestureDetector>

      <GestureDetector gesture={rowDrag}>
        <View style={styles.top}>
          <View style={[styles.glass, styles.searchBar]}>
            <Search size={18} strokeWidth={2} color={colors.ink2} />
            <TextInput
              value={query}
              onChangeText={onQuery}
              placeholder="Search this area"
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
            onPress={onOpenFilters}
            style={[styles.glass, styles.round]}
          >
            <View>
              <ListFilter size={20} strokeWidth={2.1} color={colors.ink} />
              {filtersOn ? <View style={styles.dot} /> : null}
            </View>
          </Pressable>
        </View>

      </GestureDetector>

      {message ? (
        <View style={[styles.glass, styles.message, { bottom: cardsBottom }]}>
          <AppText style={styles.messageText}>{message.text}</AppText>
          {'action' in message && message.action ? (
            <Pressable accessibilityRole="button" onPress={message.action.onPress} hitSlop={8}>
              <AppText style={styles.messageAction}>{message.action.label}</AppText>
            </Pressable>
          ) : null}
        </View>
      ) : (
        <FlatList
          ref={cards}
          horizontal
          data={pins}
          keyExtractor={(pin) => pin.trail.id}
          showsHorizontalScrollIndicator={false}
          snapToInterval={CARD_WIDTH + CARD_GAP}
          decelerationRate="fast"
          style={[styles.cards, { bottom: cardsBottom }]}
          contentContainerStyle={styles.cardsContent}
          getItemLayout={(_, index) => ({ length: CARD_WIDTH + CARD_GAP, offset: (CARD_WIDTH + CARD_GAP) * index, index })}
          // The card that settles in the middle marks its pin.
          onMomentumScrollEnd={(e) => {
            const index = Math.min(pins.length - 1, Math.max(0, Math.round(e.nativeEvent.contentOffset.x / (CARD_WIDTH + CARD_GAP))))
            const pin = pins[index]
            if (pin && pin.trail.id !== selectedTrailId) select(pin, false)
          }}
          renderItem={({ item }) => <MapTrailCard trail={item.trail} onPress={() => router.push(`/trail/${item.trail.id}`)} />}
        />
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  layer: { zIndex: 10 },
  fill: { flex: 1 },
  scrim: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(27,25,22,0.30)' },
  sheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    overflow: 'hidden',
    backgroundColor: colors.sand,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
  },
  handleArea: { position: 'absolute', left: 0, right: 0, top: 0, height: 30, alignItems: 'center', paddingTop: 8 },
  handle: { width: 40, height: 5, borderRadius: 3, backgroundColor: 'rgba(27,25,22,0.35)' },
  top: { position: 'absolute', left: 12, right: 12, top: 28, flexDirection: 'row', gap: 8 },
  glass: {
    backgroundColor: 'rgba(250,249,246,0.94)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.85)',
    shadowColor: colors.ink,
    shadowOpacity: 0.14,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 8 },
  },
  searchBar: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10, height: 48, paddingHorizontal: 16, borderRadius: 999 },
  searchInput: { flex: 1, fontFamily: fonts.regular, fontSize: text.base, color: colors.ink },
  round: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
  dot: {
    position: 'absolute',
    top: -2,
    right: -2,
    width: 9,
    height: 9,
    borderRadius: 5,
    backgroundColor: colors.crumbStrong,
    borderWidth: 2,
    borderColor: colors.white,
  },
  bubble: { position: 'absolute', flexDirection: 'row', alignItems: 'center', gap: 4, height: 32, paddingLeft: 8, paddingRight: 12, borderRadius: 999 },
  bubbleText: { fontFamily: fonts.bold, fontSize: text.xs, color: colors.ink },
  cards: { position: 'absolute', left: 0, right: 0, flexGrow: 0 },
  cardsContent: { gap: CARD_GAP, paddingHorizontal: 36, paddingTop: 8, paddingBottom: 12 },
  message: {
    position: 'absolute',
    left: 16,
    right: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 16,
    borderRadius: 20,
  },
  messageText: { flex: 1, fontFamily: fonts.medium, fontSize: text.base, color: colors.ink },
  messageAction: { fontFamily: fonts.bold, fontSize: text.base, color: colors.crumbStrong },
})
