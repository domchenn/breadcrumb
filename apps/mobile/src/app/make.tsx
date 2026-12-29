/**
 * Make an itinerary (the + in the tab bar), edit one of yours (/make?id=…) or remix someone
 * else's (/make?remix=…: starts from their stops, posts as yours, credits them), like the
 * canvas board "Add an itinerary" (owner, 2026-12-28) with a map: Cancel and Post; the
 * heading the app writes (nobody names it) and who can see it (opens OptionsSheet); a map
 * of the stops with Apple's real routes, which redraws as you add and reorder (tap it for
 * full screen); an offer to reorder when a clearly shorter order exists; the stops
 * (StopList: drag to reorder, notes and photos are optional), then what might come next,
 * scrolling together; Search places stays at the bottom. Leaving offers Save draft. Same data and rules as before
 * (features/make/draft.ts, POST / PUT /v1/trails); photos upload right after it's saved.
 */
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Alert, Modal, Pressable, ScrollView, StyleSheet, View, type ScrollViewInstance } from 'react-native'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { ChevronDown, Search, X } from 'lucide-react-native'
import { AppText } from '@/components/AppText'
import { choosePhotoSource } from '@/components/choosePhotoSource'
import { StateView } from '@/components/StateView'
import { TrailMap } from '@/components/TrailMap'
import { refreshCardPhotos } from '@/features/explore/FeedCard'
import { MAX_STOPS, draftFromTrail, editLosses, emptyDraft, plannedMinutes, remixDraft, stopKey, toSavePayload, type StopDraft, type TrailDraft } from '@/features/make/draft'
import { MadeScreen, type Made } from '@/features/make/MadeScreen'
import { OptionsSheet, VISIBILITY_CHOICES } from '@/features/make/OptionsSheet'
import { shorterOrder } from '@/features/make/order'
import { guessCategory } from '@/features/make/placeKinds'
import { PlacePicker } from '@/features/make/PlacePicker'
import { PlaceRow } from '@/features/make/PlaceRow'
import { StopList } from '@/features/make/StopList'
import { StopPhotosSheet } from '@/features/make/StopPhotosSheet'
import { StopSheet } from '@/features/make/StopSheet'
import { lookUp, useNextPlaces, type NextPlace } from '@/features/make/useNextPlaces'
import { whoseItinerary } from '@/features/trail/RemixRows'
import { pickPhotos } from '@/features/trail/useTrailPhotos'
import { api } from '@/lib/api'
import { tapLight, tapSuccess } from '@/lib/haptics'
import { usePreferences } from '@/lib/preferences'
import { useSession } from '@/lib/session'
import { formatMinutes, outingLabel } from '@/lib/trailFormat'
import { useStopRoutes } from '@/lib/travelRoutes'
import { colors, display, floatShadow, fonts } from '@/theme/tokens'

type Editing = {
  id: string
  status: 'draft' | 'published' | 'archived'
  losses: string | null
  /** Your photos already on the trail when editing started, and its thumbnail then. */
  savedPhotoIds: string[]
  coverPhotoId: string | null
}
/** The itinerary a new one started from: sent as remixed_from, and named above the stops. */
type Remixing = { id: string; note: string }
type Load = { status: 'loading' } | { status: 'ready'; draft: TrailDraft; editing: Editing | null; remixing: Remixing | null } | { status: 'error'; message: string }

/** Your trail as a draft, or why it can't be edited. */
async function loadForEditing(id: string, userId: string): Promise<Load> {
  if (!api) return { status: 'error', message: 'The app isn’t set up yet.' }
  try {
    const trail = await api.getTrail(id)
    if (!trail || trail.creator?.id !== userId) return { status: 'error', message: 'This itinerary isn’t yours, or it no longer exists.' }
    const [library, photoSet] = await Promise.all([api.getStopLibrary(id), api.getTrailPhotoSet(id).catch(() => ({ photos: [], coverPhotoId: null }))])
    const draft = draftFromTrail(trail, library)
    // Your photos at each stop (already in your order), so you can rearrange, remove and add.
    const mine = photoSet.photos.filter((p) => p.uploader?.id === userId && p.stopId)
    draft.stops = draft.stops.map((stop) => ({
      ...stop,
      photos: mine.filter((p) => p.stopId === stop.key).map((p) => ({ key: `saved:${p.id}`, uri: p.url, savedId: p.id })),
    }))
    const cover = photoSet.coverPhotoId
    if (cover && mine.some((p) => p.id === cover)) draft.coverKey = `saved:${cover}`
    return {
      status: 'ready',
      draft,
      remixing: null,
      editing: { id, status: trail.status, losses: editLosses(trail), savedPhotoIds: mine.map((p) => p.id), coverPhotoId: cover },
    }
  } catch {
    return { status: 'error', message: 'We couldn’t reach Breadcrumb. Check your connection and try again.' }
  }
}

/** Someone else's trail as the start of a new one, or why it can't be remixed. */
async function loadForRemix(id: string, userId: string): Promise<Load> {
  if (!api) return { status: 'error', message: 'The app isn’t set up yet.' }
  try {
    const trail = await api.getTrail(id)
    if (!trail || trail.status !== 'published') return { status: 'error', message: 'It may have been removed or made private.' }
    if (trail.creator?.id === userId) return { status: 'error', message: 'This one is already yours. Open it and tap the pencil to change it.' }
    const library = await api.getStopLibrary(id)
    return { status: 'ready', draft: remixDraft(trail, library), editing: null, remixing: { id, note: `Remixing ${whoseItinerary(trail.creator)}.${trail.creator ? ' They’ll be credited.' : ''}` } }
  } catch {
    return { status: 'error', message: 'We couldn’t reach Breadcrumb. Check your connection and try again.' }
  }
}

export default function MakeScreen() {
  const { id, remix } = useLocalSearchParams<{ id?: string; remix?: string }>()
  const { session } = useSession()
  const { prefs } = usePreferences()
  const router = useRouter()
  const userId = session?.user.id ?? null
  const [load, setLoad] = useState<{ key: string; value: Load } | null>(null)
  const key = `${userId}:${id ?? (remix ? `remix:${remix}` : 'new')}`

  useEffect(() => {
    if ((!id && !remix) || !userId) return
    let cancelled = false
    const loading = id ? loadForEditing(id, userId) : loadForRemix(remix!, userId)
    loading.then((value) => !cancelled && setLoad({ key, value }))
    return () => {
      cancelled = true
    }
  }, [id, remix, userId, key])

  if (!session) {
    return (
      <Closable>
        <StateView
          kind="message"
          title="Make an itinerary"
          body="Log in to make your own itineraries."
          action={{ label: 'Log in', onPress: () => router.replace('/sign-in') }}
        />
      </Closable>
    )
  }
  // New ones and remixes start with who you picked in Settings; wait for it, so they never start more public.
  if (!id && !prefs) return <Closable><StateView kind="loading" /></Closable>
  if (!id && !remix) return <TrailMaker key={key} initial={{ ...emptyDraft(), visibility: prefs!.visibility }} editing={null} remixing={null} />
  const current = load?.key === key ? load.value : { status: 'loading' as const }
  if (current.status === 'loading') return <Closable><StateView kind="loading" /></Closable>
  if (current.status === 'error') return <Closable><StateView kind="message" title={id ? 'Can’t edit this itinerary' : 'Can’t remix this itinerary'} body={current.message} /></Closable>
  const start = current.remixing ? { ...current.draft, visibility: prefs!.visibility } : current.draft
  return <TrailMaker key={key} initial={start} editing={current.editing} remixing={current.remixing} />
}

/** A full-screen state with the board's round close button, since Make has no header. */
function Closable({ children }: { children: ReactNode }) {
  const router = useRouter()
  const insets = useSafeAreaInsets()
  return (
    <View style={styles.flex}>
      {children}
      <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={() => router.back()} style={[styles.close, { top: insets.top + 6 }]}>
        <X size={18} strokeWidth={2.4} color={colors.ink} />
      </Pressable>
    </View>
  )
}

/** The heading the itinerary's page will show (outingLabel), also saved as its name. */
const draftHeading = (draft: TrailDraft, minutes: number | null) =>
  outingLabel(minutes, draft.stops[0]?.neighborhood ?? null, draft.stops.length).slice(0, 120)

function TrailMaker({ initial: given, editing, remixing }: { initial: TrailDraft; editing: Editing | null; remixing: Remixing | null }) {
  const router = useRouter()
  const insets = useSafeAreaInsets()
  const userId = useSession().session?.user.id ?? null
  /** What it opened with, to tell whether anything changed. */
  const [initial] = useState(given)
  const [draft, setDraft] = useState(initial)
  const [busy, setBusy] = useState<'draft' | 'published' | 'unpublish' | 'delete' | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [made, setMade] = useState<Made | null>(null)
  const [picking, setPicking] = useState(false)
  const [optionsOpen, setOptionsOpen] = useState(false)
  const [bigMap, setBigMap] = useState(false)
  const [dragging, setDragging] = useState(false)
  /** The stop (key) open in StopSheet, and whether its photos are open over that. */
  const [openStop, setOpenStop] = useState<string | null>(null)
  const [photosOpen, setPhotosOpen] = useState(false)
  /** The suggestion being looked up after a tap. */
  const [adding, setAdding] = useState<string | null>(null)
  /** The order before Reorder was tapped (stop keys), to undo it. */
  const [undo, setUndo] = useState<{ before: string[]; after: string } | null>(null)

  const { stops } = draft
  const count = stops.length
  const scroll = useRef<ScrollViewInstance>(null)
  /** After adding a place, stay at the end as its suggestions load, until you scroll. */
  const followEnd = useRef(false)
  const next = useNextPlaces(stops, userId)

  // Real routes between the stops (Apple), keyed by the stop they arrive at.
  const mapStops = useMemo(() => stops.map((s) => ({ id: s.key, placeName: s.placeName, latitude: s.latitude, longitude: s.longitude })), [stops])
  const routes = useStopRoutes(
    stops.map((s, i) => ({ id: s.key, latitude: s.latitude, longitude: s.longitude, travelModeToStop: i === 0 ? null : s.travelMode })),
  )
  const legs = stops.slice(1).map((s) => ({ mode: s.travelMode, route: routes[s.key] }))
  // Walking time only when every leg is walked and Apple has routed it; otherwise we don't know.
  const walked = legs.length > 0 && legs.every((l) => l.mode === 'walk' && l.route)
  const walkMinutes = walked ? legs.reduce((n, l) => n + Math.max(1, Math.ceil(l.route!.seconds / 60)), 0) : null
  const walkMiles = walked ? legs.reduce((n, l) => n + l.route!.meters, 0) / 1609.344 : null
  const minutes = plannedMinutes(count, walkMinutes)
  const summary = [
    count === 1 ? '1 stop' : `${count} stops`,
    walkMiles !== null ? `${walkMiles.toFixed(1)} mi walk` : null,
    count > 1 && minutes ? `about ${formatMinutes(minutes)}` : null,
  ]
    .filter(Boolean)
    .join(' · ')

  const category = draft.category ?? guessCategory(stops)
  // Nobody names an itinerary: its heading is made from its length and where it starts, and
  // follows the stops as they change. A name someone typed on an older one is kept.
  const typedName = initial.title.trim() !== '' && initial.title !== draftHeading(initial, initial.durationMinutes)
  const heading = typedName ? initial.title : draftHeading(draft, minutes)

  const order = stops.map((s) => s.key).join('|')
  const shorter = useMemo(() => shorterOrder(stops), [stops])
  const canUndo = undo !== null && undo.after === order

  const isEditing = editing !== null
  const published = editing?.status === 'published'
  const canPost = count >= 2 && busy === null
  const visibility = VISIBILITY_CHOICES.find((v) => v.value === draft.visibility)!.label
  const lastPinned = [...stops].reverse().find((s) => s.latitude !== null && s.longitude !== null)
  const nextTitle = count > 0 ? `After ${stops[count - 1]!.placeName}` : 'Places to start'

  const update = (patch: Partial<TrailDraft>) => setDraft((d) => ({ ...d, ...patch }))
  const updateStop = (key: string, patch: Partial<StopDraft>) => setDraft((d) => ({ ...d, stops: d.stops.map((s) => (s.key === key ? { ...s, ...patch } : s)) }))
  const setStops = (list: StopDraft[]) => update({ stops: list })

  function addPlace(place: { name: string; address?: string; latitude?: number; longitude?: number; neighborhood?: string | null; kind?: string | null }) {
    tapLight()
    followEnd.current = count > 0
    setDraft((d) =>
      d.stops.length >= MAX_STOPS
        ? d
        : {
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
                kind: place.kind ?? null,
                estimatedCost: null,
                travelMode: 'walk',
                crumb: '',
                photos: [],
              },
            ],
          },
    )
  }

  /** Dragged into a new order, or one removed: stay where the list is. */
  function moveStops(list: StopDraft[]) {
    followEnd.current = false
    setStops(list)
  }

  async function addNext(item: NextPlace) {
    setAdding(item.key)
    const place = await lookUp(item)
    setAdding(null)
    addPlace(place)
  }

  function reorder(list: StopDraft[]) {
    tapLight()
    followEnd.current = false
    setUndo({ before: stops.map((s) => s.key), after: list.map((s) => s.key).join('|') })
    setStops(list)
  }

  function undoReorder() {
    if (!undo) return
    setStops([...stops].sort((a, b) => undo.before.indexOf(a.key) - undo.before.indexOf(b.key)))
    setUndo(null)
  }

  function cancel() {
    if (draft === initial || made) return router.back()
    const canDraft = !published && count > 0
    Alert.alert(isEditing ? 'Leave without saving?' : 'Leave this itinerary?', undefined, [
      ...(canDraft ? [{ text: 'Save draft', onPress: () => confirmSave('draft') }] : []),
      { text: 'Discard', style: 'destructive' as const, onPress: () => router.back() },
      { text: 'Keep editing', style: 'cancel' as const },
    ])
  }

  async function save(status: 'draft' | 'published') {
    if (!api) return
    setBusy(status)
    setError(null)
    try {
      const body = toSavePayload({ ...draft, title: heading, category, durationMinutes: minutes }, status)
      const saved = isEditing ? await api.updateTrail(editing.id, body) : await api.createTrail(remixing ? { ...body, remixed_from: remixing.id } : body)
      const failed = await syncStopPhotos(saved.id, draft, editing?.savedPhotoIds ?? [])
      // Cards across the app show the new thumbnail and photos straight away.
      refreshCardPhotos(saved.id)
      if (failed > 0) Alert.alert('Some photo changes didn’t save', 'Your itinerary is saved. Open it again to check its photos.')
      tapSuccess()
      setMade({ id: saved.id, status, visibility: draft.visibility, updated: published && status === 'published' })
    } catch (err) {
      // save_trail()'s own messages (e.g. "Add at least 2 stops") come through the API.
      setError(err instanceof Error && err.message ? err.message : 'Couldn’t save. Check your connection and try again.')
    } finally {
      setBusy(null)
    }
  }

  /** Post needs a category; it's guessed from the stops, so this rarely asks. */
  function post() {
    const missing = !category ? 'Pick a category, then post.' : category === 'other' && draft.customCategory.trim() === '' ? 'Name your category, then post.' : null
    if (missing) {
      setError(missing)
      setOptionsOpen(true)
      return
    }
    confirmSave('published')
  }

  function confirmSave(status: 'draft' | 'published') {
    if (editing?.losses) {
      Alert.alert('Save from the app?', editing.losses, [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Save anyway', onPress: () => void save(status) },
      ])
    } else void save(status)
  }

  /** Adds photos to a stop: camera or library, shrunk to clean JPEGs on the phone. */
  function addStopPhoto(stop: StopDraft) {
    choosePhotoSource(async (source) => {
      const room = MAX_STOP_PHOTOS - stop.photos.length
      if (room <= 0) return
      const uris = await pickPhotos(source, room).catch(() => [] as string[])
      if (uris === 'denied') {
        Alert.alert(source === 'camera' ? 'Camera is off' : 'Photos are off', `Allow ${source === 'camera' ? 'camera' : 'photo'} access in Settings to add photos.`)
        return
      }
      const added = uris.map((uri) => ({ key: `new:${stopKey()}`, uri, savedId: null }))
      if (added.length === 0) return
      setDraft((d) => ({ ...d, stops: d.stops.map((s) => (s.key === stop.key ? { ...s, photos: [...s.photos, ...added].slice(0, MAX_STOP_PHOTOS) } : s)) }))
    }, stop.placeName)
  }

  async function unpublish() {
    if (!api || !editing) return
    setBusy('unpublish')
    try {
      await api.unpublishTrail(editing.id)
      setOptionsOpen(false)
      router.back()
    } catch {
      Alert.alert('Couldn’t unpublish', 'Check your connection and try again.')
      setBusy(null)
    }
  }

  function confirmDelete() {
    if (!editing) return
    Alert.alert('Delete this itinerary?', 'Its stops, everyone’s progress, reviews and photos go with it. This can’t be undone.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          if (!api) return
          setBusy('delete')
          try {
            await api.deleteTrail(editing.id)
            setOptionsOpen(false)
            router.dismissAll()
          } catch {
            Alert.alert('Couldn’t delete the itinerary', 'Check your connection and try again.')
            setBusy(null)
          }
        },
      },
    ])
  }

  const openIndex = stops.findIndex((s) => s.key === openStop)
  const opened = stops[openIndex] ?? null

  return (
    <View style={[styles.flex, { paddingTop: insets.top }]}>
      <View style={styles.bar}>
        <Pressable accessibilityRole="button" onPress={cancel} hitSlop={12}>
          <AppText style={styles.cancel}>Cancel</AppText>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ disabled: !canPost, busy: busy === 'published' }}
          accessibilityHint={count < 2 ? 'Add at least 2 places first' : undefined}
          disabled={!canPost}
          onPress={post}
          style={({ pressed }) => [styles.post, !canPost && styles.postOff, pressed && styles.pressed]}
        >
          <AppText style={[styles.postText, !canPost && styles.postTextOff]}>{busy === 'published' ? 'Saving…' : published ? 'Update' : 'Post'}</AppText>
        </Pressable>
      </View>

      <View style={styles.head}>
        <AppText style={styles.heading} numberOfLines={2} accessibilityRole="header">
          {count === 0 ? 'Where did you go?' : heading}
        </AppText>
        <View style={styles.metaRow}>
          <AppText style={styles.meta} numberOfLines={1}>
            {count === 0 ? 'Add places in order.' : summary}
          </AppText>
          <Pressable accessibilityRole="button" accessibilityLabel={`Options. ${visibility} can see it`} onPress={() => setOptionsOpen(true)} hitSlop={12} style={styles.options}>
            <AppText style={styles.optionsText}>{visibility}</AppText>
            <ChevronDown size={15} strokeWidth={2.2} color={colors.ink} />
          </Pressable>
        </View>
        {remixing ? <AppText style={styles.remixing}>{remixing.note}</AppText> : null}
        {error && !optionsOpen ? (
          <AppText style={styles.error} accessibilityRole="alert">
            {error}
          </AppText>
        ) : null}
      </View>

      {lastPinned ? (
        <Pressable accessibilityRole="button" accessibilityLabel="Open the map full screen" onPress={() => setBigMap(true)} style={styles.mapBox}>
          <View pointerEvents="none">
            <TrailMap stops={mapStops} routes={routes} interactive={false} names={false} style={styles.map} edgePadding={MAP_EDGE} />
          </View>
        </Pressable>
      ) : null}

      {canUndo || shorter ? (
        <View style={styles.tip}>
          <AppText style={styles.tipText}>{canUndo ? 'Reordered.' : 'There’s a shorter order for these stops.'}</AppText>
          <Pressable accessibilityRole="button" onPress={canUndo ? undoReorder : () => shorter && reorder(shorter)} hitSlop={12}>
            <AppText style={styles.tipAction}>{canUndo ? 'Undo' : 'Reorder'}</AppText>
          </Pressable>
        </View>
      ) : null}

      <ScrollView
        ref={scroll}
        style={styles.flex}
        scrollEnabled={!dragging}
        contentContainerStyle={styles.list}
        onScrollBeginDrag={() => {
          followEnd.current = false
        }}
        onContentSizeChange={() => {
          if (followEnd.current) scroll.current?.scrollToEnd({ animated: true })
        }}
      >
        <StopList stops={stops} routes={routes} onReorder={moveStops} onOpen={(i) => setOpenStop(stops[i]!.key)} onDragging={setDragging} />
        {count < MAX_STOPS && next.length > 0 ? (
          <View style={styles.next}>
            <AppText style={styles.nextTitle} numberOfLines={1}>
              {nextTitle}
            </AppText>
            {next.slice(0, count === 0 ? 6 : 3).map((item) => (
              <PlaceRow key={item.key} name={item.place.name} line={item.why} busy={adding === item.key} disabled={adding !== null} onPress={() => void addNext(item)} />
            ))}
          </View>
        ) : null}
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 12) }]}>
        {count >= MAX_STOPS ? (
          <AppText style={styles.full}>{MAX_STOPS} stops is the most. Remove one to add another.</AppText>
        ) : (
          <Pressable accessibilityRole="search" accessibilityLabel="Search places" onPress={() => setPicking(true)} style={({ pressed }) => [styles.search, pressed && styles.pressed]}>
            <Search size={18} strokeWidth={2} color={colors.ink2} />
            <AppText style={styles.searchText}>Search places</AppText>
          </Pressable>
        )}
      </View>

      <PlacePicker open={picking} title={nextTitle} next={next} near={lastPinned ? { latitude: lastPinned.latitude!, longitude: lastPinned.longitude! } : undefined} onPick={addPlace} onClose={() => setPicking(false)} />

      <StopSheet
        stop={opened}
        previous={stops[openIndex - 1]?.placeName ?? null}
        maxPhotos={MAX_STOP_PHOTOS}
        onChange={(patch) => opened && updateStop(opened.key, patch)}
        onAddPhoto={() => opened && addStopPhoto(opened)}
        onOpenPhotos={() => setPhotosOpen(true)}
        onRemove={() => {
          tapLight()
          moveStops(stops.filter((s) => s.key !== openStop))
          setOpenStop(null)
        }}
        onClose={() => setOpenStop(null)}
      >
        <StopPhotosSheet
          open={photosOpen}
          placeName={opened?.placeName ?? ''}
          photos={opened?.photos ?? []}
          max={MAX_STOP_PHOTOS}
          coverKey={draft.coverKey}
          onCover={(coverKey) => update({ coverKey })}
          onChange={(photos) => opened && updateStop(opened.key, { photos })}
          onAdd={() => opened && addStopPhoto(opened)}
          onClose={() => setPhotosOpen(false)}
        />
      </StopSheet>

      <OptionsSheet
        open={optionsOpen}
        draft={draft}
        category={category}
        hadDescription={initial.description !== ''}
        editing={editing?.status ?? null}
        busy={busy !== null}
        error={error}
        onChange={(patch) => {
          setError(null)
          update(patch)
        }}
        onUnpublish={() => void unpublish()}
        onDelete={confirmDelete}
        onClose={() => {
          setError(null)
          setOptionsOpen(false)
        }}
      />

      <Modal visible={bigMap} animationType="slide" onRequestClose={() => setBigMap(false)}>
        <TrailMap stops={mapStops} routes={routes} showsUser style={styles.flex} edgePadding={BIG_MAP_EDGE} />
        <Pressable accessibilityRole="button" accessibilityLabel="Close the map" onPress={() => setBigMap(false)} style={[styles.close, { top: insets.top + 6 }]}>
          <X size={20} strokeWidth={2.2} color={colors.ink} />
        </Pressable>
      </Modal>

      {made ? (
        <MadeScreen
          made={made}
          name={heading}
          summary={summary}
          onMyTrails={() => {
            router.back()
            router.navigate('/me?tab=made')
          }}
          onDone={() => router.back()}
        />
      ) : null}
    </View>
  )
}

/** Numbers only on the small map: the list under it has the names. */
const MAP_EDGE = { top: 28, right: 40, bottom: 28, left: 40 }
/** Room for the stops' names around the pins. */
const BIG_MAP_EDGE = { top: 100, right: 70, bottom: 90, left: 70 }

/** Photos a creator can add to one stop while making a trail. */
const MAX_STOP_PHOTOS = 4

/**
 * Brings the trail's photos in line with the editor after saving: deletes your photos you
 * removed, uploads new ones at their stops (the stops come back in the same order;
 * captioned "At <place>" like photos added on a trail), saves your order (stop by stop,
 * first to last) and sets the thumbnail if you picked one. Returns how many steps failed.
 */
async function syncStopPhotos(trailId: string, draft: TrailDraft, savedBefore: string[]): Promise<number> {
  if (!api) return 0
  const client = api
  const kept = new Set(draft.stops.flatMap((s) => s.photos.flatMap((p) => (p.savedId ? [p.savedId] : []))))
  const removed = savedBefore.filter((id) => !kept.has(id))
  const hasNew = draft.stops.some((s) => s.photos.some((p) => !p.savedId))
  if (removed.length === 0 && !hasNew && !draft.coverKey && savedBefore.length === 0) return 0
  let failed = 0
  for (const id of removed) await client.deletePhoto(id).catch(() => failed++)

  const saved = hasNew ? await client.getTrail(trailId).catch(() => null) : null
  if (hasNew && !saved) return failed + draft.stops.reduce((n, s) => n + s.photos.filter((p) => !p.savedId).length, 0)
  /** Photo key → its id on the trail, for ordering and the thumbnail. */
  const ids = new Map<string, string>()
  for (const [i, stop] of draft.stops.entries()) {
    for (const photo of stop.photos) {
      if (photo.savedId) {
        ids.set(photo.key, photo.savedId)
        continue
      }
      const stopId = saved?.stops[i]?.id
      try {
        const image = await (await fetch(photo.uri)).blob()
        const added = await client.addTrailPhoto(trailId, image, stopId ? { stopId, caption: `At ${stop.placeName}`.slice(0, 300) } : {})
        ids.set(photo.key, added.id)
      } catch {
        failed++
      }
    }
  }
  const order = draft.stops.flatMap((s) => s.photos.flatMap((p) => (ids.has(p.key) ? [ids.get(p.key)!] : [])))
  if (order.length > 0) await client.setPhotoOrder(trailId, order).catch(() => failed++)
  const cover = draft.coverKey ? ids.get(draft.coverKey) : undefined
  if (cover) await client.setTrailCover(trailId, cover).catch(() => failed++)
  return failed
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.white },
  pressed: { opacity: 0.7 },
  bar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingTop: 6, paddingBottom: 14 },
  cancel: { fontFamily: fonts.regular, fontSize: 17, color: colors.ink },
  post: { height: 40, paddingHorizontal: 20, borderRadius: 20, backgroundColor: colors.crumbStrong, alignItems: 'center', justifyContent: 'center' },
  postOff: { backgroundColor: colors.sand },
  postText: { fontFamily: fonts.semibold, fontSize: 16, color: colors.white },
  postTextOff: { color: colors.muted },
  head: { paddingHorizontal: 20, paddingBottom: 16, gap: 6 },
  heading: { fontFamily: display.semibold, fontSize: 23, lineHeight: 28, letterSpacing: display.tracking(23), color: colors.ink },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  meta: { flex: 1, fontFamily: fonts.regular, fontSize: 15, lineHeight: 20, color: colors.ink2 },
  options: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  optionsText: { fontFamily: fonts.semibold, fontSize: 15, lineHeight: 20, color: colors.ink },
  remixing: { fontFamily: fonts.regular, fontSize: 14, lineHeight: 19, color: colors.ink2 },
  error: { fontFamily: fonts.regular, fontSize: 14, lineHeight: 19, color: colors.crumbDeep },
  mapBox: { marginHorizontal: 20, marginBottom: 8, borderRadius: 16, overflow: 'hidden' },
  map: { height: 180 },
  tip: { marginHorizontal: 20, marginBottom: 8, minHeight: 40, paddingHorizontal: 14, borderRadius: 12, backgroundColor: colors.crumbTint, flexDirection: 'row', alignItems: 'center', gap: 12 },
  tipText: { flex: 1, fontFamily: fonts.regular, fontSize: 14, lineHeight: 19, color: colors.ink },
  tipAction: { fontFamily: fonts.semibold, fontSize: 14, color: colors.crumbStrong },
  list: { paddingBottom: 20 },
  next: { paddingHorizontal: 20, paddingTop: 22, gap: 6 },
  nextTitle: { fontFamily: fonts.semibold, fontSize: 14, lineHeight: 19, color: colors.ink2 },
  footer: { paddingHorizontal: 20, paddingTop: 10, backgroundColor: colors.white },
  search: { height: 50, borderRadius: 25, backgroundColor: colors.sand, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 18 },
  searchText: { fontFamily: fonts.regular, fontSize: 17, color: colors.muted },
  full: { fontFamily: fonts.regular, fontSize: 15, lineHeight: 20, color: colors.ink2, paddingVertical: 10 },
  close: { position: 'absolute', left: 16, width: 44, height: 44, borderRadius: 12, backgroundColor: colors.white, alignItems: 'center', justifyContent: 'center', ...floatShadow },
})
