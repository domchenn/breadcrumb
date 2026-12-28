/**
 * Saved (owner, 2026-12-28; first the prototype My Trails board), on white. "Saved" with a
 * Search button (it shrinks to a centred title once you scroll), then Continue:
 * itineraries you're partway through. Below, sticky Itineraries · Places · Done · Made
 * tabs with a sliding underline; swipe sideways between them. Itineraries: what people
 * thought · neighborhood, creator · stops, and a bookmark to unsave. Places: single places
 * you saved (features/saved/PlacesTab). Done: the day you finished and your rating. Made:
 * Draft (opens the editor) or who can see it. Search looks across all of them.
 */
import { useCallback, useRef, useState, type ComponentRef } from 'react'
import { Animated as RNAnimated, Image, Pressable, RefreshControl, ScrollView, StyleSheet, TextInput, useWindowDimensions, View } from 'react-native'
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated'
import { useFocusEffect, useRouter } from 'expo-router'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Bookmark, ChevronRight, Globe, Play, Search, Star, UserCheck, Users, X } from 'lucide-react-native'
import type { SavedPlace } from '@breadcrumb/contracts'
import { AppText } from '@/components/AppText'
import { CrumbMark } from '@/components/Logo'
import { HeaderSwap } from '@/components/HeaderSwap'
import { StateView } from '@/components/StateView'
import { TrailThumb } from '@/components/TrailThumb'
import { useCardPhotos } from '@/features/explore/FeedCard'
import { loadMyTrails, matches, type Kind, type MyTrail } from '@/features/mytrails/myTrails'
import { kindLabel } from '@/features/make/placeKinds'
import { PlaceSheet } from '@/features/saved/PlaceSheet'
import { bodyOf, PlaceSavedRow, PlacesTab } from '@/features/saved/PlacesTab'
import { useSavedPlaces } from '@/features/saved/useSavedPlaces'
import { api } from '@/lib/api'
import { tapLight } from '@/lib/haptics'
import { useSession } from '@/lib/session'
import { categoryLabel, stopCount } from '@/lib/trailFormat'
import { verdictOf } from '@/lib/verdict'
import { colors, display, fonts, motion, system, text } from '@/theme/tokens'

type State = { status: 'loading' } | { status: 'ready'; trails: MyTrail[] } | { status: 'error' }
type Tab = 'saved' | 'places' | 'done' | 'made'

const TABS: { value: Tab; label: string }[] = [
  { value: 'saved', label: 'Itineraries' },
  { value: 'places', label: 'Places' },
  { value: 'done', label: 'Done' },
  { value: 'made', label: 'Made' },
]

const EMPTY: Record<Exclude<Tab, 'places'>, [string, string]> = {
  saved: ['No itineraries saved yet', 'Tap the bookmark on any itinerary to keep it here for later.'],
  done: ['Nothing done yet', 'Tap “I did this” on an itinerary and it lands here.'],
  made: ['Nothing made yet', 'Tap + to make your first itinerary.'],
}

const VISIBILITY = {
  public: { label: 'Public', Icon: Globe },
  friends: { label: 'Friends', Icon: Users },
  close_friends: { label: 'Close Friends', Icon: UserCheck },
} as const

const UNDERLINE = 44

export default function MyTrailsScreen() {
  const router = useRouter()
  const insets = useSafeAreaInsets()
  const { width } = useWindowDimensions()
  const { session, loading } = useSession()
  const userId = session?.user.id ?? null
  const [state, setState] = useState<{ userId: string; value: State } | null>(null)
  const [page, setPage] = useState(0)
  const [heights, setHeights] = useState<number[]>(TABS.map(() => 0))
  const [collapsed, setCollapsed] = useState(false)
  const [searchOpen, setSearchOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [refreshing, setRefreshing] = useState(false)
  const [pagerX] = useState(() => new RNAnimated.Value(0))
  const places = useSavedPlaces()
  /** The place opened from search. */
  const [openPlace, setOpenPlace] = useState<SavedPlace | null>(null)
  const pager = useRef<ComponentRef<typeof ScrollView>>(null)

  const load = useCallback(async () => {
    if (!userId) return
    try {
      setState({ userId, value: { status: 'ready', trails: await loadMyTrails(userId) } })
    } catch {
      setState((prev) => (prev?.userId === userId && prev.value.status === 'ready' ? prev : { userId, value: { status: 'error' } }))
    }
  }, [userId])

  useFocusEffect(
    useCallback(() => {
      void load()
    }, [load]),
  )

  if (loading) return <StateView kind="loading" />
  if (!userId) {
    return (
      <StateView
        kind="message"
        title="Saved"
        body="Log in to keep the itineraries and places you save, do and make."
        action={{ label: 'Log in', onPress: () => router.push('/sign-in') }}
      />
    )
  }

  const current: State = state?.userId === userId ? state.value : { status: 'loading' }
  const all = current.status === 'ready' ? current.trails : []
  const of = (kind: Kind) => all.filter((t) => t.kind === kind)
  const q = query.trim().toLowerCase()

  const unsave = async (t: MyTrail) => {
    if (!api) return
    tapLight()
    setState((prev) =>
      prev && prev.value.status === 'ready'
        ? { ...prev, value: { status: 'ready', trails: prev.value.trails.filter((x) => !(x.id === t.id && x.kind === 'saved')) } }
        : prev,
    )
    try {
      await api.unsaveTrail(t.id)
    } catch {
      void load() // put it back
    }
  }

  const open = (t: MyTrail) => {
    if (t.kind === 'made' && t.draft) router.push(`/make?id=${t.id}`)
    else router.push(`/trail/${t.id}`)
  }

  const goTo = (next: number) => {
    if (next !== page) tapLight()
    pager.current?.scrollTo({ x: next * width, animated: true })
    setPage(next)
  }

  const row = (t: MyTrail, first = false) => {
    if (t.kind === 'progress') return <ContinueRow key={`p-${t.id}`} trail={t} first={first} onPress={() => open(t)} />
    if (t.kind === 'saved') return <SavedRow key={`s-${t.id}`} trail={t} onPress={() => open(t)} onUnsave={() => void unsave(t)} />
    if (t.kind === 'done') return <DoneRow key={`d-${t.id}`} trail={t} onPress={() => open(t)} />
    return <MadeRow key={`m-${t.id}`} trail={t} onPress={() => open(t)} />
  }

  const underlineX = pagerX.interpolate({
    inputRange: [0, (TABS.length - 1) * width],
    outputRange: [width / TABS.length / 2 - UNDERLINE / 2, width - width / TABS.length / 2 - UNDERLINE / 2],
    extrapolate: 'clamp',
  })

  const refresh = (
    <RefreshControl
      refreshing={refreshing}
      onRefresh={async () => {
        setRefreshing(true)
        await Promise.all([load(), places.reload()])
        setRefreshing(false)
      }}
      tintColor={colors.muted}
    />
  )

  const body = () => {
    if (current.status === 'loading') return <StateView kind="loading" />
    if (current.status === 'error') {
      return (
        <StateView
          kind="message"
          title="Couldn’t load your itineraries"
          body="Check your connection and try again."
          action={{ label: 'Try again', onPress: () => void load() }}
        />
      )
    }

    if (q) {
      // Each trail once, in the order the page shows them.
      const seen = new Set<string>()
      const found = (['progress', 'saved', 'done', 'made'] as Kind[])
        .flatMap(of)
        .filter((t) => !seen.has(t.id) && matches(t, q) && seen.add(t.id))
      const foundPlaces = (places.places ?? []).filter((p) => [p.name, p.neighborhood, kindLabel(p.kind)].some((s) => s?.toLowerCase().includes(q)))
      const count = found.length + foundPlaces.length
      return (
        <ScrollView keyboardDismissMode="on-drag" keyboardShouldPersistTaps="handled" contentContainerStyle={styles.page}>
          {count > 0 ? (
            <>
              <AppText style={styles.heading}>
                {count} {count === 1 ? 'result' : 'results'}
              </AppText>
              {foundPlaces.map((p) => (
                <PlaceSavedRow key={p.id} place={p} onPress={() => setOpenPlace(p)} onRemove={() => void places.toggle(bodyOf(p))} />
              ))}
              {found.map((t) => row(t, true))}
            </>
          ) : (
            <Empty title={`Nothing matches “${query.trim()}”`} body="Try a neighborhood, a category or a stop name." />
          )}
        </ScrollView>
      )
    }

    const progress = of('progress')
    const lists: Record<Exclude<Tab, 'places'>, MyTrail[]> = { saved: of('saved'), done: of('done'), made: of('made') }
    return (
      <ScrollView
        stickyHeaderIndices={[1]}
        scrollEventThrottle={32}
        onScroll={(e) => {
          const next = e.nativeEvent.contentOffset.y > 24
          if (next !== collapsed) setCollapsed(next)
        }}
        refreshControl={refresh}
      >
        <View>
          {progress.length > 0 ? (
            <View style={styles.continue}>
              <AppText style={styles.heading}>Continue</AppText>
              {progress.map((t, i) => row(t, i === 0))}
            </View>
          ) : null}
        </View>

        {/* React Native replaces a sticky header's own style, so the row sits inside a plain wrapper. */}
        <View>
          <View style={styles.tabs} accessibilityRole="tablist">
            {TABS.map((tab, i) => (
              <Pressable key={tab.value} accessibilityRole="tab" accessibilityState={{ selected: page === i }} onPress={() => goTo(i)} style={styles.tab}>
                <AppText style={[styles.tabText, page === i && styles.tabTextOn]}>
                  {tab.label}
                </AppText>
              </Pressable>
            ))}
            <RNAnimated.View style={[styles.underline, { transform: [{ translateX: underlineX }] }]} />
          </View>
        </View>

        <RNAnimated.ScrollView
          ref={pager}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          scrollEventThrottle={16}
          onScroll={RNAnimated.event([{ nativeEvent: { contentOffset: { x: pagerX } } }], { useNativeDriver: true })}
          onMomentumScrollEnd={(e) => setPage(Math.round(e.nativeEvent.contentOffset.x / width))}
          // Only as tall as the page you're on, so short tabs don't scroll into blank space.
          style={heights[page] ? { height: heights[page] } : undefined}
          contentContainerStyle={styles.pagerContent}
        >
          {TABS.map((tab, i) => (
            <View
              key={tab.value}
              style={[{ width }, styles.page]}
              onLayout={(e) => {
                const h = e.nativeEvent.layout.height
                setHeights((prev) => (prev[i] === h ? prev : prev.map((v, j) => (j === i ? h : v))))
              }}
            >
              {tab.value === 'places' ? (
                <PlacesTab saved={places} />
              ) : lists[tab.value].length > 0 ? (
                lists[tab.value].map((t) => row(t))
              ) : (
                <Empty title={EMPTY[tab.value][0]} body={EMPTY[tab.value][1]} />
              )}
            </View>
          ))}
        </RNAnimated.ScrollView>
      </ScrollView>
    )
  }

  return (
    <View style={styles.screen}>
      <View style={[styles.bar, { paddingTop: insets.top }]}>
        <View style={styles.titleRow}>
          <HeaderSwap
            collapsed={collapsed && !searchOpen}
            balance={44 + 6 - 20}
            big={
              <AppText style={styles.title} accessibilityRole="header">
                Saved
              </AppText>
            }
            small={<AppText style={styles.smallTitleText}>Saved</AppText>}
          />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={searchOpen ? 'Close search' : 'Search what you’ve saved'}
            onPress={() => {
              if (searchOpen) setQuery('')
              setSearchOpen(!searchOpen)
            }}
            hitSlop={4}
            style={styles.headerButton}
          >
            {searchOpen ? <X size={23} strokeWidth={2.1} color={colors.ink} /> : <Search size={23} strokeWidth={2.1} color={colors.ink} />}
          </Pressable>
        </View>
        {searchOpen ? (
          <Animated.View entering={FadeIn.duration(motion.fast)} exiting={FadeOut.duration(motion.fast)} style={styles.searchWrap}>
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder="Search what you’ve saved"
              placeholderTextColor={colors.muted}
              accessibilityLabel="Search what you’ve saved"
              returnKeyType="search"
              clearButtonMode="while-editing"
              autoCorrect={false}
              autoFocus
              style={styles.search}
            />
          </Animated.View>
        ) : null}
      </View>
      {body()}
      <PlaceSheet
        place={openPlace}
        onRemove={(p) => {
          setOpenPlace(null)
          void places.toggle(bodyOf(p))
        }}
        onClose={() => setOpenPlace(null)}
      />
    </View>
  )
}

function Empty({ title, body }: { title: string; body: string }) {
  return (
    <View style={styles.empty}>
      <AppText style={styles.emptyTitle}>{title}</AppText>
      <AppText style={styles.emptyBody}>{body}</AppText>
    </View>
  )
}

/** The trail's first photo, or the real map of its stops. */
function Tile({ trail, size }: { trail: MyTrail; size: number }) {
  const photo = useCardPhotos(trail.id)?.[0]?.url
  return photo ? (
    <Image source={{ uri: photo }} accessibilityIgnoresInvertColors style={{ width: size, height: size, borderRadius: 12, backgroundColor: colors.sand }} />
  ) : (
    <TrailThumb id={trail.id} category={trail.category} size={size} corner={12} />
  )
}

function ContinueRow({ trail, first, onPress }: { trail: MyTrail; first: boolean; onPress: () => void }) {
  const known = trail.next !== null && trail.stopCount > 0
  const n = known ? Math.min(trail.next! + 1, trail.stopCount) : 0
  const line = known
    ? [trail.nextName ? `Next: ${trail.nextName}` : null, `stop ${n} of ${trail.stopCount}`].filter(Boolean).join(' · ')
    : trail.stopCount > 0
      ? `In progress · ${stopCount(trail.stopCount)}`
      : 'In progress'
  const share = known ? Math.min(1, trail.next! / trail.stopCount) : 0
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`${trail.title}. ${line}. Resume`} onPress={onPress} style={({ pressed }) => [styles.continueRow, !first && styles.continueLine, pressed && styles.pressed]}>
      <Tile trail={trail} size={60} />
      <View style={styles.rowBody}>
        <AppText style={styles.rowTitle} numberOfLines={1}>
          {trail.title}
        </AppText>
        <AppText style={styles.muted} numberOfLines={1}>
          {line}
        </AppText>
        <View style={styles.track}>
          <View style={[styles.fill, { width: `${share * 100}%` }]} />
        </View>
      </View>
      <View style={styles.resume}>
        <Play size={14} strokeWidth={0} color={colors.ink} fill={colors.ink} style={styles.play} />
      </View>
    </Pressable>
  )
}

function SavedRow({ trail, onPress, onUnsave }: { trail: MyTrail; onPress: () => void; onUnsave: () => void }) {
  const byline = [trail.creator ? `by @${trail.creator}` : null, trail.stopCount > 0 ? stopCount(trail.stopCount) : null].filter(Boolean).join(' · ')
  return (
    <View style={styles.row}>
      <Pressable accessibilityRole="button" accessibilityLabel={trail.title} onPress={onPress} style={({ pressed }) => [styles.rowMain, pressed && styles.pressed]}>
        <Tile trail={trail} size={64} />
        <View style={styles.rowBody}>
          <AppText style={styles.rowTitle} numberOfLines={1}>
            {trail.title}
          </AppText>
          <View style={styles.inline}>
            {trail.ratingText || trail.neighborhood ? (
              <AppText style={styles.ink2} numberOfLines={1}>
                {[trail.ratingText, trail.neighborhood].filter(Boolean).join(' · ')}
              </AppText>
            ) : null}
          </View>
          {byline ? (
            <AppText style={styles.muted} numberOfLines={1}>
              {byline}
            </AppText>
          ) : null}
        </View>
      </Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel={`Remove ${trail.title} from saved`} hitSlop={4} onPress={onUnsave} style={styles.bookmark}>
        <Bookmark size={21} strokeWidth={2} color={colors.ink} fill={colors.ink} />
      </Pressable>
    </View>
  )
}

function DoneRow({ trail, onPress }: { trail: MyTrail; onPress: () => void }) {
  const day = trail.completedAt ? new Date(trail.completedAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : null
  const stars = trail.myRating !== null ? Math.round(trail.myRating) : null
  const verdict = trail.myVerdict ? verdictOf(trail.myVerdict) : null
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={trail.title} onPress={onPress} style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
      <Tile trail={trail} size={64} />
      <View style={styles.rowBody}>
        <AppText style={styles.rowTitle}>{trail.title}</AppText>
        {day ? <AppText style={styles.ink2}>{day}</AppText> : null}
        {verdict ? (
          <View style={[styles.inline, styles.verdict]}>
            <CrumbMark size={16} filled={verdict.crumbs} />
            <AppText style={styles.small}>{verdict.label}</AppText>
          </View>
        ) : stars !== null ? (
          <View style={styles.inline} accessibilityLabel={`You rated it ${stars} out of 5`}>
            <AppText style={styles.small}>You rated </AppText>
            {[1, 2, 3, 4, 5].map((i) => (
              <Star key={i} size={12} strokeWidth={0} color={colors.ink} fill={i <= stars ? colors.ink : colors.lineStrong} />
            ))}
          </View>
        ) : null}
      </View>
    </Pressable>
  )
}

function MadeRow({ trail, onPress }: { trail: MyTrail; onPress: () => void }) {
  const vis = trail.visibility ? VISIBILITY[trail.visibility] : null
  const sub = [trail.neighborhood, categoryLabel(trail.category, trail.customCategory)].filter(Boolean).join(' · ')
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`${trail.title}${trail.draft ? ', draft' : ''}`} onPress={onPress} style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
      <Tile trail={trail} size={64} />
      <View style={styles.rowBody}>
        {trail.draft ? (
          <AppText style={styles.draft}>Draft</AppText>
        ) : vis ? (
          <View style={styles.inline}>
            <vis.Icon size={13} strokeWidth={2.2} color={colors.ink2} />
            <AppText style={styles.visText}> {vis.label}</AppText>
          </View>
        ) : null}
        <AppText style={styles.rowTitle}>{trail.title}</AppText>
        {sub ? (
          <AppText style={styles.muted} numberOfLines={1}>
            {sub}
          </AppText>
        ) : null}
      </View>
      {trail.draft ? <AppText style={styles.continueText}>Continue</AppText> : <ChevronRight size={18} strokeWidth={2.2} color={colors.lineStrong} />}
    </Pressable>
  )
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.white },
  bar: { backgroundColor: colors.white, zIndex: 2 },
  titleRow: { height: 50, flexDirection: 'row', alignItems: 'center', paddingLeft: 20, paddingRight: 6 },
  title: { fontFamily: display.semibold, fontSize: 30, lineHeight: 34, letterSpacing: display.tracking(30), color: colors.ink },
  smallTitleText: { fontFamily: display.semibold, fontSize: 19, color: colors.ink },
  headerButton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  searchWrap: { paddingHorizontal: 20, paddingBottom: 8 },
  search: {
    height: 44,
    backgroundColor: colors.paper,
    borderRadius: 999,
    paddingHorizontal: 16,
    fontFamily: fonts.regular,
    fontSize: text.md,
    color: colors.ink,
  },
  heading: { ...system.semibold, fontSize: 15, lineHeight: 20, color: colors.ink2, marginBottom: 2 },
  continue: { paddingHorizontal: 20, paddingTop: 6, paddingBottom: 18 },
  continueRow: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 12 },
  continueLine: { borderTopWidth: 1, borderTopColor: colors.line },
  track: { height: 3, borderRadius: 3, backgroundColor: colors.sand, overflow: 'hidden' },
  fill: { height: 3, borderRadius: 3, backgroundColor: colors.crumb },
  resume: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.paper, alignItems: 'center', justifyContent: 'center' },
  play: { marginLeft: 2 },
  tabs: { flexDirection: 'row', backgroundColor: colors.white, borderBottomWidth: 1, borderBottomColor: colors.line },
  tab: { flex: 1, height: 46, alignItems: 'center', justifyContent: 'center' },
  tabText: { ...system.semibold, fontSize: 15, color: colors.muted },
  tabTextOn: { color: colors.ink },
  underline: { position: 'absolute', left: 0, bottom: -1, width: UNDERLINE, height: 3, borderRadius: 3, backgroundColor: colors.ink },
  pagerContent: { alignItems: 'flex-start' },
  page: { paddingHorizontal: 20, paddingBottom: 140 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 14, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.lineStrong },
  rowMain: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 14 },
  pressed: { opacity: 0.7 },
  rowBody: { flex: 1, minWidth: 0, gap: 4 },
  rowTitle: { fontFamily: display.semibold, fontSize: 19, lineHeight: 23, letterSpacing: display.tracking(19), color: colors.ink },
  inline: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  verdict: { gap: 6, marginTop: 2 },
  muted: { ...system.regular, fontSize: 14, lineHeight: 19, color: colors.muted },
  ink2: { ...system.regular, fontSize: 14, lineHeight: 19, color: colors.ink2 },
  small: { fontFamily: fonts.regular, fontSize: text.xs, color: colors.muted, marginRight: 4 },
  bookmark: { width: 40, height: 40, marginRight: -8, alignItems: 'center', justifyContent: 'center' },
  draft: { fontFamily: fonts.bold, fontSize: text.xs, color: colors.crumbStrong },
  visText: { fontFamily: fonts.semibold, fontSize: text.xs, color: colors.ink2 },
  continueText: { fontFamily: fonts.bold, fontSize: 14, color: colors.ink },
  empty: { paddingVertical: 60, paddingHorizontal: 20, alignItems: 'center', gap: 8 },
  emptyTitle: { fontFamily: display.semibold, fontSize: 20, lineHeight: 25, color: colors.ink, textAlign: 'center' },
  emptyBody: { ...system.regular, fontSize: 15, color: colors.ink2, textAlign: 'center', lineHeight: 21, maxWidth: 260 },
})
