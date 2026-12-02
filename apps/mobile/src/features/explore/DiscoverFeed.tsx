/**
 * Explore → Discover (redesign): trail cards (FeedCard) for the chosen filters, newest
 * first or by Trending (GET /v1/trending, the last 14 days, totals only; needs sign-in),
 * narrowed on the phone by the header's search. Bookmarks save and unsave (signed out →
 * Log in; a trail you've started opens instead, since unsaving would stop it). Pull to refresh.
 */
import { useCallback, useEffect, useState } from 'react'
import { FlatList, RefreshControl, StyleSheet, View } from 'react-native'
import { useFocusEffect, useRouter } from 'expo-router'
import type { FeedTrail } from '@breadcrumb/contracts'
import { StateView } from '@/components/StateView'
import { api } from '@/lib/api'
import { tapLight } from '@/lib/haptics'
import { useSession } from '@/lib/session'
import { colors } from '@/theme/tokens'
import { FeedCard } from './FeedCard'
import { activeFilterCount, matchesSearch, toApiFilters, type Filters } from './filters'

/** How far back Trending looks, in days (the website's TRENDING_DAYS). */
const TRENDING_DAYS = 14

type State = { status: 'loading' } | { status: 'ready'; trails: FeedTrail[] } | { status: 'error' } | { status: 'signin' }
type SavedStatus = 'saved' | 'in_progress'

async function fetchTrails(filters: Filters, signedIn: boolean): Promise<State> {
  if (!api) return { status: 'error' }
  if (filters.sort === 'trending' && !signedIn) return { status: 'signin' }
  try {
    const feed = await api.getTrails(toApiFilters(filters))
    if (filters.sort !== 'trending') return { status: 'ready', trails: feed }
    const entries = await api.getTrending({ days: TRENDING_DAYS })
    const byId = new Map(feed.map((t) => [t.id, t]))
    return { status: 'ready', trails: entries.flatMap((e) => byId.get(e.trailId) ?? []) }
  } catch {
    return { status: 'error' }
  }
}

/** Your saved and started trails, by id (empty when signed out). Reloads when Explore regains focus. */
function useSavedStatuses(userId: string | null) {
  const [saved, setSaved] = useState<{ userId: string; map: Map<string, SavedStatus> } | null>(null)
  useFocusEffect(
    useCallback(() => {
      if (!api || !userId) return
      let cancelled = false
      api
        .getSavedTrails()
        .then((list) => !cancelled && setSaved({ userId, map: new Map(list.map((t) => [t.id, t.status])) }))
        .catch(() => undefined)
      return () => {
        cancelled = true
      }
    }, [userId]),
  )
  const map = userId && saved?.userId === userId ? saved.map : new Map<string, SavedStatus>()
  const set = (trailId: string, status: SavedStatus | null) => {
    if (!userId) return
    const next = new Map(map)
    if (status) next.set(trailId, status)
    else next.delete(trailId)
    setSaved({ userId, map: next })
  }
  return { map, set }
}

export function DiscoverFeed({ filters, query, onClearFilters }: { filters: Filters; query: string; onClearFilters: () => void }) {
  const router = useRouter()
  const { session } = useSession()
  const userId = session?.user.id ?? null
  // The result is tagged with the filters and user it was loaded for; a different tag means loading.
  const [result, setResult] = useState<{ key: string; state: State } | null>(null)
  const [refreshing, setRefreshing] = useState(false)
  const saved = useSavedStatuses(userId)
  const key = JSON.stringify([filters, userId])
  const state: State = result?.key === key ? result.state : { status: 'loading' }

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

  async function toggleSave(trail: FeedTrail) {
    if (!api || !userId) {
      router.push('/sign-in')
      return
    }
    const current = saved.map.get(trail.id) ?? null
    if (current === 'in_progress') {
      router.push(`/trail/${trail.id}`)
      return
    }
    tapLight()
    saved.set(trail.id, current ? null : 'saved')
    try {
      if (current) await api.unsaveTrail(trail.id)
      else await api.saveTrail(trail.id)
    } catch {
      saved.set(trail.id, current) // put it back if saving failed
    }
  }

  const searching = query.trim() !== ''
  const filtered = activeFilterCount(filters) > 0
  const trails = state.status === 'ready' ? state.trails.filter((t) => matchesSearch(t, query)) : []

  return (
    <FlatList
      contentInsetAdjustmentBehavior="automatic"
      data={trails}
      keyExtractor={(trail) => trail.id}
      renderItem={({ item }) => (
        <FeedCard trail={item} saved={userId ? (saved.map.get(item.id) ?? null) : null} onToggleSave={() => void toggleSave(item)} />
      )}
      ItemSeparatorComponent={Gap}
      contentContainerStyle={styles.list}
      keyboardDismissMode="on-drag"
      keyboardShouldPersistTaps="handled"
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void refresh()} tintColor={colors.crumbStrong} />}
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

function Gap() {
  return <View style={styles.gap} />
}

const styles = StyleSheet.create({
  list: { paddingHorizontal: 16, paddingTop: 6, paddingBottom: 40 },
  gap: { height: 12 },
  loading: { paddingTop: 40 },
})
