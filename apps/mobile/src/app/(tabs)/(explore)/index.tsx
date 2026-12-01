/**
 * Explore (redesign, Explore · Prototype Functional): one off-white background from the
 * top (no separate white header bar, per the owner), with the logo and a search button,
 * then Discover / Friends pills and, on Discover, a Filters button (a dot when any filter
 * or Trending is on) that opens FilterSheet. Search opens a box under the logo that
 * narrows Discover's trails on the phone. Works signed out, like the website.
 */
import { useEffect, useState } from 'react'
import { Pressable, StyleSheet, TextInput, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Compass, Search, SlidersHorizontal, Users, X, type LucideIcon } from 'lucide-react-native'
import { AppText } from '@/components/AppText'
import { Logo } from '@/components/Logo'
import { DiscoverFeed } from '@/features/explore/DiscoverFeed'
import { FilterSheet } from '@/features/explore/FilterSheet'
import { FriendsFeed } from '@/features/explore/FriendsFeed'
import { activeFilterCount, NO_FILTERS, type Filters } from '@/features/explore/filters'
import { api } from '@/lib/api'
import { tapLight } from '@/lib/haptics'
import { colors, fonts, radius, text } from '@/theme/tokens'

type Tab = 'discover' | 'friends'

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

  const choose = (next: Tab) => {
    tapLight()
    setTab(next)
  }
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
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={searchOpen ? 'Close search' : 'Search'}
            onPress={toggleSearch}
            style={({ pressed }) => [styles.round, pressed && styles.pressed]}
          >
            {searchOpen ? <X size={20} strokeWidth={2} color={colors.ink} /> : <Search size={20} strokeWidth={2} color={colors.ink} />}
          </Pressable>
        </View>

        {searchOpen ? (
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
        ) : null}

        <View style={styles.pills}>
          <Pill icon={Compass} label="Discover" on={tab === 'discover'} onPress={() => choose('discover')} />
          <Pill icon={Users} label="Friends" on={tab === 'friends'} onPress={() => choose('friends')} />
          {tab === 'discover' ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={activeFilterCount(filters) > 0 ? 'Filters, some on' : 'Filters'}
              onPress={() => setSheetOpen(true)}
              style={({ pressed }) => [styles.pill, styles.filters, pressed && styles.pressed]}
            >
              <SlidersHorizontal size={18} strokeWidth={2} color={colors.ink} />
              <AppText style={styles.pillText}>Filters</AppText>
              {activeFilterCount(filters) > 0 ? <View style={styles.dot} /> : null}
            </Pressable>
          ) : null}
        </View>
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

function Pill({ icon: Icon, label, on, onPress }: { icon: LucideIcon; label: string; on: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="tab"
      accessibilityState={{ selected: on }}
      onPress={onPress}
      style={({ pressed }) => [styles.pill, on && styles.pillOn, pressed && !on && styles.pressed]}
    >
      <Icon size={17} strokeWidth={2} color={on ? colors.white : colors.ink} />
      <AppText style={[styles.pillText, on && styles.pillTextOn]}>{label}</AppText>
    </Pressable>
  )
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.paper },
  header: { backgroundColor: colors.paper, paddingHorizontal: 16, paddingBottom: 12, gap: 14 },
  logoRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  round: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: { opacity: 0.7 },
  search: {
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.lineStrong,
    borderRadius: radius.small,
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontFamily: fonts.regular,
    fontSize: text.md,
    color: colors.ink,
  },
  pills: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    height: 38,
    paddingLeft: 13,
    paddingRight: 16,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.lineStrong,
    backgroundColor: colors.white,
  },
  pillOn: { backgroundColor: colors.ink, borderColor: colors.ink },
  pillText: { fontFamily: fonts.semibold, fontSize: text.base, color: colors.ink },
  pillTextOn: { color: colors.white },
  filters: { marginLeft: 'auto', paddingLeft: 14, paddingRight: 14 },
  dot: {
    position: 'absolute',
    top: -2,
    right: -2,
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: colors.crumbStrong,
    borderWidth: 2,
    borderColor: colors.paper,
  },
})
