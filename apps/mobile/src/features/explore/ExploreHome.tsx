/**
 * Explore's home (Explore K3 design): a sideways row of icon tiles (For you, Tonight,
 * Quick, Cheap, Outdoors, Food, Arts, Following), then:
 * - For you: Popular around you (2×2; nearest first when your location is already
 *   allowed, else "Popular in Boston"), New from people you follow (a list of trails
 *   they made, newest first, each saying when one of its stops is also on a trail you
 *   saved, with a bookmark), "Can't decide? Let us pick" (opens a random trail) and
 *   Quick ones, under 2 hours.
 * - Another tile: every trail that fits, two across (Tonight = a stop open late; Quick =
 *   2 hours or less; Cheap = $15 or less; the rest by category). Following shows the
 *   friends feed.
 * - Searching or any filter: the matching trails, two across.
 * Only real data: no invented times, tags or social proof (the design's Date / Visitors /
 * Solo would need a "good for" tag on trails). Used by src/app/(tabs)/(explore)/index.tsx.
 */
import { useEffect, useState, type ReactNode } from 'react'
import { Pressable, RefreshControl, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native'
import { useRouter } from 'expo-router'
import { ChevronRight, Dices, Moon, Palette, PiggyBank, Star, Timer, Trees, Users, Utensils, type LucideIcon } from 'lucide-react-native'
import type { FeedTrail, TrailCreator } from '@breadcrumb/contracts'
import { AppText } from '@/components/AppText'
import { StateView } from '@/components/StateView'
import { activeFilterCount, matchesSearch, NO_FILTERS, type Filters } from '@/features/explore/filters'
import { FriendsFeed } from '@/features/explore/FriendsFeed'
import { fetchTrails, useSaving, type TrailsState } from '@/features/explore/trailData'
import { api } from '@/lib/api'
import { tapLight } from '@/lib/haptics'
import { getHereIfAllowed, type Here } from '@/lib/location'
import { milesBetween } from '@/lib/mbta'
import { useSession } from '@/lib/session'
import { colors, fonts, text } from '@/theme/tokens'
import { FollowedTrailRow } from './FollowedTrailRow'
import { TrailTile } from './TrailTile'

type Tab = 'for-you' | 'tonight' | 'quick' | 'cheap' | 'outdoors' | 'food' | 'arts' | 'following'

const TABS: { id: Tab; label: string; icon: LucideIcon; fits?: (t: FeedTrail) => boolean; title?: string }[] = [
  { id: 'for-you', label: 'For you', icon: Star },
  { id: 'tonight', label: 'Tonight', icon: Moon, fits: (t) => t.places.some((p) => p.openLate), title: 'Open late tonight' },
  { id: 'quick', label: 'Quick', icon: Timer, fits: (t) => t.estimatedMinutes !== null && t.estimatedMinutes <= 120, title: 'Quick ones, under 2 hours' },
  { id: 'cheap', label: 'Cheap', icon: PiggyBank, fits: (t) => t.estimatedCost !== null && t.estimatedCost <= 15, title: '$15 or less' },
  { id: 'outdoors', label: 'Outdoors', icon: Trees, fits: (t) => t.category === 'outdoors', title: 'Outdoors' },
  { id: 'food', label: 'Food', icon: Utensils, fits: (t) => t.category === 'food_drink', title: 'Food and drink' },
  { id: 'arts', label: 'Arts', icon: Palette, fits: (t) => t.category === 'arts_culture', title: 'Arts and culture' },
  { id: 'following', label: 'Following', icon: Users },
]

const PAD = 16
const GAP = 12

type Made = { trailId: string; person: TrailCreator; at: string }

type Loaded = { key: string; trails: TrailsState; here: Here | null; made: Made[] }

/** Trails (with the filters), your position if already allowed, and trails people you follow made. */
async function loadHome(key: string, filters: Filters): Promise<Loaded> {
  const [trails, here, activity] = await Promise.all([
    fetchTrails(filters, true),
    getHereIfAllowed(),
    api?.getFriendsActivity(30).catch(() => null) ?? Promise.resolve(null),
  ])
  const made = (activity?.items ?? []).filter((i) => i.kind === 'made').map((i) => ({ trailId: i.trailId, person: i.person, at: i.at }))
  return { key, trails, here, made }
}

/** Most rated first, then best rated, then newest. */
const byPopularity = (a: FeedTrail, b: FeedTrail) =>
  b.rating.count - a.rating.count || (b.rating.average ?? 0) - (a.rating.average ?? 0) || b.createdAt.localeCompare(a.createdAt)

export function ExploreHome({
  filters,
  query,
  topInset,
  onScrolled,
}: {
  filters: Filters
  query: string
  topInset: number
  onScrolled: (scrolled: boolean) => void
}) {
  const router = useRouter()
  const { width } = useWindowDimensions()
  const [tab, setTab] = useState<Tab>('for-you')
  const [state, setState] = useState<{ key: string; value: TrailsState } | null>(null)
  const [here, setHere] = useState<Here | null>(null)
  const [made, setMade] = useState<Made[]>([])
  const [refreshing, setRefreshing] = useState(false)
  const { session } = useSession()
  const saving = useSaving(session?.user.id ?? null)
  const filtering = activeFilterCount(filters) > 0
  const key = JSON.stringify(filters)

  function apply(loaded: Loaded) {
    setState({ key: loaded.key, value: loaded.trails })
    setHere(loaded.here)
    setMade(loaded.made)
  }

  async function load() {
    apply(await loadHome(key, filtering ? filters : NO_FILTERS))
  }

  useEffect(() => {
    let cancelled = false
    void loadHome(key, filtering ? filters : NO_FILTERS).then((loaded) => {
      if (cancelled) return
      setState({ key: loaded.key, value: loaded.trails })
      setHere(loaded.here)
      setMade(loaded.made)
    })
    return () => {
      cancelled = true
    }
    // `key` stands for the filters.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])

  const current: TrailsState = state?.key === key ? state.value : { status: 'loading' }
  const all = current.status === 'ready' ? current.trails.filter((t) => matchesSearch(t, query)) : []
  const milesTo = (t: FeedTrail) => {
    const first = t.places[0]
    return here && first?.latitude != null && first.longitude != null ? milesBetween(here, { latitude: first.latitude, longitude: first.longitude }) : null
  }
  /** Popular first, nearest first when we know where you are. */
  const ranked = (list: FeedTrail[]) => {
    const popular = [...list].sort(byPopularity)
    return here ? popular.sort((a, b) => (milesTo(a) ?? Infinity) - (milesTo(b) ?? Infinity)) : popular
  }

  const grid = (width - PAD * 2 - GAP) / 2
  const rowTile = (width - PAD * 2 - GAP) / 2.12

  const chips = (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
      {TABS.map(({ id, label, icon: Icon }) => {
        const on = id === tab
        return (
          <Pressable
            key={id}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            onPress={() => {
              if (!on) tapLight()
              setTab(id)
            }}
            style={[styles.chip, on && styles.chipOn]}
          >
            <View style={[styles.chipIcon, on && styles.chipIconOn]}>
              <Icon size={24} strokeWidth={2} color={colors.crumb} fill={id === 'for-you' ? colors.crumb : 'transparent'} />
            </View>
            <AppText style={styles.chipLabel}>{label}</AppText>
          </Pressable>
        )
      })}
    </ScrollView>
  )

  const searching = query.trim() !== '' || filtering

  if (tab === 'following' && !searching) {
    return <FriendsFeed onScrolled={onScrolled} topInset={topInset} header={chips} />
  }

  const gridOf = (list: FeedTrail[]) => (
    <View style={styles.grid}>
      {list.map((t) => (
        <TrailTile key={t.id} trail={t} width={grid} miles={milesTo(t)} />
      ))}
    </View>
  )

  const rowOf = (list: FeedTrail[]) => (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
      {list.map((trail) => (
        <TrailTile key={trail.id} trail={trail} width={rowTile} miles={milesTo(trail)} />
      ))}
    </ScrollView>
  )

  let body: ReactNode
  if (current.status === 'loading') {
    body = (
      <View style={styles.loading}>
        <StateView kind="loading" />
      </View>
    )
  } else if (current.status !== 'ready') {
    body = <StateView kind="message" title="Couldn’t load trails" body="Check your connection and try again." action={{ label: 'Try again', onPress: () => void load() }} />
  } else if (searching) {
    body = (
      <>
        <Heading title={all.length === 0 ? 'No trails match' : `${all.length} ${all.length === 1 ? 'trail' : 'trails'}`} sub={all.length === 0 ? 'Try fewer filters or another word.' : undefined} />
        {gridOf(ranked(all))}
      </>
    )
  } else if (tab !== 'for-you') {
    const def = TABS.find((t) => t.id === tab)!
    const list = ranked(all.filter(def.fits!))
    body = (
      <>
        <Heading title={def.title!} sub={list.length === 0 ? 'Nothing here yet. New trails show up as they’re made.' : undefined} />
        {gridOf(list)}
      </>
    )
  } else {
    const popular = ranked(all.slice().sort(byPopularity).slice(0, 12)).slice(0, 4)
    const byId = new Map(all.map((t) => [t.id, t]))
    const seen = new Set<string>()
    const fromFollows = made.flatMap(({ trailId, person, at }) => {
      const trail = byId.get(trailId)
      if (!trail || seen.has(trailId)) return []
      seen.add(trailId)
      return [{ trail, person, at }]
    })
    // Stops of the trails you saved (not started), by name, with the first such trail's title.
    const savedStops = new Map<string, { id: string; title: string }>()
    for (const t of all) {
      if (saving.statusOf(t.id) !== 'saved') continue
      for (const p of t.places) {
        const k = p.name.trim().toLowerCase()
        if (k && !savedStops.has(k)) savedStops.set(k, { id: t.id, title: t.title })
      }
    }
    const overlapOf = (trail: FeedTrail) => {
      for (const p of trail.places) {
        const hit = savedStops.get(p.name.trim().toLowerCase())
        if (hit && hit.id !== trail.id) return { stop: p.name, savedTitle: hit.title }
      }
      return null
    }
    const quick = all.filter(TABS[2]!.fits!).sort(byPopularity)
    body = (
      <>
        <Heading title={here ? 'Popular around you' : 'Popular in Boston'} sub={here ? 'What people nearby keep doing' : 'What people keep doing'} />
        {gridOf(popular)}

        {fromFollows.length > 0 ? (
          <>
            <Heading title="New from people you follow" onSeeAll={fromFollows.length > 5 ? () => setTab('following') : undefined} />
            <View style={styles.list}>
              {fromFollows.slice(0, 5).map(({ trail, person, at }) => (
                <FollowedTrailRow
                  key={trail.id}
                  trail={trail}
                  person={person}
                  at={at}
                  overlap={overlapOf(trail)}
                  saved={saving.statusOf(trail.id)}
                  onToggleSave={() => void saving.toggle(trail.id)}
                />
              ))}
            </View>
          </>
        ) : null}

        {all.length > 0 ? (
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              tapLight()
              const pick = all[Math.floor(Math.random() * all.length)]
              if (pick) router.push(`/trail/${pick.id}`)
            }}
            style={({ pressed }) => [styles.pick, pressed && styles.pressed]}
          >
            <View style={styles.pickIcon}>
              <Dices size={26} strokeWidth={2} color={colors.crumb} />
            </View>
            <View style={styles.pickText}>
              <AppText style={styles.pickTitle}>Can’t decide? Let us pick</AppText>
              <AppText style={styles.pickSub}>One trail, chosen for right now</AppText>
            </View>
            <ChevronRight size={20} strokeWidth={2.2} color={colors.muted} />
          </Pressable>
        ) : null}

        {quick.length > 0 ? (
          <>
            <Heading title="Quick ones, under 2 hours" onSeeAll={() => setTab('quick')} />
            {rowOf(quick.slice(0, 10))}
          </>
        ) : null}
      </>
    )
  }

  return (
    <ScrollView
      scrollEventThrottle={32}
      onScroll={(e) => onScrolled(e.nativeEvent.contentOffset.y > 24)}
      contentContainerStyle={[styles.content, { paddingTop: topInset + 4 }]}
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
      {chips}
      {body}
    </ScrollView>
  )
}

function Heading({ title, sub, onSeeAll }: { title: string; sub?: string; onSeeAll?: () => void }) {
  return (
    <View style={styles.heading}>
      <View style={styles.headingText}>
        <AppText style={styles.headingTitle} accessibilityRole="header">
          {title}
        </AppText>
        {sub ? <AppText style={styles.headingSub}>{sub}</AppText> : null}
      </View>
      {onSeeAll ? (
        <Pressable accessibilityRole="button" accessibilityLabel={`See all: ${title}`} onPress={onSeeAll} hitSlop={8}>
          <AppText style={styles.seeAll}>See all</AppText>
        </Pressable>
      ) : null}
    </View>
  )
}

const styles = StyleSheet.create({
  content: { paddingBottom: 140 },
  chips: { paddingHorizontal: PAD - 4, gap: 4, paddingBottom: 8 },
  chip: { width: 92, paddingTop: 12, paddingBottom: 12, borderRadius: 22, alignItems: 'center', gap: 8 },
  chipOn: { backgroundColor: colors.paper },
  chipIcon: { width: 58, height: 58, borderRadius: 29, backgroundColor: colors.crumbTint, alignItems: 'center', justifyContent: 'center' },
  chipIconOn: { backgroundColor: colors.white },
  chipLabel: { fontFamily: fonts.semibold, fontSize: text.base, color: colors.ink },
  loading: { paddingTop: 40 },
  heading: { flexDirection: 'row', alignItems: 'flex-end', paddingHorizontal: PAD, marginTop: 22, marginBottom: 14, gap: 12 },
  headingText: { flex: 1, gap: 2 },
  headingTitle: { fontFamily: fonts.extrabold, fontSize: 24, lineHeight: 28, letterSpacing: -0.8, color: colors.ink },
  headingSub: { fontFamily: fonts.regular, fontSize: text.md, color: colors.muted },
  seeAll: { fontFamily: fonts.semibold, fontSize: text.md, color: colors.ink2 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: PAD, columnGap: GAP, rowGap: 22 },
  row: { paddingHorizontal: PAD, gap: GAP },
  list: { gap: 8 },
  pick: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    marginHorizontal: PAD,
    marginTop: 26,
    paddingVertical: 18,
    paddingHorizontal: 18,
    borderRadius: 22,
    backgroundColor: colors.paper,
  },
  pressed: { opacity: 0.75 },
  pickIcon: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  pickText: { flex: 1, gap: 2 },
  pickTitle: { fontFamily: fonts.extrabold, fontSize: text.lg, letterSpacing: -0.3, color: colors.ink },
  pickSub: { fontFamily: fonts.regular, fontSize: text.base, color: colors.ink2 },
})
