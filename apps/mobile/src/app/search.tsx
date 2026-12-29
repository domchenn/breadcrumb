/**
 * Search (the App board "Search"), opened from Home's search icon. A back button and one
 * underlined box: "A place, a person, or a plan". Before you type: "Describe what you're
 * planning" (four plans; tapping one fills the box and lists the days that fit it, each
 * with why) and "People posting in Boston" (people you don't follow, most days first,
 * with where they mostly go and Follow). Typing finds days by a stop, the person, the
 * neighborhood or the name. Each result: who, the day, Follow (if you don't), a bookmark,
 * then "A, B, then C" (a stop on a trail you saved in orange). Only real data: the plans
 * are filters on what trails record (DECISIONS 2026-12-24).
 */
import { useEffect, useState, type ReactNode } from 'react'
import { Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native'
import { useRouter } from 'expo-router'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Bookmark, ChevronLeft, X } from 'lucide-react-native'
import type { FeedTrail, TrailCreator } from '@breadcrumb/contracts'
import { AppText } from '@/components/AppText'
import { CrumbMark } from '@/components/Logo'
import { StateView } from '@/components/StateView'
import { matchesSearch, NO_FILTERS } from '@/features/explore/filters'
import { firstName, type PostOverlap } from '@/features/explore/HomePost'
import { savedOverlap } from '@/features/explore/savedStops'
import { fetchTrails, useSaving, type TrailsState } from '@/features/explore/trailData'
import { useFollowing } from '@/features/people/useFollowing'
import { useSession } from '@/lib/session'
import { categoryLabel, dayLabel, formatCost, formatMinutes } from '@/lib/trailFormat'
import { wouldAgainCrumbs, wouldAgainLabel } from '@/lib/verdict'
import { colors, display, fonts } from '@/theme/tokens'

/** A plan: which days fit it, and why each one does (from what the trail records). */
type Plan = { text: string; fits: (t: FeedTrail) => boolean; why: (t: FeedTrail) => string }

const time = (t: FeedTrail) => (t.estimatedMinutes !== null ? `about ${formatMinutes(t.estimatedMinutes)}` : null)
const join = (...parts: (string | null)[]) => {
  const text = parts.filter(Boolean).join(', ')
  return text.charAt(0).toUpperCase() + text.slice(1) + '.'
}

const PLANS: Plan[] = [
  {
    text: 'Rainy day, mostly indoors',
    fits: (t) => t.category === 'arts_culture' || t.category === 'food_drink' || t.category === 'shopping',
    why: (t) => join(categoryLabel(t.category, t.customCategory), time(t)),
  },
  {
    text: 'Only have a couple of hours',
    fits: (t) => t.estimatedMinutes !== null && t.estimatedMinutes <= 120,
    why: (t) => join(time(t), `${t.places.length} stops`),
  },
  {
    text: 'Just need to get outside',
    fits: (t) => t.category === 'outdoors',
    why: (t) => join('outdoors', time(t)),
  },
  {
    text: 'Something cheap',
    fits: (t) => t.estimatedCost !== null && t.estimatedCost <= 15,
    why: (t) => join(t.estimatedCost === 0 ? 'free' : `about ${formatCost(t.estimatedCost!)} a person`, time(t)),
  },
]

const nameOf = (p: TrailCreator) => [p.display_name, p.username].filter(Boolean).join(' ').toLowerCase()

export default function SearchScreen() {
  const insets = useSafeAreaInsets()
  const router = useRouter()
  const me = useSession().session?.user.id ?? null
  const saving = useSaving(me)
  const follows = useFollowing()
  const [q, setQ] = useState('')
  const [state, setState] = useState<TrailsState>({ status: 'loading' })
  /** People followed from this page, so their link stays as "Following" instead of vanishing. */
  const [tapped, setTapped] = useState<Set<string>>(new Set())

  useEffect(() => {
    let cancelled = false
    void fetchTrails(NO_FILTERS, me !== null).then((s) => !cancelled && setState(s))
    return () => {
      cancelled = true
    }
  }, [me])

  const trails = state.status === 'ready' ? state.trails.filter((t) => t.creator) : []
  const overlapOf = savedOverlap(trails, saving.statusOf)
  const query = q.trim().toLowerCase()
  const plan = PLANS.find((p) => p.text.toLowerCase() === query) ?? null
  const isStranger = (p: TrailCreator) => p.id !== me && (!follows.following.has(p.id) || tapped.has(p.id))

  const follow = (p: TrailCreator) => {
    if (!follows.signedIn) router.push('/sign-in')
    else {
      setTapped((prev) => new Set(prev).add(p.id))
      void follows.setFollowing(p.id, !follows.following.has(p.id))
    }
  }
  const followLink = (p: TrailCreator, style: object) => {
    const on = follows.following.has(p.id)
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ selected: on, busy: follows.pending.has(p.id) }}
        accessibilityLabel={on ? `Following ${firstName(p)}` : `Follow ${firstName(p)}`}
        disabled={follows.pending.has(p.id)}
        onPress={() => follow(p)}
        hitSlop={{ top: 13, bottom: 13 }}
      >
        <AppText style={[style, on && styles.following]}>{on ? 'Following' : 'Follow'}</AppText>
      </Pressable>
    )
  }

  let body: ReactNode
  if (state.status === 'loading') {
    body = <StateView kind="loading" />
  } else if (state.status !== 'ready') {
    body = <AppText style={styles.none}>Couldn’t load days. Check your connection and try again.</AppText>
  } else if (!query) {
    // People you don't follow who post, most days first, with where they mostly go.
    const byPerson = new Map<string, { person: TrailCreator; days: FeedTrail[] }>()
    for (const t of trails) {
      if (!isStranger(t.creator!)) continue
      const entry = byPerson.get(t.creator!.id) ?? { person: t.creator!, days: [] }
      entry.days.push(t)
      byPerson.set(t.creator!.id, entry)
    }
    const posting = [...byPerson.values()].sort((a, b) => b.days.length - a.days.length).slice(0, 5)
    body = (
      <>
        <View style={styles.section}>
          <AppText style={styles.label} accessibilityRole="header">
            Describe what you’re planning
          </AppText>
          {PLANS.map((p) => (
            <Pressable key={p.text} accessibilityRole="button" onPress={() => setQ(p.text)} style={({ pressed }) => [styles.plan, pressed && styles.pressed]}>
              <AppText style={styles.planText}>{p.text}</AppText>
            </Pressable>
          ))}
        </View>
        {posting.length > 0 ? (
          <View style={[styles.section, styles.sectionGap]}>
            <AppText style={[styles.label, styles.labelGap]} accessibilityRole="header">
              People posting in Boston
            </AppText>
            {posting.map(({ person, days }) => {
              const places = days.map((d) => d.neighborhood).filter((n): n is string => !!n)
              const top = places.sort((a, b) => places.filter((x) => x === b).length - places.filter((x) => x === a).length)[0]
              return (
                <View key={person.id} style={styles.person}>
                  <Pressable accessibilityRole="link" onPress={() => router.push(`/person/${person.id}`)} style={styles.flex}>
                    <AppText style={styles.personName}>{firstName(person)}</AppText>
                    <AppText style={styles.personAbout}>
                      {top ? `Mostly ${top}` : `${days.length} ${days.length === 1 ? 'day' : 'days'} posted`}
                    </AppText>
                  </Pressable>
                  {followLink(person, styles.followBig)}
                </View>
              )
            })}
          </View>
        ) : null}
      </>
    )
  } else {
    const found = plan
      ? trails.filter(plan.fits)
      : trails.filter((t) => matchesSearch(t, query) || nameOf(t.creator!).includes(query))
    body =
      found.length === 0 ? (
        <AppText style={styles.none}>Nothing matches that yet. Try a place name, like the Public Garden.</AppText>
      ) : (
        found.map((t) => (
          <Result
            key={t.id}
            trail={t}
            overlap={plan ? null : overlapOf(t)}
            why={plan ? plan.why(t) : null}
            follow={isStranger(t.creator!) ? followLink(t.creator!, styles.followSmall) : null}
            saved={saving.statusOf(t.id)}
            onToggleSave={() => void saving.toggle(t.id)}
          />
        ))
      )
  }

  return (
    <View style={styles.screen}>
      <View style={[styles.top, { paddingTop: insets.top + 4 }]}>
        <Pressable accessibilityRole="button" accessibilityLabel="Back to Home" onPress={() => router.back()} style={styles.icon}>
          <ChevronLeft size={24} strokeWidth={1.9} color={colors.ink} />
        </Pressable>
        <TextInput
          value={q}
          onChangeText={setQ}
          placeholder="A place, a person, or a plan"
          placeholderTextColor={colors.muted}
          accessibilityLabel="Search"
          returnKeyType="search"
          autoCorrect={false}
          autoFocus
          style={styles.input}
        />
        {q ? (
          <Pressable accessibilityRole="button" accessibilityLabel="Clear" onPress={() => setQ('')} style={[styles.icon, styles.clear]}>
            <X size={20} strokeWidth={1.9} color={colors.ink} />
          </Pressable>
        ) : null}
      </View>
      <ScrollView keyboardDismissMode="on-drag" keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: 40 + insets.bottom }}>
        {body}
      </ScrollView>
    </View>
  )
}

function Result({
  trail,
  overlap,
  why,
  follow,
  saved,
  onToggleSave,
}: {
  trail: FeedTrail
  overlap: PostOverlap | null
  why: string | null
  follow: ReactNode
  saved: ReturnType<ReturnType<typeof useSaving>['statusOf']>
  onToggleSave: () => void
}) {
  const router = useRouter()
  const again = wouldAgainLabel(trail.rating)
  const names = trail.places.map((p) => p.name)
  const open = () =>
    router.push(overlap ? { pathname: '/trail/[id]', params: { id: trail.id, hit: overlap.stop, list: overlap.savedTitle } } : `/trail/${trail.id}`)
  return (
    <View style={styles.result}>
      <View style={styles.resultTop}>
        <AppText style={styles.who}>{firstName(trail.creator!)}</AppText>
        <AppText style={styles.when}>{dayLabel(trail.createdAt)}</AppText>
        {follow}
        <View style={styles.flex} />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={saved === 'in_progress' ? 'Started, open it' : saved ? 'Saved' : 'Save itinerary'}
          accessibilityState={{ selected: saved !== null }}
          onPress={onToggleSave}
          style={styles.save}
        >
          <Bookmark size={22} strokeWidth={1.9} color={colors.ink} fill={saved ? colors.ink : 'transparent'} />
        </Pressable>
      </View>
      <Pressable accessibilityRole="link" onPress={open} style={({ pressed }) => pressed && styles.pressed}>
        <AppText style={styles.places}>
          {names.length === 0
            ? trail.title
            : names.map((name, i) => (
                <AppText key={`${i}-${name}`} style={[styles.places, overlap?.stop === name && styles.hit]}>
                  {i === 0 ? '' : i === names.length - 1 ? ', then ' : ', '}
                  {name}
                </AppText>
              ))}
        </AppText>
      </Pressable>
      {overlap ? (
        <AppText style={styles.why}>
          Includes {overlap.stop}, on your saved trail <AppText style={styles.strong}>{overlap.savedTitle}</AppText>
        </AppText>
      ) : null}
      {why ? <AppText style={styles.why}>{why}</AppText> : null}
      {again ? (
        <View style={styles.again}>
          <CrumbMark size={16} filled={wouldAgainCrumbs(trail.rating)} />
          <AppText style={styles.againText}>{again}</AppText>
        </View>
      ) : null}
    </View>
  )
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.white },
  flex: { flex: 1, minWidth: 0 },
  pressed: { opacity: 0.7 },
  top: { flexDirection: 'row', alignItems: 'center', paddingLeft: 8, paddingRight: 20, paddingBottom: 12 },
  icon: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  clear: { marginRight: -12 },
  input: {
    flex: 1,
    minWidth: 0,
    height: 44,
    borderBottomWidth: 2,
    borderBottomColor: colors.ink,
    fontFamily: fonts.medium,
    fontSize: 18,
    color: colors.ink,
  },
  section: { paddingTop: 20, paddingHorizontal: 20 },
  sectionGap: { paddingTop: 30 },
  label: { fontFamily: fonts.semibold, fontSize: 15, lineHeight: 20, color: colors.ink2 },
  labelGap: { marginBottom: 6 },
  plan: { paddingVertical: 11 },
  planText: { fontFamily: display.semibold, fontSize: 23, lineHeight: 28.5, letterSpacing: display.tracking(23), color: colors.ink },
  person: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 11, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.line },
  personName: { fontFamily: fonts.semibold, fontSize: 16, lineHeight: 21, color: colors.ink },
  personAbout: { fontFamily: fonts.regular, fontSize: 14, lineHeight: 19, color: colors.ink2 },
  followBig: { fontFamily: fonts.semibold, fontSize: 15, color: colors.ink, textDecorationLine: 'underline' },
  followSmall: { fontFamily: fonts.semibold, fontSize: 14, color: colors.ink, textDecorationLine: 'underline', paddingHorizontal: 2 },
  following: { color: colors.muted },
  none: { fontFamily: fonts.regular, fontSize: 15, lineHeight: 21, color: colors.ink2, padding: 20, paddingTop: 24 },
  result: { paddingTop: 18, paddingHorizontal: 20, paddingBottom: 20, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.line },
  resultTop: { flexDirection: 'row', alignItems: 'center', gap: 8, height: 18 },
  who: { fontFamily: fonts.semibold, fontSize: 14, color: colors.ink },
  when: { fontFamily: fonts.regular, fontSize: 14, color: colors.muted },
  save: { width: 44, height: 44, marginRight: -11, alignItems: 'center', justifyContent: 'center' },
  places: { fontFamily: display.semibold, fontSize: 23, lineHeight: 28.5, letterSpacing: display.tracking(23), color: colors.ink, marginTop: 8 },
  hit: { color: colors.crumbStrong },
  why: { fontFamily: fonts.regular, fontSize: 14, lineHeight: 19, color: colors.ink2, marginTop: 9 },
  again: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 8 },
  againText: { fontFamily: fonts.regular, fontSize: 14, lineHeight: 19, color: colors.ink2 },
  strong: { fontFamily: fonts.semibold, color: colors.ink },
})
