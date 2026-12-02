/**
 * My Trails (redesign, My Trails · Prototype Functional; replaces Saved): the title, a
 * "Search your trails" box and In progress · Saved · Finished · Created chips with counts.
 * Rows show the photo, category · neighborhood, title, cost · time · ★ and, on the right,
 * a progress ring with the stop you're on (In progress; opens the active trail), a
 * bookmark (Saved; tap to unsave), a ✓ (Finished) or Public / Friends / Close friends /
 * Draft (Created; drafts open the editor). Created starts with "Make a new trail".
 * Searching looks across all your trails and marks what matched. One off-white
 * background, like Explore. The route stays /saved so links keep working.
 */
import { useCallback, useState } from 'react'
import { FlatList, Image, Pressable, RefreshControl, ScrollView, StyleSheet, TextInput, View } from 'react-native'
import { useFocusEffect, useRouter } from 'expo-router'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import Svg, { Circle } from 'react-native-svg'
import { Bookmark, Check, Play, Plus, Search, X } from 'lucide-react-native'
import { AppText } from '@/components/AppText'
import { StateView } from '@/components/StateView'
import { TrailThumb } from '@/components/TrailThumb'
import { useCardPhotos } from '@/features/explore/FeedCard'
import { KINDS, loadMyTrails, searchMatch, splitMatch, type Kind, type MyTrail } from '@/features/mytrails/myTrails'
import { api } from '@/lib/api'
import { tapLight } from '@/lib/haptics'
import { useSession } from '@/lib/session'
import { categoryLabel, formatCost, formatMinutes } from '@/lib/trailFormat'
import { colors, fonts, radius, text } from '@/theme/tokens'

type State = { status: 'loading' } | { status: 'ready'; trails: MyTrail[] } | { status: 'error' }

const EMPTY: Record<Kind, [string, string]> = {
  progress: ['Nothing in progress', 'Start a trail and it shows up here so you can pick up where you left off.'],
  saved: ['Nothing saved yet', 'Tap the bookmark on any trail to keep it here for later.'],
  done: ['No finished trails yet', 'Finish every stop on a trail and it lands here.'],
  made: ['', ''],
}

const VISIBILITY_LABELS = { public: 'Public', friends: 'Friends', close_friends: 'Close friends' } as const

export default function MyTrailsScreen() {
  const router = useRouter()
  const insets = useSafeAreaInsets()
  const { session, loading } = useSession()
  const userId = session?.user.id ?? null
  const [state, setState] = useState<{ userId: string; value: State } | null>(null)
  const [kind, setKind] = useState<Kind>('progress')
  const [query, setQuery] = useState('')
  const [refreshing, setRefreshing] = useState(false)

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
        title="My Trails"
        body="Log in to keep the trails you save, start, finish and make."
        action={{ label: 'Log in', onPress: () => router.push('/sign-in') }}
      />
    )
  }

  const current: State = state?.userId === userId ? state.value : { status: 'loading' }
  const all = current.status === 'ready' ? current.trails : []
  const q = query.trim().toLowerCase()

  // Searching looks across every list, showing each trail once (in progress first).
  const order: Kind[] = ['progress', 'saved', 'done', 'made']
  const shown: { trail: MyTrail; stop: string | null }[] = []
  if (q) {
    for (const k of order) {
      for (const t of all.filter((x) => x.kind === k)) {
        if (shown.some((s) => s.trail.id === t.id)) continue
        const m = searchMatch(t, q)
        if (m.ok) shown.push({ trail: t, stop: m.stop })
      }
    }
  } else {
    for (const t of all.filter((x) => x.kind === kind)) shown.push({ trail: t, stop: null })
  }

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
    if (t.kind === 'progress') router.push(`/trail/${t.id}/go`)
    else if (t.kind === 'made' && t.draft) router.push(`/make?id=${t.id}`)
    else router.push(`/trail/${t.id}`)
  }

  const header = (
    <View style={[styles.header, { paddingTop: insets.top + 12 }]}>
      <AppText style={styles.title} accessibilityRole="header">
        My Trails
      </AppText>
      <View style={[styles.search, q !== '' && styles.searchOn]}>
        <Search size={18} strokeWidth={2} color={colors.ink2} />
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder="Search your trails"
          placeholderTextColor={colors.muted}
          accessibilityLabel="Search your trails"
          returnKeyType="search"
          autoCorrect={false}
          style={styles.searchInput}
        />
        {query ? (
          <Pressable accessibilityRole="button" accessibilityLabel="Clear search" onPress={() => setQuery('')} style={styles.clear}>
            <X size={15} strokeWidth={2.2} color={colors.ink} />
          </Pressable>
        ) : null}
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips} style={styles.chipRow}>
        {KINDS.map((k) => {
          const on = k.value === kind && !q
          const count = all.filter((t) => t.kind === k.value).length
          return (
            <Pressable
              key={k.value}
              accessibilityRole="tab"
              accessibilityState={{ selected: on }}
              accessibilityLabel={`${k.label}, ${count}`}
              onPress={() => {
                tapLight()
                setKind(k.value)
                setQuery('')
              }}
              style={[styles.chip, on && styles.chipOn]}
            >
              <AppText style={[styles.chipText, on && styles.chipTextOn]}>{k.label}</AppText>
              {current.status === 'ready' ? <AppText style={[styles.chipCount, on && styles.chipTextOn]}>{count}</AppText> : null}
            </Pressable>
          )
        })}
      </ScrollView>
    </View>
  )

  return (
    <View style={styles.screen}>
      {header}
      <FlatList
        contentInsetAdjustmentBehavior="automatic"
        data={current.status === 'ready' ? shown : []}
        keyExtractor={(item) => `${item.trail.kind}-${item.trail.id}`}
        contentContainerStyle={styles.list}
        keyboardDismissMode="on-drag"
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={async () => {
              setRefreshing(true)
              await load()
              setRefreshing(false)
            }}
            tintColor={colors.crumbStrong}
          />
        }
        ListHeaderComponent={
          <>
            {q && shown.length > 0 ? (
              <AppText style={styles.resultLabel}>
                {shown.length} {shown.length === 1 ? 'result' : 'results'} across your trails
              </AppText>
            ) : null}
            {kind === 'made' && !q && current.status === 'ready' ? (
              <Pressable accessibilityRole="button" onPress={() => router.push('/make')} style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
                <View style={styles.newTile}>
                  <Plus size={24} strokeWidth={2} color={colors.crumbStrong} />
                </View>
                <View style={styles.rowBody}>
                  <AppText style={styles.rowTitle}>Make a new trail</AppText>
                  <AppText style={styles.newHint}>Drafts stay private until you publish</AppText>
                </View>
              </Pressable>
            ) : null}
          </>
        }
        renderItem={({ item }) => (
          <TrailLine trail={item.trail} stopMatch={item.stop} q={q} onPress={() => open(item.trail)} onUnsave={() => void unsave(item.trail)} />
        )}
        ListEmptyComponent={
          current.status === 'loading' ? (
            <View style={styles.loading}>
              <StateView kind="loading" />
            </View>
          ) : current.status === 'error' ? (
            <StateView
              kind="message"
              title="Couldn’t load your trails"
              body="Check your connection and try again."
              action={{ label: 'Try again', onPress: () => void load() }}
            />
          ) : q ? (
            <View style={styles.empty}>
              <AppText style={styles.emptyTitle}>No trails match “{query.trim()}”</AppText>
              <AppText style={styles.emptyBody}>Try a neighborhood, a category or a stop name.</AppText>
            </View>
          ) : EMPTY[kind][0] ? (
            <View style={styles.empty}>
              <AppText style={styles.emptyTitle}>{EMPTY[kind][0]}</AppText>
              <AppText style={styles.emptyBody}>{EMPTY[kind][1]}</AppText>
            </View>
          ) : undefined
        }
      />
    </View>
  )
}

/** Text with the part matching the search marked. */
function Marked({ value, q, style }: { value: string; q: string; style?: object }) {
  const [a, b, c] = splitMatch(value, q)
  return (
    <AppText style={style}>
      {a}
      {b ? <AppText style={[style, styles.mark]}>{b}</AppText> : null}
      {c}
    </AppText>
  )
}

function TrailLine({
  trail,
  stopMatch,
  q,
  onPress,
  onUnsave,
}: {
  trail: MyTrail
  stopMatch: string | null
  q: string
  onPress: () => void
  onUnsave: () => void
}) {
  const photo = useCardPhotos(trail.id)?.[0]?.url
  const category = categoryLabel(trail.category, trail.customCategory)
  const facts = [trail.cost !== null ? formatCost(trail.cost) : null, trail.minutes !== null ? formatMinutes(trail.minutes) : null].filter(Boolean)
  const rating = trail.rating !== null ? trail.rating.toFixed(1) : null

  return (
    <View style={styles.row}>
      <Pressable accessibilityRole="button" accessibilityLabel={trail.title} onPress={onPress} style={({ pressed }) => [styles.rowMain, pressed && styles.pressed]}>
        {photo ? (
          <Image source={{ uri: photo }} accessibilityIgnoresInvertColors style={styles.photo} />
        ) : (
          <TrailThumb id={trail.id} category={trail.category} size={72} />
        )}
        <View style={styles.rowBody}>
          {category || trail.neighborhood ? (
            <AppText style={styles.meta} numberOfLines={1}>
              {category ? <Marked value={category} q={q} style={styles.metaStrong} /> : null}
              {category && trail.neighborhood ? ' · ' : ''}
              {trail.neighborhood ? <Marked value={trail.neighborhood} q={q} style={styles.meta} /> : null}
            </AppText>
          ) : null}
          <Marked value={trail.title} q={q} style={styles.rowTitle} />
          {facts.length > 0 || rating ? (
            <AppText style={styles.facts}>
              {facts.join(' · ')}
              {rating ? `${facts.length > 0 ? ' · ' : ''}★ ${rating}` : ''}
            </AppText>
          ) : null}
          {stopMatch ? (
            <AppText style={styles.stopLine}>
              Stop: <Marked value={stopMatch} q={q} style={styles.stopLine} />
            </AppText>
          ) : null}
        </View>
      </Pressable>
      <RightSide trail={trail} onUnsave={onUnsave} />
    </View>
  )
}

function RightSide({ trail, onUnsave }: { trail: MyTrail; onUnsave: () => void }) {
  if (trail.kind === 'progress') {
    const known = trail.stop !== null && trail.stopCount > 0
    const n = known ? Math.min(trail.stop! + 1, trail.stopCount) : 0
    const circumference = 2 * Math.PI * 10
    return (
      <View style={styles.ring} accessibilityLabel={known ? `Stop ${n} of ${trail.stopCount}` : 'In progress'}>
        <Svg width={40} height={40} viewBox="0 0 24 24" style={StyleSheet.absoluteFill}>
          <Circle cx={12} cy={12} r={10} stroke={colors.line} strokeWidth={2.2} fill="none" />
          {known ? (
            <Circle
              cx={12}
              cy={12}
              r={10}
              stroke={colors.green}
              strokeWidth={2.2}
              fill="none"
              strokeLinecap="round"
              strokeDasharray={`${(circumference * n) / trail.stopCount} ${circumference}`}
              transform="rotate(-90 12 12)"
            />
          ) : null}
        </Svg>
        {known ? (
          <AppText style={styles.ringText}>
            {n}/{trail.stopCount}
          </AppText>
        ) : (
          <Play size={13} strokeWidth={2.4} color={colors.green} fill={colors.green} />
        )}
      </View>
    )
  }
  if (trail.kind === 'saved') {
    return (
      <Pressable accessibilityRole="button" accessibilityLabel="Remove from saved" hitSlop={4} onPress={onUnsave} style={styles.save}>
        <Bookmark size={20} strokeWidth={2} color={colors.ink} fill={colors.ink} />
      </Pressable>
    )
  }
  if (trail.kind === 'done') {
    return (
      <View style={styles.done} accessibilityLabel="Finished">
        <Check size={14} strokeWidth={2.6} color={colors.ink2} />
      </View>
    )
  }
  const label = trail.draft ? 'Draft' : trail.visibility ? VISIBILITY_LABELS[trail.visibility] : 'Published'
  const tone = trail.draft ? styles.badgeDraft : trail.visibility === 'public' || !trail.visibility ? styles.badgePublic : styles.badgePrivate
  return (
    <View style={[styles.badge, tone]}>
      <AppText style={[styles.badgeText, trail.draft || (trail.visibility && trail.visibility !== 'public') ? styles.badgeTextMuted : styles.badgeTextPublic]}>
        {label}
      </AppText>
    </View>
  )
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.paper },
  header: { paddingHorizontal: 16, paddingBottom: 12, gap: 12, backgroundColor: colors.paper },
  title: { fontFamily: fonts.extrabold, fontSize: text.xxl, color: colors.ink, letterSpacing: -1 },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    height: 46,
    paddingLeft: 14,
    paddingRight: 8,
    borderRadius: 999,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.lineStrong,
  },
  searchOn: { borderWidth: 1.5, borderColor: colors.ink },
  searchInput: { flex: 1, fontFamily: fonts.regular, fontSize: text.md, color: colors.ink },
  clear: { width: 30, height: 30, borderRadius: 15, backgroundColor: colors.sand, alignItems: 'center', justifyContent: 'center' },
  chipRow: { marginHorizontal: -16 },
  chips: { gap: 8, paddingHorizontal: 16 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 36,
    paddingHorizontal: 14,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.lineStrong,
    backgroundColor: colors.white,
  },
  chipOn: { backgroundColor: colors.ink, borderColor: colors.ink },
  chipText: { fontFamily: fonts.semibold, fontSize: 14, color: colors.ink },
  chipCount: { fontFamily: fonts.medium, fontSize: 14, color: colors.ink2 },
  chipTextOn: { color: colors.white },
  list: { paddingHorizontal: 18, paddingBottom: 40 },
  resultLabel: { fontFamily: fonts.semibold, fontSize: text.sm, color: colors.muted, paddingTop: 14, paddingBottom: 4 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 18, borderBottomWidth: 1, borderBottomColor: colors.line },
  rowMain: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 14 },
  pressed: { opacity: 0.7 },
  photo: { width: 72, height: 72, borderRadius: radius.small },
  newTile: {
    width: 72,
    height: 72,
    borderRadius: radius.small,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: colors.lineStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  newHint: { fontFamily: fonts.regular, fontSize: text.sm, color: colors.ink2 },
  rowBody: { flex: 1, gap: 6 },
  meta: { fontFamily: fonts.regular, fontSize: text.xs, color: colors.muted },
  metaStrong: { fontFamily: fonts.semibold, fontSize: text.xs, color: colors.muted },
  rowTitle: { fontFamily: fonts.bold, fontSize: text.md, color: colors.ink, letterSpacing: -0.2, lineHeight: 21 },
  facts: { fontFamily: fonts.semibold, fontSize: text.sm, color: colors.ink },
  stopLine: { fontFamily: fonts.regular, fontSize: text.xs, color: colors.ink2 },
  mark: { backgroundColor: colors.crumbTint, color: colors.ink },
  ring: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  ringText: { fontFamily: fonts.bold, fontSize: text.xxs, color: colors.green },
  save: { width: 36, height: 36, marginRight: -6, alignItems: 'center', justifyContent: 'center' },
  done: { width: 26, height: 26, borderRadius: 13, backgroundColor: colors.sand, alignItems: 'center', justifyContent: 'center' },
  badge: { height: 24, paddingHorizontal: 9, borderRadius: 999, borderWidth: 1, justifyContent: 'center' },
  badgePublic: { backgroundColor: colors.crumbTint, borderColor: colors.crumbTint },
  badgePrivate: { backgroundColor: colors.sand, borderColor: colors.sand },
  badgeDraft: { backgroundColor: colors.white, borderColor: colors.lineStrong, borderStyle: 'dashed' },
  badgeText: { fontFamily: fonts.semibold, fontSize: text.xs },
  badgeTextPublic: { color: colors.crumbDeep },
  badgeTextMuted: { color: colors.ink2 },
  loading: { paddingTop: 40 },
  empty: { paddingVertical: 60, paddingHorizontal: 20, alignItems: 'center', gap: 8 },
  emptyTitle: { fontFamily: fonts.bold, fontSize: text.lg, color: colors.ink, textAlign: 'center' },
  emptyBody: { fontFamily: fonts.regular, fontSize: 14, color: colors.ink2, textAlign: 'center', lineHeight: 21, maxWidth: 260 },
})
