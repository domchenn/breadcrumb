/**
 * Explore → Trending: the trails people were most active on in the last 14 days, as on
 * the website (GET /v1/trending, totals only, never who; sign-in required). The ranking
 * is matched to the feed's trails, so only trails you can see show, each with its rank
 * and how many people. `header` scrolls with the list.
 */
import { useCallback, useEffect, useState, type ReactElement } from 'react'
import { FlatList, RefreshControl, StyleSheet, View } from 'react-native'
import { useRouter } from 'expo-router'
import type { FeedTrail } from '@breadcrumb/contracts'
import { StateView } from '@/components/StateView'
import { TrailRow } from '@/components/TrailRow'
import { api } from '@/lib/api'
import { useSession } from '@/lib/session'
import { colors } from '@/theme/tokens'

/** How far back Trending looks, in days (the website's TRENDING_DAYS). */
const TRENDING_DAYS = 14

type Ranked = { trail: FeedTrail; rank: number; people: number }
type State = { status: 'loading' } | { status: 'ready'; trails: Ranked[] } | { status: 'error' }

async function fetchTrending(): Promise<State> {
  if (!api) return { status: 'error' }
  try {
    const [entries, feed] = await Promise.all([api.getTrending({ days: TRENDING_DAYS }), api.getTrails()])
    const byId = new Map(feed.map((t) => [t.id, t]))
    const trails = entries.flatMap((entry) => {
      const trail = byId.get(entry.trailId)
      return trail ? [{ trail, people: entry.people }] : []
    })
    return { status: 'ready', trails: trails.map((t, i) => ({ ...t, rank: i + 1 })) }
  } catch {
    return { status: 'error' }
  }
}

export function TrendingFeed({ header }: { header: ReactElement }) {
  const router = useRouter()
  const { session } = useSession()
  const signedIn = session !== null
  const [state, setState] = useState<State>({ status: 'loading' })
  const [refreshing, setRefreshing] = useState(false)

  useEffect(() => {
    if (!signedIn) return
    let cancelled = false
    fetchTrending().then((next) => !cancelled && setState(next))
    return () => {
      cancelled = true
    }
  }, [signedIn])

  const refresh = useCallback(async () => {
    setRefreshing(true)
    setState(await fetchTrending())
    setRefreshing(false)
  }, [])

  return (
    <FlatList
      contentInsetAdjustmentBehavior="automatic"
      data={signedIn && state.status === 'ready' ? state.trails : []}
      keyExtractor={(item) => item.trail.id}
      renderItem={({ item }) => (
        <TrailRow
          trail={item.trail}
          eyebrow={`#${item.rank} · ${item.people} ${item.people === 1 ? 'person' : 'people'} in 2 weeks`}
          onPress={() => router.push(`/trail/${item.trail.id}`)}
        />
      )}
      ListHeaderComponent={<View style={styles.header}>{header}</View>}
      contentContainerStyle={styles.list}
      refreshControl={
        signedIn ? <RefreshControl refreshing={refreshing} onRefresh={() => void refresh()} tintColor={colors.crumbStrong} /> : undefined
      }
      ListEmptyComponent={
        !signedIn ? (
          <StateView
            kind="message"
            title="See what’s trending"
            body="Log in to see the trails people are doing lately."
            action={{ label: 'Log in', onPress: () => router.push('/sign-in') }}
          />
        ) : state.status === 'loading' ? (
          <View style={styles.loading}>
            <StateView kind="loading" />
          </View>
        ) : state.status === 'error' ? (
          <StateView
            kind="message"
            title="Couldn’t load what’s trending"
            body="Check your connection and try again."
            action={{ label: 'Try again', onPress: () => void refresh() }}
          />
        ) : (
          <StateView kind="message" title="Nothing trending yet" body="When people start and finish trails, the busiest show up here." />
        )
      }
    />
  )
}

const styles = StyleSheet.create({
  list: { paddingHorizontal: 16, paddingBottom: 32 },
  header: { marginBottom: 8 },
  loading: { paddingTop: 40 },
})
