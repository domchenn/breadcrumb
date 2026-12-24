/**
 * Home's feed: posts from people you follow, newest first, as picture-first cards two to
 * a row (HomePost, owner 2026-12-24), then "You're caught up" with a link to Make, then
 * "From locals you might like": popular trails by people you don't follow yet, each with
 * a Follow link. Only real data: "did this" is people you follow who finished the trail,
 * else everyone's "would do it again". Used by src/app/(tabs)/(explore)/index.tsx.
 */
import { useCallback, useEffect, useState, type ReactNode } from 'react'
import { RefreshControl, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native'
import { useRouter } from 'expo-router'
import type { ActivityItem, FeedTrail, TrailCreator } from '@breadcrumb/contracts'
import { AppText } from '@/components/AppText'
import { StateView } from '@/components/StateView'
import { NO_FILTERS } from '@/features/explore/filters'
import { fetchTrails, useSaving, type TrailsState } from '@/features/explore/trailData'
import { useFollowing } from '@/features/people/useFollowing'
import { api } from '@/lib/api'
import { useSession } from '@/lib/session'
import { dayLabel } from '@/lib/trailFormat'
import { ratingScore } from '@/lib/verdict'
import { colors, display, system } from '@/theme/tokens'
import { firstName, HomePost } from './HomePost'
import { savedOverlap } from './savedStops'

/** The grid's side margin and the gap between its two columns. */
const GRID_SIDE = 16
const GRID_GAP = 12

/** How many locals' posts Home suggests. */
const LOCALS = 6

/** `at`: when it loaded, for "this week". */
type Loaded = { trails: TrailsState; activity: ActivityItem[]; at: number }

async function loadFeed(signedIn: boolean): Promise<Loaded> {
  const [trails, activity] = await Promise.all([
    fetchTrails(NO_FILTERS, signedIn),
    signedIn && api ? api.getFriendsActivity(100).then((a) => a.items, () => []) : Promise.resolve([]),
  ])
  return { trails, activity, at: Date.now() }
}

/** Most rated first, then best rated, then newest. */
const byPopularity = (a: FeedTrail, b: FeedTrail) =>
  b.rating.count - a.rating.count || ratingScore(b.rating) - ratingScore(a.rating) || b.createdAt.localeCompare(a.createdAt)

/** Followed posts from the last 7 days, for the header's "N new this week"; null while unknown or signed out. */
export type HomeSummary = { newThisWeek: number } | null

const WEEK_MS = 7 * 86_400_000

export function HomeFeed({ topInset, onSummary }: { topInset: number; onSummary: (summary: HomeSummary) => void }) {
  const router = useRouter()
  const { width: screenWidth } = useWindowDimensions()
  const { session } = useSession()
  const me = session?.user.id ?? null
  const saving = useSaving(me)
  const follows = useFollowing()
  const [loaded, setLoaded] = useState<{ me: string | null; value: Loaded } | null>(null)
  const [refreshing, setRefreshing] = useState(false)

  const load = useCallback(async () => {
    const value = await loadFeed(me !== null)
    setLoaded({ me, value })
  }, [me])

  useEffect(() => {
    let cancelled = false
    void loadFeed(me !== null).then((value) => !cancelled && setLoaded({ me, value }))
    return () => {
      cancelled = true
    }
  }, [me])

  const current = loaded?.me === me ? loaded.value : null
  const trails = current?.trails.status === 'ready' ? current.trails.trails : []

  const overlapOf = savedOverlap(trails, saving.statusOf)

  const activity = current?.activity ?? []
  /** People you follow who finished each trail, first names, newest first. */
  const doneBy = new Map<string, string[]>()
  for (const item of activity) {
    if (item.kind !== 'finished') continue
    const list = doneBy.get(item.trailId) ?? []
    const name = firstName(item.person)
    if (!list.includes(name)) list.push(name)
    doneBy.set(item.trailId, list)
  }
  const doneFor = (trail: FeedTrail) => (doneBy.get(trail.id) ?? []).filter((n) => !trail.creator || n !== firstName(trail.creator))

  const byId = new Map(trails.map((t) => [t.id, t]))
  const seen = new Set<string>()
  const fromFollows = activity.flatMap((item) => {
    const trail = byId.get(item.trailId)
    if (item.kind !== 'made' || !trail || seen.has(trail.id)) return []
    seen.add(trail.id)
    return [{ trail, person: item.person, at: item.at }]
  })
  const loadedAt = current?.at ?? 0
  const newThisWeek = fromFollows.filter((p) => loadedAt - Date.parse(p.at) < WEEK_MS).length
  const summaryKey = current && me ? newThisWeek : null
  useEffect(() => {
    onSummary(summaryKey === null ? null : { newThisWeek: summaryKey })
  }, [summaryKey, onSummary])

  // People with posts above aren't suggested again, even once you unfollow them here.
  const posters = new Set(activity.map((i) => i.person.id))
  const locals = trails
    .filter((t) => t.creator && t.creator.id !== me && !posters.has(t.creator.id) && !seen.has(t.id))
    .sort(byPopularity)
    .slice(0, LOCALS)

  const followLink = (person: TrailCreator) =>
    person.id === me
      ? undefined
      : {
          on: follows.following.has(person.id),
          busy: follows.pending.has(person.id),
          onPress: () => {
            if (!follows.signedIn) router.push('/sign-in')
            else void follows.setFollowing(person.id, !follows.following.has(person.id))
          },
        }

  /** Two cards a row, GRID_SIDE from the edges and GRID_GAP apart. */
  const cardWidth = Math.floor((screenWidth - GRID_SIDE * 2 - GRID_GAP) / 2)

  const post = (trail: FeedTrail, person: TrailCreator, when: string | null, local: boolean) => (
    <HomePost
      key={trail.id}
      trail={trail}
      person={person}
      width={cardWidth}
      overlap={overlapOf(trail)}
      doneBy={doneFor(trail)}
      when={when}
      follow={local ? followLink(person) : undefined}
      saved={saving.statusOf(trail.id)}
      onToggleSave={() => void saving.toggle(trail.id)}
    />
  )

  let body: ReactNode
  if (!current) {
    body = (
      <View style={styles.loading}>
        <StateView kind="loading" />
      </View>
    )
  } else if (current.trails.status !== 'ready') {
    body = <StateView kind="message" title="Couldn’t load Home" body="Check your connection and try again." action={{ label: 'Try again', onPress: () => void load() }} />
  } else {
    body = (
      <>
        {fromFollows.length > 0 ? <View style={styles.grid}>{fromFollows.map(({ trail, person, at }) => post(trail, person, dayLabel(at), false))}</View> : null}
        {fromFollows.length > 0 ? (
          <View style={styles.caught}>
            <AppText style={styles.caughtTitle} accessibilityRole="header">
              You’re caught up
            </AppText>
            <AppText style={styles.caughtSub}>
              Been somewhere good?{' '}
              <AppText accessibilityRole="link" onPress={() => router.push('/make')} style={styles.link}>
                Add it to your profile
              </AppText>
            </AppText>
          </View>
        ) : (
          <View style={styles.empty}>
            <AppText style={styles.emptyTitle} accessibilityRole="header">
              {me ? 'Nobody you follow has posted yet.' : 'See where people went.'}
            </AppText>
            <AppText style={styles.emptySub}>
              {me ? 'Know someone who goes out? ' : 'Sign in to follow people and save their days. '}
              <AppText accessibilityRole="link" onPress={() => router.push(me ? '/find-people' : '/sign-in')} style={styles.link}>
                {me ? 'Find people' : 'Sign in'}
              </AppText>
            </AppText>
          </View>
        )}
        {locals.length > 0 ? (
          <>
            <AppText style={styles.section} accessibilityRole="header">
              From locals you might like
            </AppText>
            <View style={styles.grid}>{locals.map((t) => post(t, t.creator!, t.neighborhood, true))}</View>
          </>
        ) : null}
      </>
    )
  }

  return (
    <ScrollView
      contentContainerStyle={[styles.content, { paddingTop: topInset }]}
      scrollIndicatorInsets={{ top: topInset }}
      keyboardDismissMode="on-drag"
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          progressViewOffset={topInset}
          tintColor={colors.muted}
          onRefresh={async () => {
            setRefreshing(true)
            await load()
            setRefreshing(false)
          }}
        />
      }
    >
      {body}
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  content: { paddingBottom: 140 },
  loading: { paddingTop: 40 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', columnGap: GRID_GAP, rowGap: 22, paddingHorizontal: GRID_SIDE, paddingTop: 16, paddingBottom: 24 },
  caught: { paddingTop: 22, paddingHorizontal: 20, paddingBottom: 24, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.line },
  caughtTitle: { fontFamily: display.semibold, fontSize: 21, lineHeight: 25, letterSpacing: display.tracking(21), color: colors.ink },
  caughtSub: { ...system.regular, fontSize: 15, lineHeight: 20, color: colors.ink2, marginTop: 4 },
  link: { ...system.semibold, color: colors.ink, textDecorationLine: 'underline' },
  empty: { paddingVertical: 26, paddingHorizontal: 20 },
  emptyTitle: { fontFamily: display.semibold, fontSize: 25, lineHeight: 29, letterSpacing: display.tracking(25), color: colors.ink },
  emptySub: { ...system.regular, fontSize: 16, lineHeight: 22, color: colors.ink2, marginTop: 10 },
  section: { ...system.semibold, fontSize: 15, lineHeight: 20, color: colors.ink2, marginTop: 22, marginHorizontal: 20 },
})
