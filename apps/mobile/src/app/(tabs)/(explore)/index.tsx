/**
 * Home (the App board "Home"), on white. The header stays put over the feed in frosted
 * white with a hairline under it (owner, 2026-12-23: fixed and taller): the crumb mark and
 * "breadcrumb", then "Boston · 4 new from people you follow this week" (a real count from
 * HomeFeed; "Nothing new this week" when quiet, just "Boston" when signed out), and Search
 * at the top right, which opens the Search page (src/app/search.tsx). Below,
 * HomeFeed: posts from people you follow, then locals you might like. No map or filters.
 */
import { useCallback, useState } from 'react'
import { Pressable, StyleSheet, View } from 'react-native'
import { useRouter } from 'expo-router'
import { BlurView } from 'expo-blur'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Search } from 'lucide-react-native'
import { AppText } from '@/components/AppText'
import { CrumbMark } from '@/components/Logo'
import { HomeFeed, type HomeSummary } from '@/features/explore/HomeFeed'
import { colors, display, system } from '@/theme/tokens'

export default function HomeScreen() {
  const insets = useSafeAreaInsets()
  const router = useRouter()
  const [summary, setSummary] = useState<HomeSummary>(null)
  const onSummary = useCallback((next: HomeSummary) => setSummary(next), [])
  const line =
    summary === null
      ? 'Boston'
      : summary.newThisWeek === 0
        ? 'Boston · Nothing new this week'
        : `Boston · ${summary.newThisWeek} new from people you follow this week`
  const [barHeight, setBarHeight] = useState(0)

  return (
    <View style={styles.screen}>
      <HomeFeed topInset={barHeight} onSummary={onSummary} />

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
          <Pressable accessibilityRole="button" accessibilityLabel="Search" onPress={() => router.push('/search')} style={styles.searchButton}>
            <Search size={24} strokeWidth={1.9} color={colors.ink} />
          </Pressable>
        </View>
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
})
