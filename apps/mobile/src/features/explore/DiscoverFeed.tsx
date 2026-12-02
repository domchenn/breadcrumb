/**
 * Explore → Discover (prototype Explore board): trail cards (FeedCard), with a line between them, for the chosen filters, newest
 * first or by Trending (see ./trailData), narrowed on the phone by the header's search.
 * Bookmarks save and unsave. Pull to refresh. The first cards fade up in a short stagger
 * (Reanimated respects Reduce Motion).
 */
import { useEffect, useState } from 'react'
import { FlatList, RefreshControl, StyleSheet, View } from 'react-native'
import Animated, { FadeInDown } from 'react-native-reanimated'
import { useRouter } from 'expo-router'
import { StateView } from '@/components/StateView'
import { useSession } from '@/lib/session'
import { colors, motion } from '@/theme/tokens'
import { FeedCard } from './FeedCard'
import { activeFilterCount, matchesSearch, type Filters } from './filters'
import { fetchTrails, useSaving, type TrailsState } from './trailData'

export function DiscoverFeed({
  filters,
  query,
  onClearFilters,
  onScrolled,
  topInset = 0,
}: {
  filters: Filters
  query: string
  onClearFilters: () => void
  /** Whether the list has scrolled past its top (Explore's header shrinks). */
  onScrolled?: (scrolled: boolean) => void
  /** Room for Explore's header, which floats over the list so cards scroll under it. */
  topInset?: number
}) {
  const router = useRouter()
  const { session } = useSession()
  const userId = session?.user.id ?? null
  // The result is tagged with the filters and user it was loaded for; a different tag means loading.
  const [result, setResult] = useState<{ key: string; state: TrailsState } | null>(null)
  const [refreshing, setRefreshing] = useState(false)
  const saving = useSaving(userId)
  const key = JSON.stringify([filters, userId])
  const state: TrailsState = result?.key === key ? result.state : { status: 'loading' }

  useEffect(() => {
    let cancelled = false
    fetchTrails(filters, userId !== null).then((next) => !cancelled && setResult({ key, state: next }))
    return () => {
      cancelled = true
    }
  }, [filters, userId, key])

  async function refresh() {
    setRefreshing(true)
    setResult({ key, state: await fetchTrails(filters, userId !== null) })
    setRefreshing(false)
  }

  const searching = query.trim() !== ''
  const filtered = activeFilterCount(filters) > 0
  const trails = state.status === 'ready' ? state.trails.filter((t) => matchesSearch(t, query)) : []

  return (
    <FlatList
      scrollEventThrottle={32}
      onScroll={(e) => onScrolled?.(e.nativeEvent.contentOffset.y > 24)}
      data={trails}
      keyExtractor={(trail) => trail.id}
      renderItem={({ item, index }) => (
        <Animated.View entering={FadeInDown.duration(motion.base).delay(Math.min(index, 4) * 60)}>
          <FeedCard trail={item} saved={saving.statusOf(item.id)} onToggleSave={() => void saving.toggle(item.id)} />
        </Animated.View>
      )}
      ItemSeparatorComponent={Gap}
      contentContainerStyle={[styles.list, { paddingTop: 10 + topInset }]}
      scrollIndicatorInsets={{ top: topInset }}
      keyboardDismissMode="on-drag"
      keyboardShouldPersistTaps="handled"
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={() => void refresh()} tintColor={colors.crumbStrong} progressViewOffset={topInset} />
      }
      ListEmptyComponent={
        state.status === 'loading' ? (
          <View style={styles.loading}>
            <StateView kind="loading" />
          </View>
        ) : state.status === 'signin' ? (
          <StateView
            kind="message"
            title="See what’s trending"
            body="Log in to sort trails by what people are doing lately."
            action={{ label: 'Log in', onPress: () => router.push('/sign-in') }}
          />
        ) : state.status === 'location' ? (
          <StateView
            kind="message"
            title="Closest needs your location"
            body="Allow location for Breadcrumb in Settings, or reset the filters. It stays on your phone."
            action={{ label: 'Reset filters', onPress: onClearFilters }}
          />
        ) : state.status === 'stations' ? (
          <StateView
            kind="message"
            title="Couldn’t check T stations"
            body="Try again, or turn off Near the T."
            action={{ label: 'Try again', onPress: () => void refresh() }}
          />
        ) : state.status === 'error' ? (
          <StateView
            kind="message"
            title="Couldn’t load trails"
            body="Check your connection and try again."
            action={{ label: 'Try again', onPress: () => void refresh() }}
          />
        ) : filtered || searching ? (
          <StateView
            kind="message"
            title="No trails match"
            body={searching ? 'Try another search, or change the filters.' : 'Try changing the filters.'}
            action={filtered ? { label: 'Reset filters', onPress: onClearFilters } : undefined}
          />
        ) : (
          <StateView kind="message" title="No trails yet" body="New trails will show up here." />
        )
      }
    />
  )
}

/** A hairline between trails, with 24 pt either side (the board's <hr>). */
function Gap() {
  return <View style={styles.gap} />
}

const styles = StyleSheet.create({
  list: { paddingHorizontal: 16, paddingTop: 10, paddingBottom: 140 },
  gap: { height: 1, marginVertical: 24, backgroundColor: colors.line },
  loading: { paddingTop: 40 },
})
