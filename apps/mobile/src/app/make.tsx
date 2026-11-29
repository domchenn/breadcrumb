/**
 * Make a trail (the + in the tab bar), or edit one of yours (/make?id=…): name,
 * description, category, who can see it, and 2–8 stops (search Apple's places or add
 * your own by name; how you get there, one optional crumb, reorder, remove). Save
 * draft or Publish (POST / PUT /v1/trails, save_trail()'s rules); editing also offers
 * Unpublish and Delete. Same data and rules as the website (features/make/draft.ts).
 * Plain on purpose until the new designs arrive. Signed out, it asks you to log in.
 */
import { useEffect, useState, type ReactNode } from 'react'
import { ActivityIndicator, Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native'
import { Stack, useLocalSearchParams, useRouter } from 'expo-router'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import type { TrailVisibility } from '@breadcrumb/contracts'
import { AppText } from '@/components/AppText'
import { Button } from '@/components/Button'
import { Chip } from '@/components/Chip'
import { StateView } from '@/components/StateView'
import { TextField } from '@/components/TextField'
import {
  CATEGORY_OPTIONS,
  MAX_CUSTOM_CATEGORY,
  MAX_STOPS,
  TRAVEL_OPTIONS,
  VISIBILITY_OPTIONS,
  canPublish,
  draftFromTrail,
  editLosses,
  emptyDraft,
  publishChecklist,
  stopKey,
  suggestedMinutes,
  toSavePayload,
  type StopDraft,
  type TrailDraft,
} from '@/features/make/draft'
import { usePlaceSearch, type FoundPlace } from '@/features/make/usePlaceSearch'
import { api } from '@/lib/api'
import { useSession } from '@/lib/session'
import { formatMinutes } from '@/lib/trailFormat'
import { colors, fonts, radius, text } from '@/theme/tokens'

type Editing = { id: string; status: 'draft' | 'published' | 'archived'; losses: string | null }
type Load = { status: 'loading' } | { status: 'ready'; draft: TrailDraft; editing: Editing | null } | { status: 'error'; message: string }

/** Your trail as a draft, or why it can't be edited. */
async function loadForEditing(id: string, userId: string): Promise<Load> {
  if (!api) return { status: 'error', message: 'The app isn’t set up yet.' }
  try {
    const trail = await api.getTrail(id)
    if (!trail || trail.creator?.id !== userId) return { status: 'error', message: 'This trail isn’t yours, or it no longer exists.' }
    const library = await api.getStopLibrary(id)
    return { status: 'ready', draft: draftFromTrail(trail, library), editing: { id, status: trail.status, losses: editLosses(trail) } }
  } catch {
    return { status: 'error', message: 'We couldn’t reach Breadcrumb. Check your connection and try again.' }
  }
}

export default function MakeScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>()
  const { session } = useSession()
  const router = useRouter()
  const userId = session?.user.id ?? null
  const [load, setLoad] = useState<{ key: string; value: Load } | null>(null)
  const key = `${userId}:${id ?? 'new'}`

  useEffect(() => {
    if (!id || !userId) return
    let cancelled = false
    loadForEditing(id, userId).then((value) => !cancelled && setLoad({ key, value }))
    return () => {
      cancelled = true
    }
  }, [id, userId, key])

  if (!session) {
    return (
      <StateView
        kind="message"
        title="Make a trail"
        body="Log in to make your own trails."
        action={{ label: 'Log in', onPress: () => router.replace('/sign-in') }}
      />
    )
  }
  if (!id) return <TrailEditor key={key} initial={emptyDraft()} editing={null} />
  const current = load?.key === key ? load.value : { status: 'loading' as const }
  if (current.status === 'loading') return <StateView kind="loading" />
  if (current.status === 'error') return <StateView kind="message" title="Can’t edit this trail" body={current.message} />
  return <TrailEditor key={key} initial={current.draft} editing={current.editing} />
}

function TrailEditor({ initial, editing }: { initial: TrailDraft; editing: Editing | null }) {
  const router = useRouter()
  const insets = useSafeAreaInsets()
  const [draft, setDraft] = useState(initial)
  const [busy, setBusy] = useState<'draft' | 'publish' | 'unpublish' | 'delete' | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [query, setQuery] = useState('')
  const search = usePlaceSearch(query)

  const update = (patch: Partial<TrailDraft>) => setDraft((d) => ({ ...d, ...patch }))
  const updateStop = (index: number, patch: Partial<StopDraft>) =>
    setDraft((d) => ({ ...d, stops: d.stops.map((s, i) => (i === index ? { ...s, ...patch } : s)) }))
  const moveStop = (index: number, by: -1 | 1) =>
    setDraft((d) => {
      const stops = [...d.stops]
      const [stop] = stops.splice(index, 1)
      stops.splice(index + by, 0, stop!)
      return { ...d, stops }
    })
  const removeStop = (index: number) => setDraft((d) => ({ ...d, stops: d.stops.filter((_, i) => i !== index) }))

  function addStop(place: { name: string; address?: string; latitude?: number; longitude?: number; neighborhood?: string | null }) {
    if (draft.stops.length >= MAX_STOPS) return
    setDraft((d) => ({
      ...d,
      stops: [
        ...d.stops,
        {
          key: stopKey(),
          experienceId: null,
          placeName: place.name,
          address: place.address ?? '',
          latitude: place.latitude ?? null,
          longitude: place.longitude ?? null,
          neighborhood: place.neighborhood ?? null,
          estimatedCost: null,
          travelMode: 'walk',
          crumb: '',
        },
      ],
    }))
    setQuery('')
  }

  const published = editing?.status === 'published'
  const isEditing = editing !== null
  const ready = canPublish(draft)
  const minutes = draft.durationMinutes ?? suggestedMinutes(draft.stops.length)

  async function save(status: 'draft' | 'published') {
    if (!api) return
    if (status === 'draft' && draft.title.trim() === '') {
      setError('Give it a name first, even a rough one.')
      return
    }
    setBusy(status === 'draft' ? 'draft' : 'publish')
    setError(null)
    try {
      const body = toSavePayload(draft, status)
      const saved = isEditing ? await api.updateTrail(editing.id, body) : await api.createTrail(body)
      router.back()
      // A new trail opens its page; an edited one goes back to wherever you were (it reloads).
      if (!isEditing) router.push(`/trail/${saved.id}`)
    } catch (err) {
      // save_trail()'s own messages (e.g. "Add at least 2 stops") come through the API.
      setError(err instanceof Error && err.message ? err.message : 'Couldn’t save. Check your connection and try again.')
      setBusy(null)
    }
  }

  function confirmSave(status: 'draft' | 'published') {
    if (editing?.losses) {
      Alert.alert('Save from the app?', editing.losses, [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Save anyway', onPress: () => void save(status) },
      ])
    } else void save(status)
  }

  async function unpublish() {
    if (!api || !editing) return
    setBusy('unpublish')
    try {
      await api.unpublishTrail(editing.id)
      router.back()
    } catch {
      setError('Couldn’t unpublish. Check your connection and try again.')
      setBusy(null)
    }
  }

  function confirmDelete() {
    if (!editing) return
    Alert.alert('Delete this trail?', 'Its stops, crumbs, everyone’s progress, reviews and photos go with it. This can’t be undone.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          if (!api) return
          setBusy('delete')
          try {
            await api.deleteTrail(editing.id)
            router.dismissAll()
          } catch {
            setError('Couldn’t delete the trail. Check your connection and try again.')
            setBusy(null)
          }
        },
      },
    ])
  }

  return (
    <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Stack.Screen options={{ title: isEditing ? 'Edit trail' : 'Make a trail' }} />
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: 40 + insets.bottom }]} keyboardShouldPersistTaps="handled">
        <TextField label="Name" value={draft.title} onChangeText={(title) => update({ title })} placeholder="Sunday café hop" maxLength={120} />
        <TextField
          label="Description (optional)"
          value={draft.description}
          onChangeText={(description) => update({ description })}
          placeholder="What makes it worth doing?"
          multiline
          maxLength={5000}
          style={styles.multiline}
        />

        <Section title="Category">
          <View style={styles.chips}>
            {CATEGORY_OPTIONS.map((c) => (
              <Chip key={c.value} label={c.label} on={draft.category === c.value} onPress={() => update({ category: c.value })} />
            ))}
          </View>
          {draft.category === 'other' ? (
            <TextField
              label="Your category"
              value={draft.customCategory}
              onChangeText={(customCategory) => update({ customCategory })}
              maxLength={MAX_CUSTOM_CATEGORY}
            />
          ) : null}
        </Section>

        <Section title="Who can see it">
          <View style={styles.chips}>
            {VISIBILITY_OPTIONS.map((v) => (
              <Chip key={v.value} label={v.label} on={draft.visibility === v.value} onPress={() => update({ visibility: v.value as TrailVisibility })} />
            ))}
          </View>
          <AppText variant="meta">{VISIBILITY_OPTIONS.find((v) => v.value === draft.visibility)?.hint}</AppText>
        </Section>

        <Section title={`Stops (${draft.stops.length} of ${MAX_STOPS})`}>
          {draft.stops.map((stop, i) => (
            <StopEditor
              key={stop.key}
              stop={stop}
              index={i}
              count={draft.stops.length}
              onChange={(patch) => updateStop(i, patch)}
              onMove={(by) => moveStop(i, by)}
              onRemove={() => removeStop(i)}
            />
          ))}
          {draft.stops.length < MAX_STOPS ? (
            <View style={styles.addStop}>
              <TextField
                label={draft.stops.length === 0 ? 'Add your first stop' : 'Add another stop'}
                value={query}
                onChangeText={setQuery}
                placeholder="Search for a place"
                autoCorrect={false}
                returnKeyType="search"
              />
              {search.searching ? <ActivityIndicator color={colors.crumbStrong} style={styles.spinner} /> : null}
              {(search.places ?? []).map((place: FoundPlace, i) => (
                <Pressable
                  key={`${place.name}-${place.latitude}-${i}`}
                  accessibilityRole="button"
                  onPress={() => addStop(place)}
                  style={({ pressed }) => [styles.result, pressed && styles.pressed]}
                >
                  <AppText style={styles.resultName}>{place.name}</AppText>
                  {place.address ? <AppText variant="meta">{place.address}</AppText> : null}
                </Pressable>
              ))}
              {query.trim().length >= 2 ? (
                <Pressable accessibilityRole="button" onPress={() => addStop({ name: query.trim() })} style={({ pressed }) => [styles.result, pressed && styles.pressed]}>
                  <AppText style={styles.resultName}>Add “{query.trim()}” as your own place</AppText>
                  <AppText variant="meta">No address or map pin</AppText>
                </Pressable>
              ) : null}
            </View>
          ) : null}
        </Section>

        {minutes !== null ? <AppText variant="meta">About {formatMinutes(minutes)} in all (a rough guess from the number of stops).</AppText> : null}

        <Section title="Ready to publish">
          {publishChecklist(draft).map((item) => (
            <AppText key={item.key} style={item.done ? styles.done : styles.todo}>
              {item.done ? '✓' : '○'} {item.label}
            </AppText>
          ))}
        </Section>

        {error ? <AppText style={styles.error}>{error}</AppText> : null}
        <View style={styles.actions}>
          <Button
            label={published ? 'Update trail' : 'Publish'}
            disabled={!ready || busy !== null}
            busy={busy === 'publish'}
            onPress={() => confirmSave('published')}
          />
          {!published ? (
            <Button label="Save draft" variant="secondary" disabled={busy !== null} busy={busy === 'draft'} onPress={() => confirmSave('draft')} />
          ) : null}
          {published ? (
            <Button label="Unpublish (back to draft)" variant="secondary" disabled={busy !== null} busy={busy === 'unpublish'} onPress={() => void unpublish()} />
          ) : null}
          {isEditing ? <Button label="Delete trail" variant="ghost" disabled={busy !== null} busy={busy === 'delete'} onPress={confirmDelete} /> : null}
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  )
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={styles.section}>
      <AppText variant="label">{title}</AppText>
      {children}
    </View>
  )
}

function StopEditor({
  stop,
  index,
  count,
  onChange,
  onMove,
  onRemove,
}: {
  stop: StopDraft
  index: number
  count: number
  onChange: (patch: Partial<StopDraft>) => void
  onMove: (by: -1 | 1) => void
  onRemove: () => void
}) {
  return (
    <View style={styles.stop}>
      <View style={styles.stopHead}>
        <AppText style={styles.stopNumber}>{index + 1}</AppText>
        <View style={styles.flex}>
          <AppText style={styles.resultName}>{stop.placeName}</AppText>
          <AppText variant="meta">{stop.address || (stop.latitude === null ? 'Your own place (no map pin)' : '')}</AppText>
        </View>
      </View>
      {index > 0 ? (
        <View style={styles.chips}>
          {TRAVEL_OPTIONS.map((t) => (
            <Chip key={t.value} label={t.label} on={stop.travelMode === t.value} onPress={() => onChange({ travelMode: t.value })} />
          ))}
        </View>
      ) : null}
      <TextField
        label="Crumb (optional): something to do here"
        value={stop.crumb}
        onChangeText={(crumb) => onChange({ crumb })}
        placeholder="Try the cannoli"
        maxLength={200}
      />
      <View style={styles.stopActions}>
        <Button label="Up" variant="ghost" disabled={index === 0} onPress={() => onMove(-1)} />
        <Button label="Down" variant="ghost" disabled={index === count - 1} onPress={() => onMove(1)} />
        <Button label="Remove" variant="ghost" onPress={onRemove} />
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { padding: 16, gap: 20 },
  multiline: { minHeight: 80, textAlignVertical: 'top', paddingTop: 12 },
  section: { gap: 10 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  addStop: { gap: 6 },
  spinner: { alignSelf: 'flex-start' },
  result: { paddingVertical: 10, paddingHorizontal: 12, borderRadius: radius.small, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line },
  pressed: { backgroundColor: colors.sand },
  resultName: { fontFamily: fonts.semibold, fontSize: text.md, color: colors.ink },
  stop: { gap: 10, padding: 12, borderRadius: radius.md, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line },
  stopHead: { flexDirection: 'row', gap: 10 },
  stopNumber: { fontFamily: fonts.bold, fontSize: text.lg, color: colors.crumbStrong, width: 20 },
  stopActions: { flexDirection: 'row', justifyContent: 'flex-end' },
  done: { fontFamily: fonts.medium, fontSize: text.base, color: colors.green },
  todo: { fontFamily: fonts.medium, fontSize: text.base, color: colors.muted },
  error: { color: colors.crumbDeep, fontSize: text.sm },
  actions: { gap: 10 },
})
