/**
 * Home's feed (owner, 2026-12-24: the earlier Explore sections, with picture-first cards).
 * A sideways row of tiles (For you, Tonight, Quick, Cheap, Outdoors, Food, Arts,
 * Following), then:
 * - For you: Popular around you (two to a row; nearest first when your location is
 *   already allowed, else "Popular in Boston"), From people you follow (a sideways row,
 *   newest first), "Can't decide? Let us pick", and Quick ones, under 2 hours (sideways).
 * - Another tile: every itinerary that fits, two to a row. Following: what people you follow posted.
 * Cards are HomePost: a picture, then the stops instead of a title, with a stop that's on
 * an itinerary you saved in orange. The page scrolls down; the rows scroll sideways.
 * The screen owns the tab and where you are (HomeTab, here): as soon as the page scrolls
 * (SWAP_AT), onPastTiles tells it to show them as tabs there (HOME_TABS); picking one
 * then brings its section up just below. Only real data. Used by src/app/(tabs)/(explore)/index.tsx.
 */
import { useCallback, useEffect, useRef, useState, type ElementRef, type ReactNode } from 'react'
import { Pressable, RefreshControl, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native'
import { useRouter } from 'expo-router'
import { ChevronRight, Dices, Moon, Palette, PiggyBank, Star, Timer, Trees, Users, Utensils, type LucideIcon } from 'lucide-react-native'
import type { ActivityItem, FeedTrail, TrailCreator } from '@breadcrumb/contracts'
import { AppText } from '@/components/AppText'
import { StateView } from '@/components/StateView'
import { NO_FILTERS } from '@/features/explore/filters'
import { fetchTrails, useSaving, type TrailsState } from '@/features/explore/trailData'
import { api } from '@/lib/api'
import { tapLight } from '@/lib/haptics'
import type { Here } from '@/lib/location'
import { milesBetween } from '@/lib/mbta'
import { useSession } from '@/lib/session'
import { dayLabel, formatMinutes } from '@/lib/trailFormat'
import { ratingScore } from '@/lib/verdict'
import { colors, fonts, text } from '@/theme/tokens'
import { firstName, HomePost } from './HomePost'
import { savedOverlap } from './savedStops'

export type HomeTab = 'for-you' | 'tonight' | 'quick' | 'cheap' | 'outdoors' | 'food' | 'arts' | 'following'

export const HOME_TABS: { id: HomeTab; label: string; icon: LucideIcon; fits?: (t: FeedTrail) => boolean; title?: string }[] = [
  { id: 'for-you', label: 'For you', icon: Star },
  { id: 'tonight', label: 'Tonight', icon: Moon, fits: (t) => t.places.some((p) => p.openLate), title: 'Open late tonight' },
  { id: 'quick', label: 'Quick', icon: Timer, fits: (t) => t.estimatedMinutes !== null && t.estimatedMinutes <= 120, title: 'Quick ones, under 2 hours' },
  { id: 'cheap', label: 'Cheap', icon: PiggyBank, fits: (t) => t.estimatedCost !== null && t.estimatedCost <= 15, title: '$15 or less' },
  { id: 'outdoors', label: 'Outdoors', icon: Trees, fits: (t) => t.category === 'outdoors', title: 'Outdoors' },
  { id: 'food', label: 'Food', icon: Utensils, fits: (t) => t.category === 'food_drink', title: 'Food and drink' },
  { id: 'arts', label: 'Arts', icon: Palette, fits: (t) => t.category === 'arts_culture', title: 'Arts and culture' },
  { id: 'following', label: 'Following', icon: Users },
]

/** Side margin and the gap between cards. */
const PAD = 16
const GAP = 12
/** Cards in a sideways row before See all. */
const ROW_MAX = 10
/** Height of the header's tab row (the tiles as tabs, once scrolled past). */
export const TAB_STRIP_HEIGHT = 44
/** How far you scroll before the header swaps to your city and the tabs (owner, 2026-12-24: right away, not once the tiles are gone). */
const SWAP_AT = 16

/** `at`: when it loaded, for "this week". */
type Loaded = { trails: TrailsState; activity: ActivityItem[] }

async function loadFeed(signedIn: boolean): Promise<Loaded> {
  const [trails, activity] = await Promise.all([
    fetchTrails(NO_FILTERS, signedIn),
    signedIn && api ? api.getFriendsActivity(100).then((a) => a.items, () => []) : Promise.resolve([]),
  ])
  return { trails, activity }
}

/** Most rated first, then best rated, then newest. */
const byPopularity = (a: FeedTrail, b: FeedTrail) =>
  b.rating.count - a.rating.count || ratingScore(b.rating) - ratingScore(a.rating) || b.createdAt.localeCompare(a.createdAt)

export function HomeFeed({
  topInset,
  tab,
  onTab: setTab,
  here,
  onScrolled,
  onPastTiles,
}: {
  /** Height of the header over the feed (without its tab row). */
  topInset: number
  tab: HomeTab
  onTab: (tab: HomeTab) => void
  /** Where to rank "Popular around you" from; null for Boston. Never stored. */
  here: Here | null
  /** True once anything has scrolled under the header. */
  onScrolled: (scrolled: boolean) => void
  /** True once the page has scrolled SWAP_AT, so the header shows your city and the tabs. */
  onPastTiles: (past: boolean) => void
}) {
  const router = useRouter()
  const { width: screenWidth, height: screenHeight } = useWindowDimensions()
  const { session } = useSession()
  const me = session?.user.id ?? null
  const saving = useSaving(me)
  const scrollRef = useRef<ElementRef<typeof ScrollView>>(null)
  /** Scroll offset at which the tiles are under the header's tab row. */
  const [tilesOff, setTilesOff] = useState<number | null>(null)
  const scrolled = useRef(false)
  const past = useRef(false)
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
  /** People you follow who finished each itinerary, first names, newest first. */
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

  // A tab picked from the header's row: bring its section up just under that row.
  useEffect(() => {
    if (past.current && tilesOff !== null) scrollRef.current?.scrollTo({ y: tilesOff, animated: false })
    // Only when the tab changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab])

  const milesTo = (t: FeedTrail) => {
    const first = t.places[0]
    return here && first?.latitude != null && first.longitude != null ? milesBetween(here, { latitude: first.latitude, longitude: first.longitude }) : null
  }
  /** Popular first, nearest first when we know where you are. */
  const ranked = (list: FeedTrail[]) => {
    const popular = [...list].sort(byPopularity)
    return here ? popular.sort((a, b) => (milesTo(a) ?? Infinity) - (milesTo(b) ?? Infinity)) : popular
  }
  /** "3 hr · 0.8 mi away", or the neighborhood when we don't know where you are. */
  const metaOf = (t: FeedTrail) => {
    const miles = milesTo(t)
    const parts = [
      t.estimatedMinutes ? formatMinutes(t.estimatedMinutes) : null,
      miles !== null ? `${miles < 0.1 ? 'under 0.1' : miles.toFixed(1)} mi away` : t.neighborhood,
    ].filter(Boolean)
    return parts.length ? parts.join(' · ') : null
  }

  const gridWidth = Math.floor((screenWidth - PAD * 2 - GAP) / 2)
  const rowWidth = Math.floor((screenWidth - PAD * 2 - GAP) / 2.12)

  const card = (trail: FeedTrail, width: number, opts: { person?: TrailCreator; when?: string | null } = {}) => {
    const person = opts.person ?? trail.creator
    if (!person) return null
    return (
      <HomePost
        key={trail.id}
        trail={trail}
        person={person}
        width={width}
        overlap={overlapOf(trail)}
        doneBy={doneFor(trail)}
        when={opts.when !== undefined ? opts.when : metaOf(trail)}
        saved={saving.statusOf(trail.id)}
        onToggleSave={() => void saving.toggle(trail.id)}
      />
    )
  }
  const gridOf = (list: FeedTrail[]) => <View style={styles.grid}>{list.map((t) => card(t, gridWidth))}</View>
  const rowOf = (cards: ReactNode[]) => (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
      {cards}
    </ScrollView>
  )

  const tiles = (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.chips}
      onLayout={(e) => {
        const { y, height } = e.nativeEvent.layout
        setTilesOff(Math.max(0, y + height - topInset - TAB_STRIP_HEIGHT))
      }}
    >
      {HOME_TABS.map(({ id, label, icon: Icon }) => {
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

  let body: ReactNode
  if (!current) {
    body = (
      <View style={styles.loading}>
        <StateView kind="loading" />
      </View>
    )
  } else if (current.trails.status !== 'ready') {
    body = <StateView kind="message" title="Couldn’t load Home" body="Check your connection and try again." action={{ label: 'Try again', onPress: () => void load() }} />
  } else if (tab === 'following') {
    body = (
      <>
        <Heading title="From people you follow" sub={fromFollows.length > 0 ? 'What they posted, newest first' : undefined} />
        {fromFollows.length > 0 ? (
          <View style={styles.grid}>{fromFollows.map(({ trail, person, at }) => card(trail, gridWidth, { person, when: dayLabel(at) }))}</View>
        ) : (
          <View style={styles.empty}>
            <AppText style={styles.emptyText}>
              {me ? 'Nobody you follow has posted yet. ' : 'Sign in to follow people and save their days. '}
              <AppText accessibilityRole="link" onPress={() => router.push(me ? '/find-people' : '/sign-in')} style={styles.link}>
                {me ? 'Find people' : 'Sign in'}
              </AppText>
            </AppText>
          </View>
        )}
      </>
    )
  } else if (tab !== 'for-you') {
    const def = HOME_TABS.find((t) => t.id === tab)!
    const list = ranked(trails.filter(def.fits!))
    body = (
      <>
        <Heading title={def.title!} sub={list.length === 0 ? 'Nothing here yet. New itineraries show up as people post them.' : undefined} />
        {gridOf(list)}
      </>
    )
  } else {
    const popular = ranked(trails.slice().sort(byPopularity).slice(0, 12)).slice(0, 4)
    const quick = trails.filter(HOME_TABS[2]!.fits!).sort(byPopularity)
    body = (
      <>
        <Heading title={here ? 'Popular around you' : 'Popular in Boston'} sub={here ? 'What people nearby keep doing' : 'What people keep doing'} />
        {gridOf(popular)}

        {fromFollows.length > 0 ? (
          <>
            <Heading
              title="From people you follow"
              sub="What they posted, newest first"
              onSeeAll={fromFollows.length > ROW_MAX ? () => setTab('following') : undefined}
            />
            {rowOf(fromFollows.slice(0, ROW_MAX).map(({ trail, person, at }) => card(trail, rowWidth, { person, when: dayLabel(at) })))}
          </>
        ) : null}

        {trails.length > 0 ? (
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              tapLight()
              const pick = trails[Math.floor(Math.random() * trails.length)]
              if (pick) router.push(`/trail/${pick.id}`)
            }}
            style={({ pressed }) => [styles.pick, pressed && styles.pressed]}
          >
            <View style={styles.pickIcon}>
              <Dices size={26} strokeWidth={2} color={colors.crumb} />
            </View>
            <View style={styles.pickText}>
              <AppText style={styles.pickTitle}>Can’t decide? Let us pick</AppText>
              <AppText style={styles.pickSub}>One itinerary, chosen for right now</AppText>
            </View>
            <ChevronRight size={20} strokeWidth={2.2} color={colors.muted} />
          </Pressable>
        ) : null}

        {quick.length > 0 ? (
          <>
            <Heading title="Quick ones, under 2 hours" onSeeAll={() => setTab('quick')} />
            {rowOf(quick.slice(0, ROW_MAX).map((t) => card(t, rowWidth)))}
          </>
        ) : null}
      </>
    )
  }

  return (
    <ScrollView
      ref={scrollRef}
      scrollEventThrottle={16}
      onScroll={(e) => {
        const y = e.nativeEvent.contentOffset.y
        const isScrolled = y > 4
        if (isScrolled !== scrolled.current) onScrolled((scrolled.current = isScrolled))
        const isPast = y > SWAP_AT
        if (isPast !== past.current) onPastTiles((past.current = isPast))
      }}
      // Tall enough to stay past the tiles when a short tab is picked from the header's row.
      contentContainerStyle={[styles.content, { paddingTop: topInset + 4, minHeight: tilesOff !== null ? screenHeight + tilesOff : undefined }]}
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
      {tiles}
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
  loading: { paddingTop: 40 },
  chips: { paddingHorizontal: PAD - 4, gap: 4, paddingBottom: 8 },
  chip: { width: 92, paddingTop: 12, paddingBottom: 12, borderRadius: 22, alignItems: 'center', gap: 8 },
  chipOn: { backgroundColor: colors.paper },
  chipIcon: { width: 58, height: 58, borderRadius: 29, backgroundColor: colors.crumbTint, alignItems: 'center', justifyContent: 'center' },
  chipIconOn: { backgroundColor: colors.white },
  chipLabel: { fontFamily: fonts.semibold, fontSize: text.base, color: colors.ink },
  heading: { flexDirection: 'row', alignItems: 'flex-end', paddingHorizontal: PAD, marginTop: 22, marginBottom: 14, gap: 12 },
  headingText: { flex: 1, gap: 2 },
  headingTitle: { fontFamily: fonts.extrabold, fontSize: 24, lineHeight: 28, letterSpacing: -0.8, color: colors.ink },
  headingSub: { fontFamily: fonts.regular, fontSize: text.md, color: colors.muted },
  seeAll: { fontFamily: fonts.semibold, fontSize: text.md, color: colors.ink2 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: PAD, columnGap: GAP, rowGap: 22 },
  row: { paddingHorizontal: PAD, gap: GAP },
  empty: { paddingHorizontal: PAD },
  emptyText: { fontFamily: fonts.regular, fontSize: text.md, lineHeight: 22, color: colors.ink2 },
  link: { fontFamily: fonts.semibold, color: colors.ink, textDecorationLine: 'underline' },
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
