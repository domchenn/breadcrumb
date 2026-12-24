/**
 * Home, on white. The header floats over the feed: just the "breadcrumb" wordmark at the
 * top (owner, 2026-12-24). As soon as the page scrolls, the
 * wordmark gives way to where you are (the orange arrow and your city, or Boston; tap it
 * to change, LocationSheet) and the tiles come back as a row of tabs under it. Search at
 * the top right opens the Search page. A dark Map pill floats above the tab bar and slides
 * up the map (features/map/ExploreMap); drag it down to close. HomeFeed is the feed.
 */
import { useEffect, useRef, useState, type ElementRef } from 'react'
import { Pressable, ScrollView, StyleSheet, View } from 'react-native'
import Animated, { FadeIn, FadeOut, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated'
import { useRouter } from 'expo-router'
import { BlurView } from 'expo-blur'
import { initialWindowMetrics, useSafeAreaInsets } from 'react-native-safe-area-context'
import { ChevronDown, Map as MapIcon, Navigation, Search } from 'lucide-react-native'
import { AppText } from '@/components/AppText'
import { HeaderSwap } from '@/components/HeaderSwap'
import { PressableScale } from '@/components/PressableScale'
import { HOME_TABS, HomeFeed, TAB_STRIP_HEIGHT, type HomeTab } from '@/features/explore/HomeFeed'
import { FilterSheet } from '@/features/explore/FilterSheet'
import { LocationSheet, placeName, type HomePlace } from '@/features/explore/LocationSheet'
import { NO_FILTERS, type Filters } from '@/features/explore/filters'
import { ExploreMap } from '@/features/map/ExploreMap'
import { api } from '@/lib/api'
import { tapLight } from '@/lib/haptics'
import { cityOf, getHereIfAllowed } from '@/lib/location'
import { colors, fonts, text } from '@/theme/tokens'

/**
 * Top of iOS's floating tab bar, from the bottom of the screen: the home indicator's
 * inset plus 56. Taken from the window's insets, because a tab's own bottom inset already
 * includes the bar.
 */
const TAB_BAR_TOP = (initialWindowMetrics?.insets.bottom ?? 0) + 56
/** The header's title row. */
const TITLE_ROW = 50

/** Neighborhoods with a published itinerary, for the map's filter sheet (loaded once). */
function useNeighborhoods(): string[] {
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

export default function HomeScreen() {
  const insets = useSafeAreaInsets()
  const router = useRouter()
  const [tab, setTab] = useState<HomeTab>('for-you')
  const [scrolled, setScrolled] = useState(false)
  const [pastTiles, setPastTiles] = useState(false)
  const [place, setPlace] = useState<HomePlace>({ kind: 'boston' })
  const picked = useRef(false)
  const [placeOpen, setPlaceOpen] = useState(false)
  const [mapOpen, setMapOpen] = useState(false)
  const [filters, setFilters] = useState<Filters>(NO_FILTERS)
  const [filtersOpen, setFiltersOpen] = useState(false)
  const [query, setQuery] = useState('')
  const neighborhoods = useNeighborhoods()
  const barHeight = insets.top + TITLE_ROW

  // Start from where you are when location is already allowed (never asks here).
  useEffect(() => {
    let cancelled = false
    void (async () => {
      const here = await getHereIfAllowed()
      if (!here) return
      const name = (await cityOf(here)) ?? 'Near you'
      if (!cancelled && !picked.current) setPlace({ kind: 'here', here, name })
    })()
    return () => {
      cancelled = true
    }
  }, [])

  return (
    <View style={styles.screen}>
      <HomeFeed topInset={barHeight} tab={tab} onTab={setTab} here={place.kind === 'here' ? place.here : null} onScrolled={setScrolled} onPastTiles={setPastTiles} />

      <View style={[styles.bar, { paddingTop: insets.top }]}>
        <BarBackground frosted={scrolled} />
        <View style={styles.titleRow}>
          <HeaderSwap
            collapsed={pastTiles}
            duration={140}
            align="left"
            big={
              <AppText style={styles.wordmark} accessibilityRole="header">
                breadcrumb
              </AppText>
            }
            small={
              <Pressable accessibilityRole="button" accessibilityLabel={`Location: ${placeName(place)}. Change`} onPress={() => setPlaceOpen(true)} hitSlop={8} style={styles.city}>
                {/* A filled location arrow pointing up-left, in the brand orange. */}
                <Navigation size={15} strokeWidth={2} color={colors.crumb} fill={colors.crumb} style={styles.cityIcon} />
                <AppText style={styles.cityText} numberOfLines={1}>
                  {placeName(place)}
                </AppText>
                <ChevronDown size={16} strokeWidth={2.4} color={colors.muted} />
              </Pressable>
            }
          />
          <Pressable accessibilityRole="button" accessibilityLabel="Search" onPress={() => router.push('/search')} hitSlop={4} style={styles.headerButton}>
            <Search size={23} strokeWidth={2.1} color={colors.ink} />
          </Pressable>
        </View>

        {pastTiles ? (
          <Animated.View entering={FadeIn.duration(140)} exiting={FadeOut.duration(120)}>
            <TabStrip tab={tab} onTab={setTab} />
          </Animated.View>
        ) : null}
        {scrolled ? <View style={styles.barLine} /> : null}
      </View>

      <MapPill hidden={mapOpen} bottom={TAB_BAR_TOP + 8} onPress={() => setMapOpen(true)} />

      <ExploreMap
        open={mapOpen}
        onClose={() => setMapOpen(false)}
        filters={filters}
        query={query}
        onQuery={setQuery}
        onOpenFilters={() => setFiltersOpen(true)}
        bottomInset={TAB_BAR_TOP}
      />

      <FilterSheet
        open={filtersOpen}
        filters={filters}
        neighborhoods={neighborhoods}
        onClose={() => setFiltersOpen(false)}
        onApply={(next) => {
          setFilters(next)
          setFiltersOpen(false)
        }}
      />

      <LocationSheet
        open={placeOpen}
        place={place}
        onClose={() => setPlaceOpen(false)}
        onPick={(next) => {
          picked.current = true
          setPlace(next)
          setPlaceOpen(false)
        }}
      />
    </View>
  )
}

/** The tiles as tabs under the header, once they've scrolled away; scrolls sideways, keeps the picked one in view. */
function TabStrip({ tab, onTab }: { tab: HomeTab; onTab: (tab: HomeTab) => void }) {
  const ref = useRef<ElementRef<typeof ScrollView>>(null)
  const xs = useRef(new Map<HomeTab, number>())
  useEffect(() => {
    const x = xs.current.get(tab)
    if (x !== undefined) ref.current?.scrollTo({ x: Math.max(0, x - 40), animated: true })
  }, [tab])
  return (
    <ScrollView ref={ref} horizontal showsHorizontalScrollIndicator={false} style={styles.strip} contentContainerStyle={styles.stripRow}>
      {HOME_TABS.map(({ id, label }) => {
        const on = id === tab
        return (
          <Pressable
            key={id}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            onLayout={(e) => xs.current.set(id, e.nativeEvent.layout.x)}
            onPress={() => {
              if (on) return
              tapLight()
              onTab(id)
            }}
            style={styles.stripTab}
          >
            <AppText style={[styles.stripLabel, on && styles.stripLabelOn]}>{label}</AppText>
            <View style={[styles.stripMark, on && styles.stripMarkOn]} />
          </Pressable>
        )
      })}
    </ScrollView>
  )
}

/** The header's background: white, cross-fading to frosted glass (blur + 86% white) in 200 ms. */
function BarBackground({ frosted }: { frosted: boolean }) {
  const solid = useSharedValue(frosted ? 0 : 1)
  useEffect(() => {
    solid.set(withTiming(frosted ? 0 : 1, { duration: 200 }))
  }, [frosted, solid])
  const fade = useAnimatedStyle(() => ({ opacity: solid.get() }))
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <BlurView intensity={30} tint="light" style={StyleSheet.absoluteFill} />
      <View style={[StyleSheet.absoluteFill, styles.frost]} />
      <Animated.View style={[StyleSheet.absoluteFill, styles.solid, fade]} />
    </View>
  )
}

/** The dark Map pill above the tab bar; it fades out while the map is open (0.25 s). */
function MapPill({ hidden, bottom, onPress }: { hidden: boolean; bottom: number; onPress: () => void }) {
  const opacity = useSharedValue(hidden ? 0 : 1)
  useEffect(() => {
    opacity.set(withTiming(hidden ? 0 : 1, { duration: 250 }))
  }, [hidden, opacity])
  const fade = useAnimatedStyle(() => ({ opacity: opacity.get() }))
  return (
    <Animated.View style={[styles.mapPillWrap, { bottom }, fade]} pointerEvents={hidden ? 'none' : 'box-none'} accessibilityElementsHidden={hidden}>
      <PressableScale accessibilityRole="button" accessibilityLabel="Show the map" haptic onPress={onPress} style={styles.mapPill}>
        <MapIcon size={17} strokeWidth={2.25} color={colors.white} />
        <AppText style={styles.mapPillText}>Map</AppText>
      </PressableScale>
    </Animated.View>
  )
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.white },
  bar: { position: 'absolute', top: 0, left: 0, right: 0, zIndex: 2 },
  frost: { backgroundColor: 'rgba(255,255,255,0.86)' },
  solid: { backgroundColor: colors.white },
  titleRow: {
    height: TITLE_ROW,
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: 16,
    paddingRight: 6,
  },
  wordmark: {
    fontFamily: fonts.extrabold,
    fontSize: 28,
    lineHeight: 32,
    letterSpacing: -1.1,
    color: colors.ink,
  },
  city: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    maxWidth: '100%',
  },
  cityIcon: { transform: [{ rotate: '-90deg' }] },
  cityText: {
    fontFamily: fonts.bold,
    fontSize: text.lg,
    color: colors.ink,
    letterSpacing: -0.2,
    flexShrink: 1,
  },
  headerButton: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  strip: { height: TAB_STRIP_HEIGHT },
  stripRow: { paddingHorizontal: 8, alignItems: 'stretch' },
  stripTab: { paddingHorizontal: 10, justifyContent: 'center' },
  stripLabel: {
    fontFamily: fonts.semibold,
    fontSize: text.md,
    color: colors.muted,
  },
  stripLabelOn: { color: colors.ink },
  stripMark: {
    position: 'absolute',
    left: 10,
    right: 10,
    bottom: 0,
    height: 2.5,
    borderRadius: 2,
  },
  stripMarkOn: { backgroundColor: colors.ink },
  barLine: { height: StyleSheet.hairlineWidth, backgroundColor: colors.line },
  mapPillWrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    alignItems: 'center',
  },
  mapPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    height: 44,
    paddingHorizontal: 18,
    borderRadius: 999,
    backgroundColor: colors.ink,
    shadowColor: colors.ink,
    shadowOpacity: 0.24,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 8 },
  },
  mapPillText: { fontFamily: fonts.bold, fontSize: 14, color: colors.white },
})
