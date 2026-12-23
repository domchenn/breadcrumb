/**
 * Home (the App board "Home"), on white. The header floats over the feed in frosted white
 * with a hairline under it: the crumb mark and "breadcrumb", which swaps to a pin and
 * "Boston" once you scroll (components/HeaderSwap), and Search, which opens a box under
 * the header that narrows the feed. Below, HomeFeed: posts from people you follow, then
 * locals you might like. The board has no map or filters on Home.
 */
import { useState } from 'react'
import { Pressable, StyleSheet, TextInput, View } from 'react-native'
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated'
import { BlurView } from 'expo-blur'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { MapPin, Search, X } from 'lucide-react-native'
import { AppText } from '@/components/AppText'
import { HeaderSwap } from '@/components/HeaderSwap'
import { CrumbMark } from '@/components/Logo'
import { HomeFeed } from '@/features/explore/HomeFeed'
import { colors, display, motion, system } from '@/theme/tokens'

export default function HomeScreen() {
  const insets = useSafeAreaInsets()
  const [searchOpen, setSearchOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [collapsed, setCollapsed] = useState(false)
  const [barHeight, setBarHeight] = useState(0)

  const toggleSearch = () => {
    if (searchOpen) setQuery('')
    setSearchOpen(!searchOpen)
  }

  return (
    <View style={styles.screen}>
      <HomeFeed query={query} topInset={barHeight} onScrolled={setCollapsed} />

      {/* The board's header: 94% white over an 18 pt blur, with a hairline. */}
      <View style={[styles.bar, { paddingTop: insets.top }]} onLayout={(e) => setBarHeight(e.nativeEvent.layout.height)}>
        <View style={StyleSheet.absoluteFill} pointerEvents="none">
          <BlurView intensity={30} tint="light" style={StyleSheet.absoluteFill} />
          <View style={[StyleSheet.absoluteFill, styles.frost]} />
        </View>
        <View style={styles.titleRow}>
          <HeaderSwap
            collapsed={collapsed}
            align="left"
            big={
              <View style={styles.brand} accessibilityRole="header" accessibilityLabel="Breadcrumb, Home">
                <CrumbMark size={24} />
                <AppText style={styles.word}>breadcrumb</AppText>
              </View>
            }
            small={
              <View style={styles.brand}>
                <MapPin size={22} strokeWidth={2} color={colors.ink} />
                <AppText style={styles.word}>Boston</AppText>
              </View>
            }
          />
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
  titleRow: { height: 48, flexDirection: 'row', alignItems: 'center', paddingLeft: 20, paddingRight: 9, paddingBottom: 4 },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  word: { fontFamily: display.bold, fontSize: 25, lineHeight: 30, letterSpacing: -0.035 * 25, color: colors.ink },
  searchButton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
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
