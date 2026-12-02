/**
 * Explore: one off-white background from the top (no separate white header bar, per the
 * owner). The logo sits beside soft round Search and Filters buttons (Filters only on
 * Discover, with a dot when any filter or Trending is on; it opens FilterSheet), then a
 * sliding Discover / Friends switch. Search opens a box under the logo that narrows
 * Discover's trails on the phone. Works signed out, like the website.
 */
import { useEffect, useState } from 'react'
import { StyleSheet, TextInput, View } from 'react-native'
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Search, SlidersHorizontal, X } from 'lucide-react-native'
import { IconButton } from '@/components/IconButton'
import { Logo } from '@/components/Logo'
import { Segmented } from '@/components/Segmented'
import { DiscoverFeed } from '@/features/explore/DiscoverFeed'
import { FilterSheet } from '@/features/explore/FilterSheet'
import { FriendsFeed } from '@/features/explore/FriendsFeed'
import { activeFilterCount, NO_FILTERS, type Filters } from '@/features/explore/filters'
import { api } from '@/lib/api'
import { colors, fonts, motion, text } from '@/theme/tokens'

type Tab = 'discover' | 'friends'
const TABS = [
  { value: 'discover', label: 'Discover' },
  { value: 'friends', label: 'Friends' },
] as const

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
  const [tab, setTab] = useState<Tab>('discover')
  const [filters, setFilters] = useState<Filters>(NO_FILTERS)
  const [sheetOpen, setSheetOpen] = useState(false)
  const [searchOpen, setSearchOpen] = useState(false)
  const [query, setQuery] = useState('')
  const neighborhoods = useNeighborhoods()

  const toggleSearch = () => {
    if (searchOpen) setQuery('')
    else setTab('discover')
    setSearchOpen(!searchOpen)
  }

  return (
    <View style={styles.screen}>
      <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
        <View style={styles.logoRow}>
          <Logo />
          <View style={styles.actions}>
            {tab === 'discover' ? (
              <IconButton
                tone="soft"
                icon={SlidersHorizontal}
                label={activeFilterCount(filters) > 0 ? 'Filters, some on' : 'Filters'}
                badge={activeFilterCount(filters) > 0}
                onPress={() => setSheetOpen(true)}
              />
            ) : null}
            <IconButton tone="soft" icon={searchOpen ? X : Search} label={searchOpen ? 'Close search' : 'Search'} onPress={toggleSearch} />
          </View>
        </View>

        {searchOpen ? (
          <Animated.View entering={FadeIn.duration(motion.fast)} exiting={FadeOut.duration(motion.fast)}>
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

        <Segmented options={TABS} value={tab} onChange={setTab} />
      </View>

      {tab === 'discover' ? <DiscoverFeed filters={filters} query={query} onClearFilters={() => setFilters(NO_FILTERS)} /> : <FriendsFeed />}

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

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.paper },
  header: { backgroundColor: colors.paper, paddingHorizontal: 16, paddingBottom: 12, gap: 14 },
  logoRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  actions: { flexDirection: 'row', gap: 8 },
  search: {
    height: 44,
    backgroundColor: colors.sand,
    borderRadius: 999,
    paddingHorizontal: 16,
    fontFamily: fonts.regular,
    fontSize: text.md,
    color: colors.ink,
  },
})
