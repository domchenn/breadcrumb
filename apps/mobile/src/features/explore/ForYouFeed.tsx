/**
 * Explore → For you (Mobile-Explore mockup): the greeting as a big question with a
 * line under it, a Resume banner ("Stop 3 of 7 · …") that reopens the trail you're in
 * the middle of, a search box, the website's filters (category, neighborhood, cost,
 * length as iOS action sheets; Open late as a toggle; see ./filters) and the trails as
 * rows, with pull-to-refresh. `header` scrolls with the list.
 */
import { useCallback, useEffect, useState, type ReactElement } from 'react'
import { ActionSheetIOS, FlatList, Pressable, RefreshControl, ScrollView, StyleSheet, TextInput, View } from 'react-native'
import { useFocusEffect, useRouter } from 'expo-router'
import type { FeedTrail, SavedTrail } from '@breadcrumb/contracts'
import { AppText } from '@/components/AppText'
import { Chip } from '@/components/Chip'
import { StateView } from '@/components/StateView'
import { TrailRow } from '@/components/TrailRow'
import { readSavedStop } from '@/features/trail/useActiveTrail'
import { api } from '@/lib/api'
import { tapLight } from '@/lib/haptics'
import { useSession } from '@/lib/session'
import { colors, fonts, radius, text } from '@/theme/tokens'
import {
  activeFilterCount,
  CATEGORY_CHOICES,
  COST_OPTIONS,
  LENGTH_OPTIONS,
  matchesSearch,
  NO_FILTERS,
  toApiFilters,
  type Filters,
} from './filters'
import { exploreGreeting } from './greeting'

type State = { status: 'loading' } | { status: 'ready'; trails: FeedTrail[] } | { status: 'error' }
type Resume = { trail: SavedTrail; stop: number | null }

async function fetchTrails(filters: Filters): Promise<State> {
  if (!api) return { status: 'error' }
  try {
    return { status: 'ready', trails: await api.getTrails(toApiFilters(filters)) }
  } catch {
    return { status: 'error' }
  }
}

/** "Still out, Dom? Some trails go late." → ["Still out, Dom?", "Some trails go late."] */
function splitGreeting(line: string): [string, string | null] {
  const end = line.search(/[.!?](\s|$)/)
  if (end < 0 || end === line.length - 1) return [line, null]
  return [line.slice(0, end + 1), line.slice(end + 2) || null]
}

/** The most recent trail you've started, and the stop you were on (this phone only). */
function useResume(userId: string | null): Resume | null {
  const [resume, setResume] = useState<{ userId: string; value: Resume | null } | null>(null)
  useFocusEffect(
    useCallback(() => {
      if (!api || !userId) return
      let cancelled = false
      api
        .getSavedTrails()
        .then(async (trails) => {
          const trail = trails.find((t) => t.status === 'in_progress')
          const stop = trail ? await readSavedStop(userId, trail.id) : null
          if (!cancelled) setResume({ userId, value: trail ? { trail, stop } : null })
        })
        .catch(() => undefined)
      return () => {
        cancelled = true
      }
    }, [userId]),
  )
  return userId && resume?.userId === userId ? resume.value : null
}

/** An iOS action sheet: "Any …" first, then the options, then Cancel. */
function pick<T>(title: string, anyLabel: string, options: { value: T; label: string }[], onPick: (value: T | null) => void) {
  const labels = [anyLabel, ...options.map((o) => o.label), 'Cancel']
  ActionSheetIOS.showActionSheetWithOptions({ title, options: labels, cancelButtonIndex: labels.length - 1 }, (i) => {
    if (i === labels.length - 1) return
    onPick(i === 0 ? null : options[i - 1].value)
  })
}

/** Neighborhoods with a published trail, for the filter (loaded once). */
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

export function ForYouFeed({ header }: { header: ReactElement }) {
  const router = useRouter()
  const { session, profile } = useSession()
  const [filters, setFilters] = useState<Filters>(NO_FILTERS)
  const [query, setQuery] = useState('')
  const neighborhoods = useNeighborhoods()
  const [state, setState] = useState<State>({ status: 'loading' })
  const [refreshing, setRefreshing] = useState(false)
  const resume = useResume(session?.user.id ?? null)
  const name = profile?.displayName?.split(' ')[0] || profile?.username || null
  const [question, line] = splitGreeting(exploreGreeting(new Date(), name))

  useEffect(() => {
    let cancelled = false
    fetchTrails(filters).then((next) => !cancelled && setState(next))
    return () => {
      cancelled = true
    }
  }, [filters])

  async function refresh() {
    setRefreshing(true)
    setState(await fetchTrails(filters))
    setRefreshing(false)
  }

  const change = (patch: Partial<Filters>) => {
    tapLight()
    setState({ status: 'loading' })
    setFilters((f) => ({ ...f, ...patch }))
  }
  const filtered = activeFilterCount(filters) > 0
  const searching = query.trim() !== ''
  const trails = state.status === 'ready' ? state.trails.filter((t) => matchesSearch(t, query)) : []
  const categoryText = CATEGORY_CHOICES.find((c) => c.value === filters.category)?.label
  const lengthText = LENGTH_OPTIONS.find((o) => o.value === filters.maxMinutes)?.label

  const stopText =
    resume && resume.stop !== null && resume.trail.stopCount > 0
      ? `Stop ${Math.min(resume.stop + 1, resume.trail.stopCount)} of ${resume.trail.stopCount}`
      : 'In progress'

  const top = (
    <View>
      {header}
      <View style={styles.intro}>
        <AppText style={styles.question}>{question}</AppText>
        {line ? <AppText style={styles.line}>{line}</AppText> : null}
      </View>
      {resume ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Resume ${resume.trail.title}, ${stopText}`}
          onPress={() => router.push(`/trail/${resume.trail.id}/go`)}
          style={({ pressed }) => [styles.resume, pressed && styles.resumePressed]}
        >
          <AppText style={styles.resumeText} numberOfLines={1}>
            <AppText style={styles.resumeStrong}>{stopText}</AppText> · {resume.trail.title}
          </AppText>
          <AppText style={styles.resumeStrong}>Resume →</AppText>
        </Pressable>
      ) : null}
      <TextInput
        value={query}
        onChangeText={setQuery}
        placeholder="Search trails, places, neighborhoods"
        placeholderTextColor={colors.muted}
        accessibilityLabel="Search trails"
        returnKeyType="search"
        clearButtonMode="while-editing"
        autoCorrect={false}
        style={styles.search}
      />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips} style={styles.chipRow}>
        <Chip
          label={categoryText ?? 'Category'}
          on={filters.category !== null}
          onPress={() => pick('Category', 'Any category', CATEGORY_CHOICES, (category) => change({ category }))}
        />
        <Chip
          label={filters.neighborhood ?? 'Neighborhood'}
          on={filters.neighborhood !== null}
          onPress={() =>
            pick('Neighborhood', 'Anywhere', neighborhoods.map((n) => ({ value: n, label: n })), (neighborhood) => change({ neighborhood }))
          }
        />
        <Chip
          label={filters.cost === null ? 'Cost' : COST_OPTIONS[filters.cost].label}
          on={filters.cost !== null}
          onPress={() => pick('Cost', 'Any cost', COST_OPTIONS.map((o, i) => ({ value: i, label: o.label })), (cost) => change({ cost }))}
        />
        <Chip
          label={lengthText ?? 'Length'}
          on={filters.maxMinutes !== null}
          onPress={() => pick('Length', 'Any length', LENGTH_OPTIONS, (maxMinutes) => change({ maxMinutes }))}
        />
        <Chip label="Open late" on={filters.late} onPress={() => change({ late: !filters.late })} />
        {filtered ? <Chip label="Clear" on={false} onPress={() => change(NO_FILTERS)} /> : null}
      </ScrollView>
      <AppText style={styles.section}>{filtered || searching ? 'Matching trails' : 'Trails'}</AppText>
    </View>
  )

  return (
    <FlatList
      contentInsetAdjustmentBehavior="automatic"
      data={trails}
      keyboardDismissMode="on-drag"
      keyboardShouldPersistTaps="handled"
      keyExtractor={(trail) => trail.id}
      renderItem={({ item }) => (
        <TrailRow
          trail={item}
          eyebrow={item.places.some((p) => p.openLate) ? 'Open late' : undefined}
          onPress={() => router.push(`/trail/${item.id}`)}
        />
      )}
      ListHeaderComponent={top}
      contentContainerStyle={styles.list}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void refresh()} tintColor={colors.crumbStrong} />}
      ListEmptyComponent={
        state.status === 'loading' ? (
          <View style={styles.loading}>
            <StateView kind="loading" />
          </View>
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
            body={searching ? 'Try another search, or turn a filter off.' : 'Try turning a filter off.'}
          />
        ) : (
          <StateView kind="message" title="No trails yet" body="New trails will show up here." />
        )
      }
    />
  )
}

const styles = StyleSheet.create({
  list: { paddingHorizontal: 16, paddingBottom: 32 },
  intro: { marginTop: 22, gap: 4 },
  question: { fontFamily: fonts.extrabold, fontSize: text.xxl, lineHeight: 33, color: colors.ink, letterSpacing: -0.6 },
  line: { fontFamily: fonts.regular, fontSize: text.md, color: colors.muted, lineHeight: 22 },
  resume: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginTop: 18,
    backgroundColor: colors.crumbTint,
    borderRadius: radius.md,
    paddingHorizontal: 14,
    paddingVertical: 14,
  },
  resumePressed: { opacity: 0.75 },
  resumeText: { flex: 1, color: colors.ink, fontSize: text.base },
  resumeStrong: { fontFamily: fonts.bold, color: colors.crumbStrong, fontSize: text.base },
  search: {
    marginTop: 18,
    backgroundColor: colors.white,
    borderWidth: 1.5,
    borderColor: colors.lineStrong,
    borderRadius: radius.small,
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontFamily: fonts.regular,
    fontSize: text.md,
    color: colors.ink,
  },
  chipRow: { marginTop: 12, marginHorizontal: -16 },
  chips: { flexDirection: 'row', gap: 8, paddingHorizontal: 16 },
  section: { fontFamily: fonts.bold, fontSize: text.xl, color: colors.ink, marginTop: 28, marginBottom: 2, letterSpacing: -0.2 },
  loading: { paddingTop: 40 },
})
