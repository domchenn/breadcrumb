/**
 * Home (the App board "Home"), on white. The header stays put over the feed in frosted
 * white with a hairline under it (owner, 2026-12-23: fixed and taller): the crumb mark and
 * "breadcrumb", then "Boston · 4 new from people you follow this week" (a real count from
 * HomeFeed; "Nothing new this week" when quiet, just "Boston" when signed out), and Search
 * at the top right, which opens a box under the header that narrows the feed. Below,
 * HomeFeed: posts from people you follow, then locals you might like. No map or filters.
 */
import { useCallback, useState } from 'react'
import { Pressable, StyleSheet, TextInput, View } from 'react-native'
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated'
import { BlurView } from 'expo-blur'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Search, X } from 'lucide-react-native'
import { AppText } from '@/components/AppText'
import { CrumbMark } from '@/components/Logo'
import { HomeFeed, type HomeSummary } from '@/features/explore/HomeFeed'
import { colors, display, motion, system } from '@/theme/tokens'

export default function HomeScreen() {
  const insets = useSafeAreaInsets()
  const [searchOpen, setSearchOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [summary, setSummary] = useState<HomeSummary>(null)
  const onSummary = useCallback((next: HomeSummary) => setSummary(next), [])
  const line =
    summary === null
      ? 'Boston'
      : summary.newThisWeek === 0
        ? 'Boston · Nothing new this week'
        : `Boston · ${summary.newThisWeek} new from people you follow this week`
  const [barHeight, setBarHeight] = useState(0)

  const toggleSearch = () => {
    if (searchOpen) setQuery('')
    setSearchOpen(!searchOpen)
  }

  return (
    <View style={styles.screen}>
      <HomeFeed query={query} topInset={barHeight} onSummary={onSummary} />

      {/* The board's header: 94% white over an 18 pt blur, with a hairline. */}
      <View style={[styles.bar, { paddingTop: insets.top }]} onLayout={(e) => setBarHeight(e.nativeEvent.layout.height)}>
        <View style={StyleSheet.absoluteFill} pointerEvents="none">
          <BlurView intensity={30} tint="light" style={StyleSheet.absoluteFill} />
          <View style={[StyleSheet.absoluteFill, styles.frost]} />
        </View>
        <View style={styles.titleRow}>
          <View style={styles.titleText}>
            <View style={styles.brand} accessibilityRole="header" accessibilityLabel="Breadcrumb, Home">
              <CrumbMark size={30} />
              <AppText style={styles.word}>breadcrumb</AppText>
            </View>
            <AppText style={styles.line} numberOfLines={1} accessibilityLiveRegion="polite">
              {line}
            </AppText>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={searchOpen ? 'Close search' : 'Search'}
            onPress={toggleSearch}
            style={styles.searchButton}
          >
            {searchOpen ? <X size={24} strokeWidth={1.9} color={colors.ink} /> : <Search size={24} strokeWidth={1.9} color={colors.ink} />}
          </Pressable>
        </View>

        {searchOpen ? (
          <Animated.View entering={FadeIn.duration(motion.fast)} exiting={FadeOut.duration(motion.fast)} style={styles.searchWrap}>
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder="A place, a person, or a plan"
              placeholderTextColor={colors.muted}
              accessibilityLabel="Search"
              returnKeyType="search"
              clearButtonMode="while-editing"
              autoCorrect={false}
              autoFocus
              style={styles.search}
            />
          </Animated.View>
        ) : null}
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.white },
  bar: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 2,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.line,
  },
  frost: { backgroundColor: 'rgba(255,255,255,0.94)' },
  titleRow: { flexDirection: 'row', alignItems: 'flex-start', paddingTop: 10, paddingLeft: 20, paddingRight: 9, paddingBottom: 14 },
  titleText: { flex: 1, minWidth: 0 },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  word: { fontFamily: display.bold, fontSize: 31, lineHeight: 36, letterSpacing: -0.035 * 31, color: colors.ink },
  line: { ...system.regular, fontSize: 15, lineHeight: 20, color: colors.ink2, marginTop: 4 },
  searchButton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', marginTop: -4 },
  searchWrap: { paddingHorizontal: 20, paddingBottom: 10 },
  search: {
    height: 44,
    borderBottomWidth: 2,
    borderBottomColor: colors.ink,
    ...system.regular,
    fontWeight: '500',
    fontSize: 18,
    color: colors.ink,
  },
})
