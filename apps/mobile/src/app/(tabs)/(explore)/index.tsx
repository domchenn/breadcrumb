/**
 * Explore (prototype Explore board), on white. The header floats over the feed: solid
 * white at the top, frosted once cards scroll under it. It has the "breadcrumb" wordmark
 * (it animates to "Boston" once the feed scrolls, components/HeaderSwap) with Search and
 * Filters (Discover only, with a dot when any filter or Trending is on; it opens
 * FilterSheet), then Discover | Following tabs with a sliding underline; swipe sideways
 * between them. Search opens a box under the header that narrows Discover on the phone.
 * A dark Map pill floats above the tab bar and slides up the map (ExploreMap), which
 * shares the search and filters.
 */
import { useEffect, useRef, useState, type ComponentRef } from 'react'
import { Animated as RNAnimated, Pressable, ScrollView, StyleSheet, TextInput, useWindowDimensions, View } from 'react-native'
import Animated, { FadeIn, FadeOut, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated'
import { BlurView } from 'expo-blur'
import { initialWindowMetrics, useSafeAreaInsets } from 'react-native-safe-area-context'
import { ListFilter, Map as MapIcon, Navigation, Search, X } from 'lucide-react-native'
import { AppText } from '@/components/AppText'
import { HeaderSwap } from '@/components/HeaderSwap'
import { PressableScale } from '@/components/PressableScale'
import { DiscoverFeed } from '@/features/explore/DiscoverFeed'
import { FilterSheet } from '@/features/explore/FilterSheet'
import { FriendsFeed } from '@/features/explore/FriendsFeed'
import { activeFilterCount, NO_FILTERS, type Filters } from '@/features/explore/filters'
import { ExploreMap } from '@/features/map/ExploreMap'
import { api } from '@/lib/api'
import { tapLight } from '@/lib/haptics'
import { colors, fonts, motion, text } from '@/theme/tokens'

/**
 * Top of iOS's floating tab bar, from the bottom of the screen: the home indicator's
 * inset plus 56 (the board's bar, 62 tall, 28 up: its top is 90 on a 34 pt inset).
 * Taken from the window's insets, because a tab's own bottom inset already includes the bar.
 */
const TAB_BAR_TOP = (initialWindowMetrics?.insets.bottom ?? 0) + 56
const UNDERLINE = 44

/** Neighborhoods with a published trail, for the filter sheet (loaded once). */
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

export default function ExploreScreen() {
  const insets = useSafeAreaInsets()
  const { width } = useWindowDimensions()
  const [page, setPage] = useState(0)
  const [filters, setFilters] = useState<Filters>(NO_FILTERS)
  const [sheetOpen, setSheetOpen] = useState(false)
  const [searchOpen, setSearchOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [mapOpen, setMapOpen] = useState(false)
  const [scrolled, setScrolled] = useState([false, false])
  const [barHeight, setBarHeight] = useState(0)
  const neighborhoods = useNeighborhoods()
  const pager = useRef<ComponentRef<typeof ScrollView>>(null)
  const [pagerX] = useState(() => new RNAnimated.Value(0))
  const onDiscover = page === 0
  const collapsed = scrolled[page] ?? false
  const filtersOn = activeFilterCount(filters) > 0

  const goTo = (next: number) => {
    if (next !== page) tapLight()
    pager.current?.scrollTo({ x: next * width, animated: true })
    setPage(next)
  }
  const setScrolledOn = (index: number) => (value: boolean) =>
    setScrolled((prev) => (prev[index] === value ? prev : prev.map((v, i) => (i === index ? value : v))))

  const toggleSearch = () => {
    if (searchOpen) setQuery('')
    else goTo(0)
    setSearchOpen(!searchOpen)
  }

  const underlineX = pagerX.interpolate({
    inputRange: [0, width],
    outputRange: [width / 4 - UNDERLINE / 2, (3 * width) / 4 - UNDERLINE / 2],
    extrapolate: 'clamp',
  })

  return (
    <View style={styles.screen}>
      {/* Floats over the feed: solid white at the top, frosted once cards scroll under it (the board's 86% white with a blur). */}
      <View style={[styles.bar, { paddingTop: insets.top }]} onLayout={(e) => setBarHeight(e.nativeEvent.layout.height)}>
        <BarBackground frosted={collapsed} />
        <View style={styles.titleRow}>
          <HeaderSwap
            collapsed={collapsed}
            // The buttons on the right (two on Discover) less the 16 pt on the left.
            balance={(onDiscover ? 88 : 44) + 6 - 16}
            big={
              <AppText style={styles.wordmark} accessibilityRole="header">
                breadcrumb
              </AppText>
            }
            small={
              <View style={styles.city}>
                {/* A filled location arrow pointing up-left, in the brand orange. */}
                <Navigation size={15} strokeWidth={2} color={colors.crumb} fill={colors.crumb} style={styles.cityIcon} />
                <AppText style={styles.cityText}>Boston</AppText>
              </View>
            }
          />
          <View style={styles.actions}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={searchOpen ? 'Close search' : 'Search'}
              onPress={toggleSearch}
              hitSlop={4}
              style={styles.headerButton}
            >
              {searchOpen ? <X size={23} strokeWidth={2.1} color={colors.ink} /> : <Search size={23} strokeWidth={2.1} color={colors.ink} />}
            </Pressable>
            {onDiscover ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={filtersOn ? 'Filters, some on' : 'Filters'}
                onPress={() => setSheetOpen(true)}
                hitSlop={4}
                style={styles.headerButton}
              >
                <View>
                  <ListFilter size={23} strokeWidth={2.1} color={colors.ink} />
                  {filtersOn ? <View style={styles.dot} /> : null}
                </View>
              </Pressable>
            ) : null}
          </View>
        </View>

        {searchOpen ? (
          <Animated.View entering={FadeIn.duration(motion.fast)} exiting={FadeOut.duration(motion.fast)} style={styles.searchWrap}>
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder="Search trails, places, neighborhoods"
              placeholderTextColor={colors.muted}
              accessibilityLabel="Search trails"
              returnKeyType="search"
              clearButtonMode="while-editing"
              autoCorrect={false}
              autoFocus
              style={styles.search}
            />
          </Animated.View>
        ) : null}

        <View style={[styles.tabs, collapsed && styles.tabsLine]} accessibilityRole="tablist">
          {(['Discover', 'Following'] as const).map((label, i) => (
            <Pressable
              key={label}
              accessibilityRole="tab"
              accessibilityState={{ selected: page === i }}
              onPress={() => goTo(i)}
              style={styles.tab}
            >
              <AppText style={[styles.tabText, page === i && styles.tabTextOn]}>{label}</AppText>
            </Pressable>
          ))}
          <RNAnimated.View style={[styles.underline, { transform: [{ translateX: underlineX }] }]} />
        </View>
      </View>

      <RNAnimated.ScrollView
        ref={pager}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        scrollEventThrottle={16}
        onScroll={RNAnimated.event([{ nativeEvent: { contentOffset: { x: pagerX } } }], { useNativeDriver: true })}
        onMomentumScrollEnd={(e) => setPage(Math.round(e.nativeEvent.contentOffset.x / width))}
        keyboardShouldPersistTaps="handled"
      >
        <View style={{ width }}>
          <DiscoverFeed filters={filters} query={query} onClearFilters={() => setFilters(NO_FILTERS)} onScrolled={setScrolledOn(0)} topInset={barHeight} />
        </View>
        <View style={{ width }}>
          <FriendsFeed onScrolled={setScrolledOn(1)} topInset={barHeight} />
        </View>
      </RNAnimated.ScrollView>

      <MapPill hidden={mapOpen} bottom={TAB_BAR_TOP + 20} onPress={() => setMapOpen(true)} />

      <ExploreMap
        open={mapOpen}
        onClose={() => {
          setMapOpen(false)
          // Keep a search typed on the map visible on the feed it now narrows.
          if (query && !searchOpen) {
            goTo(0)
            setSearchOpen(true)
          }
        }}
        filters={filters}
        query={query}
        onQuery={setQuery}
        onOpenFilters={() => setSheetOpen(true)}
        bottomInset={TAB_BAR_TOP}
      />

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

/** The dark Map pill above the tab bar; it fades out while the map is open (the board's 0.25 s). */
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
  titleRow: { height: 50, flexDirection: 'row', alignItems: 'center', paddingLeft: 16, paddingRight: 6 },
  wordmark: { fontFamily: fonts.extrabold, fontSize: 28, lineHeight: 32, letterSpacing: -1.1, color: colors.ink },
  city: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  cityIcon: { transform: [{ rotate: '-90deg' }] },
  cityText: { fontFamily: fonts.bold, fontSize: text.lg, color: colors.ink, letterSpacing: -0.2 },
  actions: { flexDirection: 'row' },
  headerButton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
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
  searchWrap: { paddingHorizontal: 16, paddingBottom: 8 },
  search: {
    height: 44,
    backgroundColor: colors.paper,
    borderRadius: 999,
    paddingHorizontal: 16,
    fontFamily: fonts.regular,
    fontSize: text.md,
    color: colors.ink,
  },
  tabs: { flexDirection: 'row', borderBottomWidth: 1, borderBottomColor: 'transparent' },
  tabsLine: { borderBottomColor: colors.line },
  tab: { flex: 1, height: 46, alignItems: 'center', justifyContent: 'center' },
  tabText: { fontFamily: fonts.bold, fontSize: text.md, letterSpacing: -0.2, color: colors.muted },
  tabTextOn: { color: colors.ink },
  underline: { position: 'absolute', left: 0, bottom: -1, width: UNDERLINE, height: 3, borderRadius: 3, backgroundColor: colors.ink },
  mapPillWrap: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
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
