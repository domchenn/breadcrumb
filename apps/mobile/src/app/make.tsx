/**
 * Make a trail (the + in the tab bar), or edit one of yours (/make?id=…), as on the
 * prototype Make board. Full-screen Apple map: search above to add a place (before you
 * type, the list suggests Apple's cafés, parks, museums… near the middle of the map); the
 * map shows only your stops, numbered (owner, 2026-12-02: no + pins). Tap one to take it off.
 * Each stop in the sheet has a photo button: your own photos of the place (up to 4),
 * uploaded to the trail at that stop right after it's saved. With photos, it opens them
 * (StopPhotosSheet: see them large, remove, choose which is first, add more). The "New itinerary" sheet lists the stops in order with Apple's real
 * walking time between them (never straight lines), move up and remove. Next opens the
 * finish sheet (category guessed from the stops, who can see it, more options; no name,
 * description or to-dos to write, owner 2026-12-28: the heading is made by outingLabel;
 * Save draft / Publish), then a "Your itinerary is live" screen. Same data and rules as
 * before (features/make/draft.ts, POST / PUT /v1/trails).
 */
import { Fragment, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { ActivityIndicator, Alert, Image, Keyboard, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import Animated, { FadeIn, FadeInDown, FadeOut, LinearTransition } from 'react-native-reanimated'
import MapView, { Polyline, type Region } from 'react-native-maps'
import { ChevronUp, ImagePlus, MapPin, Check, Plus, Search, X } from 'lucide-react-native'
import { AppText } from '@/components/AppText'
import { StateView } from '@/components/StateView'
import { DetailsSheet } from '@/features/make/DetailsSheet'
import {
  MAX_STOPS,
  draftFromTrail,
  editLosses,
  emptyDraft,
  plannedMinutes,
  stopKey,
  toSavePayload,
  type StopDraft,
  type TrailDraft,
} from '@/features/make/draft'
import { FinishSheet } from '@/features/make/FinishSheet'
import { MadeScreen, type Made } from '@/features/make/MadeScreen'
import { PlaceMarker } from '@/features/make/PlaceMarker'
import { StopPhotosSheet } from '@/features/make/StopPhotosSheet'
import { guessCategory, kindLabel } from '@/features/make/placeKinds'
import { useNearbyPlaces } from '@/features/make/useNearbyPlaces'
import { usePlaceSearch, type SearchRow } from '@/features/make/usePlaceSearch'
import { LEG_ICONS } from '@/features/trail/TrailStops'
import { choosePhotoSource } from '@/components/PhotoStrip'
import { refreshCardPhotos } from '@/features/explore/FeedCard'
import { pickPhotos } from '@/features/trail/useTrailPhotos'
import { api } from '@/lib/api'
import { tapLight, tapSuccess } from '@/lib/haptics'
import { useSession } from '@/lib/session'
import { formatMinutes, TRAVEL_LABELS, outingLabel } from '@/lib/trailFormat'
import { routeMinutes, useStopRoutes } from '@/lib/travelRoutes'
import { colors, fonts, text } from '@/theme/tokens'

type Editing = {
  id: string
  status: 'draft' | 'published' | 'archived'
  losses: string | null
  /** Your photos already on the trail when editing started, and its thumbnail then. */
  savedPhotoIds: string[]
  coverPhotoId: string | null
}
type Load = { status: 'loading' } | { status: 'ready'; draft: TrailDraft; editing: Editing | null } | { status: 'error'; message: string }

/** Beacon Hill and Back Bay, zoomed in enough for the + places. */
const BOSTON: Region = { latitude: 42.354, longitude: -71.072, latitudeDelta: 0.022, longitudeDelta: 0.022 }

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
      editing: { id, status: trail.status, losses: editLosses(trail), savedPhotoIds: mine.map((p) => p.id), coverPhotoId: cover },
    }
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
  if (!id) return <TrailMaker key={key} initial={emptyDraft()} editing={null} />
  const current = load?.key === key ? load.value : { status: 'loading' as const }
  if (current.status === 'loading') return <Closable><StateView kind="loading" /></Closable>
  if (current.status === 'error') return <Closable><StateView kind="message" title="Can’t edit this itinerary" body={current.message} /></Closable>
  return <TrailMaker key={key} initial={current.draft} editing={current.editing} />
}

/** A full-screen state with the board's round close button, since Make has no header. */
function Closable({ children }: { children: ReactNode }) {
  const router = useRouter()
  const insets = useSafeAreaInsets()
  return (
    <View style={styles.flex}>
      {children}
      <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={() => router.back()} style={[styles.glass, styles.close, styles.closeFloating, { top: insets.top + 8 }]}>
        <X size={18} strokeWidth={2.4} color={colors.ink} />
      </Pressable>
    </View>
  )
}

/** Identifies a place across Apple's answers and your stops. */
const placeId = (p: { placeName?: string; name?: string; latitude: number | null; longitude: number | null }) =>
  p.latitude === null || p.longitude === null ? null : `${p.placeName ?? p.name}|${p.latitude.toFixed(5)}|${p.longitude.toFixed(5)}`

/** A region that fits the stops (for editing), or Boston. */
function regionFor(stops: StopDraft[]): Region {
  const pts = stops.filter((s) => s.latitude !== null && s.longitude !== null)
  if (pts.length === 0) return BOSTON
  const lats = pts.map((s) => s.latitude!)
  const lngs = pts.map((s) => s.longitude!)
  const span = (a: number[]) => Math.max(0.012, (Math.max(...a) - Math.min(...a)) * 1.8)
  return {
    latitude: (Math.max(...lats) + Math.min(...lats)) / 2 - span(lats) * 0.15, // room for the sheet
    longitude: (Math.max(...lngs) + Math.min(...lngs)) / 2,
    latitudeDelta: span(lats),
    longitudeDelta: span(lngs),
  }
}

/** The heading the itinerary's page will show (outingLabel), also saved as its name. */
const draftHeading = (draft: TrailDraft, minutes: number | null) =>
  outingLabel(minutes, draft.stops[0]?.neighborhood ?? null, draft.stops.length).slice(0, 120)

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`

function TrailMaker({ initial, editing }: { initial: TrailDraft; editing: Editing | null }) {
  const router = useRouter()
  const insets = useSafeAreaInsets()
  const map = useRef<MapView>(null)
  const [draft, setDraft] = useState(initial)
  const [region, setRegion] = useState<Region>(() => regionFor(initial.stops))
  const [query, setQuery] = useState('')
  const [focused, setFocused] = useState(false)
  const [step, setStep] = useState<'stops' | 'finish' | 'made'>('stops')
  const [detailsOpen, setDetailsOpen] = useState(false)
  const [busy, setBusy] = useState<'draft' | 'published' | 'unpublish' | 'delete' | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [made, setMade] = useState<Made | null>(null)
  /** The stop (key) whose photos are open in StopPhotosSheet. */
  const [photoStop, setPhotoStop] = useState<string | null>(null)
  /** The search row being looked up after a tap. */
  const [resolving, setResolving] = useState<string | null>(null)
  const nearby = useNearbyPlaces(region)
  const search = usePlaceSearch(query, region)
  const trimmed = query.trim()

  // Real routes between the stops (Apple), keyed by the stop they arrive at.
  const routes = useStopRoutes(
    draft.stops.map((s, i) => ({ id: s.key, latitude: s.latitude, longitude: s.longitude, travelModeToStop: i === 0 ? null : s.travelMode })),
  )
  const legs = draft.stops.slice(1).map((s) => ({ mode: s.travelMode, route: routes[s.key] }))
  // Walking time only when every leg is walked and Apple has routed it; otherwise we don't know.
  const walkMinutes =
    legs.length > 0 && legs.every((l) => l.mode === 'walk' && l.route)
      ? legs.reduce((n, l) => n + Math.max(1, Math.ceil(l.route!.seconds / 60)), 0)
      : null
  const minutes = plannedMinutes(draft.stops.length, walkMinutes)
  const count = draft.stops.length
  const summary =
    count === 0
      ? 'No stops yet'
      : count === 1
        ? '1 stop'
        : [plural(count, 'stop'), walkMinutes !== null ? `${walkMinutes} min walking` : null, minutes ? `about ${formatMinutes(minutes)}` : null]
            .filter(Boolean)
            .join(' · ')

  const guessedCategory = guessCategory(draft.stops)
  const category = draft.category ?? guessedCategory
  // Nobody names an itinerary: its heading is made from its length and where it starts, and
  // follows the stops as they change. A name someone typed on an older one is kept.
  const typedName = initial.title.trim() !== '' && initial.title !== draftHeading(initial, initial.durationMinutes)
  const heading = typedName ? initial.title : draftHeading(draft, minutes)

  const added = useMemo(() => new Map(draft.stops.map((s, i) => [placeId(s), i] as const).filter(([k]) => k !== null)), [draft.stops])

  const update = (patch: Partial<TrailDraft>) => setDraft((d) => ({ ...d, ...patch }))
  const updateStop = (index: number, patch: Partial<StopDraft>) =>
    setDraft((d) => ({ ...d, stops: d.stops.map((s, i) => (i === index ? { ...s, ...patch } : s)) }))
  const moveUp = (index: number) =>
    setDraft((d) => {
      if (index === 0) return d
      const stops = [...d.stops]
      ;[stops[index - 1], stops[index]] = [stops[index]!, stops[index - 1]!]
      return { ...d, stops }
    })
  const removeAt = (index: number) => setDraft((d) => ({ ...d, stops: d.stops.filter((_, i) => i !== index) }))

  function addPlace(place: { name: string; address?: string; latitude?: number; longitude?: number; neighborhood?: string | null; kind?: string | null }) {
    if (draft.stops.length >= MAX_STOPS) {
      Alert.alert(`${MAX_STOPS} stops is the most`, 'Take one off to add another.')
      return
    }
    tapLight()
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
          kind: place.kind ?? null,
          estimatedCost: null,
          travelMode: 'walk',
          crumb: '',
          photos: [],
        },
      ],
    }))
    setQuery('')
    // Bring a searched place into view if it's off the map.
    if (place.latitude !== undefined && place.longitude !== undefined) {
      const off = Math.abs(place.latitude - region.latitude) > region.latitudeDelta / 2 || Math.abs(place.longitude - region.longitude) > region.longitudeDelta / 2
      if (off) map.current?.animateToRegion({ ...region, latitude: place.latitude, longitude: place.longitude }, 350)
    }
  }

  function blur() {
    Keyboard.dismiss()
    setFocused(false)
  }

  function cancel() {
    const changed = draft !== initial
    if (!changed || step === 'made') return router.back()
    Alert.alert(editing ? 'Discard your changes?' : 'Discard this itinerary?', undefined, [
      { text: 'Keep editing', style: 'cancel' },
      { text: 'Discard', style: 'destructive', onPress: () => router.back() },
    ])
  }

  const isEditing = editing !== null
  const published = editing?.status === 'published'

  async function save(status: 'draft' | 'published') {
    if (!api) return
    if (status === 'published' && !category) return setError('Pick a category first.')
    if (status === 'published' && category === 'other' && draft.customCategory.trim() === '') return setError('Name your category first.')
    setBusy(status)
    setError(null)
    try {
      const body = toSavePayload({ ...draft, title: heading, category, durationMinutes: minutes }, status)
      const saved = isEditing ? await api.updateTrail(editing.id, body) : await api.createTrail(body)
      const failed = await syncStopPhotos(saved.id, draft, editing?.savedPhotoIds ?? [])
      // Cards across the app show the new thumbnail and photos straight away.
      refreshCardPhotos(saved.id)
      if (failed > 0) Alert.alert('Some photo changes didn’t save', 'Your itinerary is saved. Open it again to check its photos.')
      tapSuccess()
      setMade({ id: saved.id, status, visibility: draft.visibility, updated: published && status === 'published' })
      setStep('made')
    } catch (err) {
      // save_trail()'s own messages (e.g. "Add at least 2 stops") come through the API.
      setError(err instanceof Error && err.message ? err.message : 'Couldn’t save. Check your connection and try again.')
    } finally {
      setBusy(null)
    }
  }

  /** Adds a photo to a stop: camera or library, shrunk to a clean JPEG on the phone. */
  function addStopPhoto(index: number) {
    choosePhotoSource(async (source) => {
      const room = MAX_STOP_PHOTOS - (draft.stops[index]?.photos.length ?? 0)
      if (room <= 0) return
      const uris = await pickPhotos(source, room).catch(() => [] as string[])
      if (uris === 'denied') {
        Alert.alert(source === 'camera' ? 'Camera is off' : 'Photos are off', `Allow ${source === 'camera' ? 'camera' : 'photo'} access in Settings to add photos.`)
        return
      }
      const added = uris.map((uri) => ({ key: `new:${stopKey()}`, uri, savedId: null }))
      if (added.length > 0) {
        setDraft((d) => ({ ...d, stops: d.stops.map((s, i) => (i === index ? { ...s, photos: [...s.photos, ...added].slice(0, MAX_STOP_PHOTOS) } : s)) }))
      }
    }, draft.stops[index]?.placeName)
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
      setDetailsOpen(false)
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
            setDetailsOpen(false)
            router.dismissAll()
          } catch {
            Alert.alert('Couldn’t delete the trail', 'Check your connection and try again.')
            setBusy(null)
          }
        },
      },
    ])
  }

  // The list under the search box: what's around the map's middle, or what you typed.
  const center = { latitude: region.latitude, longitude: region.longitude }
  const listed: SearchRow[] =
    trimmed.length >= 2
      ? (search.rows ?? [])
      : [...nearby]
          .sort((a, b) => dist(a, center) - dist(b, center))
          .map((p) => ({ key: placeId(p)!, title: p.name, subtitle: [kindLabel(p.kind), p.neighborhood].filter(Boolean).join(' · ') || p.address, place: p }))
  /** The stop a row already is (same place, or same name for a suggestion not yet looked up). */
  const stopIndexOf = (row: SearchRow) => {
    const i = row.place ? added.get(placeId(row.place)) : undefined
    return i ?? draft.stops.findIndex((st) => st.placeName === row.title)
  }

  async function pick(row: SearchRow) {
    const i = stopIndexOf(row)
    if (i >= 0) {
      tapLight()
      return removeAt(i)
    }
    setResolving(row.key)
    const place = await search.resolve(row)
    setResolving(null)
    if (place) addPlace(place)
    else Alert.alert('Couldn’t find that place', 'Try another result, or add it as your own place.')
  }
  const can = count >= 2

  return (
    <View style={styles.flex}>
      <MapView
        ref={map}
        style={StyleSheet.absoluteFill}
        initialRegion={region}
        onRegionChangeComplete={setRegion}
        onPress={blur}
        showsUserLocation
        showsPointsOfInterests={false}
        showsCompass={false}
        pitchEnabled={false}
        toolbarEnabled={false}
      >
        {draft.stops.map((s) => {
          const route = routes[s.key]
          return route ? (
            <Fragment key={`route-${s.key}`}>
              <Polyline coordinates={route.coordinates} strokeColor={colors.white} strokeWidth={8} lineCap="round" lineJoin="round" />
              <Polyline coordinates={route.coordinates} strokeColor={colors.crumb} strokeWidth={4} lineCap="round" lineJoin="round" lineDashPattern={[0, 8]} />
            </Fragment>
          ) : null
        })}
        {draft.stops.map((s, i) =>
          s.latitude !== null && s.longitude !== null ? (
            <PlaceMarker key={`${placeId(s)}-${i + 1}`} name={s.placeName} latitude={s.latitude} longitude={s.longitude} number={i + 1} onPress={() => removeAt(i)} />
          ) : null,
        )}
      </MapView>

      <View style={[styles.top, { top: insets.top + 8 }]}>
        <View style={styles.searchRow}>
          <Pressable accessibilityRole="button" accessibilityLabel="Cancel" onPress={cancel} style={[styles.glass, styles.close]}>
            <X size={18} strokeWidth={2.4} color={colors.ink} />
          </Pressable>
          <View style={[styles.glass, styles.search]}>
            <Search size={19} strokeWidth={2} color={colors.ink2} />
            <TextInput
              value={query}
              onChangeText={setQuery}
              onFocus={() => setFocused(true)}
              placeholder="Add a place"
              placeholderTextColor={colors.muted}
              accessibilityLabel="Search for a place to add"
              returnKeyType="search"
              autoCorrect={false}
              clearButtonMode="while-editing"
              style={styles.searchInput}
            />
          </View>
        </View>

        {focused ? (
          <Animated.View entering={FadeInDown.duration(200)} exiting={FadeOut.duration(150)} style={styles.results}>
            <ScrollView keyboardShouldPersistTaps="handled" style={styles.resultsScroll}>
              <AppText style={styles.resultsTitle}>{trimmed.length >= 2 ? 'RESULTS' : 'NEARBY'}</AppText>
              {listed.map((row) => {
                const i = stopIndexOf(row)
                return (
                  <Pressable
                    key={row.key}
                    accessibilityRole="button"
                    accessibilityLabel={`${i >= 0 ? 'Remove' : 'Add'} ${row.title}`}
                    disabled={resolving !== null}
                    onPress={() => void pick(row)}
                    style={({ pressed }) => [styles.result, pressed && styles.pressed]}
                  >
                    <View style={styles.resultIcon}>
                      <MapPin size={18} strokeWidth={2} color={colors.muted} />
                    </View>
                    <View style={styles.resultText}>
                      <AppText style={styles.resultName} numberOfLines={1}>
                        {row.title}
                      </AppText>
                      {row.subtitle ? (
                        <AppText style={styles.resultMeta} numberOfLines={1}>
                          {row.subtitle}
                        </AppText>
                      ) : null}
                    </View>
                    {resolving === row.key ? (
                      <ActivityIndicator color={colors.muted} style={styles.toggle} />
                    ) : (
                      <View style={[styles.toggle, i >= 0 && styles.toggleOn]}>
                        {i >= 0 ? <Check size={15} strokeWidth={3} color={colors.white} /> : <Plus size={12} strokeWidth={3} color={colors.ink} />}
                      </View>
                    )}
                  </Pressable>
                )
              })}
              {search.searching ? <ActivityIndicator color={colors.muted} style={styles.spinner} /> : null}
              {trimmed.length >= 2 && !search.searching && listed.length === 0 ? (
                <AppText style={styles.noResults}>No places match “{trimmed}”.</AppText>
              ) : null}
              {trimmed.length < 2 && listed.length === 0 ? (
                <AppText style={styles.noResults}>
                  {region.latitudeDelta > 0.05 ? 'Zoom in on the map to see places nearby, or type a name.' : 'Type a place, café or park.'}
                </AppText>
              ) : null}
              {trimmed.length >= 2 ? (
                <Pressable accessibilityRole="button" onPress={() => addPlace({ name: trimmed })} style={({ pressed }) => [styles.result, pressed && styles.pressed]}>
                  <View style={styles.resultIcon}>
                    <Plus size={16} strokeWidth={2.4} color={colors.muted} />
                  </View>
                  <View style={styles.resultText}>
                    <AppText style={styles.resultName} numberOfLines={1}>
                      Add “{trimmed}” as your own place
                    </AppText>
                    <AppText style={styles.resultMeta}>No address or map pin</AppText>
                  </View>
                </Pressable>
              ) : null}
            </ScrollView>
          </Animated.View>
        ) : null}
      </View>

      <View style={[styles.sheet, { paddingBottom: insets.bottom + 12 }]} accessibilityLabel="Your stops">
        <View style={styles.handle} />
        <View style={styles.sheetHead}>
          <AppText style={styles.sheetTitle} accessibilityRole="header">
            {isEditing ? 'Edit itinerary' : 'New itinerary'}
          </AppText>
          <AppText style={styles.sheetSummary} numberOfLines={1}>
            {summary}
          </AppText>
        </View>
        {count === 0 ? (
          <AppText style={styles.empty}>Search above for a place to add. Add them in the order you’d walk.</AppText>
        ) : null}
        <ScrollView style={styles.list} keyboardShouldPersistTaps="handled">
          {draft.stops.map((s, i) => {
            const next = draft.stops[i + 1]
            const route = next ? routes[next.key] : undefined
            const LegIcon = next ? LEG_ICONS[next.travelMode] : null
            const leg = !next ? null : route && next.travelMode === 'walk' ? routeMinutes(route, 'walk') : next.travelMode !== 'walk' ? TRAVEL_LABELS[next.travelMode] : null
            const line = [kindLabel(s.kind), s.neighborhood].filter(Boolean).join(' · ') || s.address || (s.latitude === null ? 'Your own place' : '')
            return (
              <Animated.View key={s.key} entering={FadeIn.duration(250)} layout={LinearTransition.duration(220)}>
                <View style={styles.stop}>
                  <View style={styles.stopNumber}>
                    <AppText style={styles.stopNumberText}>{i + 1}</AppText>
                  </View>
                  <View style={styles.resultText}>
                    <AppText style={styles.stopName} numberOfLines={1}>
                      {s.placeName}
                    </AppText>
                    {line ? (
                      <AppText style={styles.resultMeta} numberOfLines={1}>
                        {line}
                      </AppText>
                    ) : null}
                  </View>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={s.photos.length > 0 ? `${s.photos.length} photos for ${s.placeName}. See and edit them` : `Add a photo of ${s.placeName}`}
                    // With photos, open them (see, remove, choose the first); without, add one.
                    onPress={() => (s.photos.length > 0 ? setPhotoStop(s.key) : addStopPhoto(i))}
                    hitSlop={4}
                    style={styles.iconButton}
                  >
                    {s.photos[0] ? (
                      <View>
                        <Image source={{ uri: s.photos[0].uri }} style={styles.stopThumb} accessibilityIgnoresInvertColors />
                        {s.photos.length > 1 ? (
                          <View style={styles.thumbCount}>
                            <AppText style={styles.thumbCountText}>{s.photos.length}</AppText>
                          </View>
                        ) : null}
                      </View>
                    ) : (
                      <ImagePlus size={18} strokeWidth={2.1} color={colors.ink2} />
                    )}
                  </Pressable>
                  <Pressable accessibilityRole="button" accessibilityLabel="Move up" disabled={i === 0} onPress={() => moveUp(i)} hitSlop={4} style={styles.iconButton}>
                    <ChevronUp size={17} strokeWidth={2.4} color={i === 0 ? colors.lineStrong : colors.ink2} />
                  </Pressable>
                  <Pressable accessibilityRole="button" accessibilityLabel={`Remove ${s.placeName}`} onPress={() => removeAt(i)} hitSlop={4} style={[styles.iconButton, styles.remove]}>
                    <X size={14} strokeWidth={2.6} color={colors.ink2} />
                  </Pressable>
                </View>
                {leg && LegIcon ? (
                  <View style={styles.leg}>
                    <LegIcon size={13} strokeWidth={2} color={colors.muted} />
                    <AppText style={styles.legText}>{leg}</AppText>
                  </View>
                ) : null}
              </Animated.View>
            )
          })}
        </ScrollView>
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ disabled: !can }}
          onPress={() => {
            if (!can) return
            tapLight()
            blur()
            setError(null)
            setStep('finish')
          }}
          style={[styles.next, can && styles.nextOn]}
        >
          <AppText style={[styles.nextText, can && styles.nextTextOn]}>
            {count === 0 ? 'Add at least 2 places' : count === 1 ? 'Add one more place' : 'Next'}
          </AppText>
        </Pressable>
      </View>

      {step === 'finish' ? (
        <FinishSheet
          draft={draft}
          heading={heading}
          category={category}
          summary={summary}
          published={published}
          busy={busy === 'draft' || busy === 'published' ? busy : null}
          error={error}
          onCategory={(c) => update({ category: c })}
          onCustomCategory={(customCategory) => update({ customCategory })}
          onVisibility={(visibility) => update({ visibility })}
          onDetails={() => setDetailsOpen(true)}
          onSaveDraft={() => confirmSave('draft')}
          onPublish={() => confirmSave('published')}
          onBack={() => setStep('stops')}
        />
      ) : null}

      {step === 'made' && made ? (
        <MadeScreen
          made={made}
          name={heading}
          summary={summary}
          onMyTrails={() => {
            router.back()
            router.navigate('/saved')
          }}
          onDone={() => router.back()}
        />
      ) : null}

      {(() => {
        const index = draft.stops.findIndex((st) => st.key === photoStop)
        const stop = draft.stops[index]
        return (
          <StopPhotosSheet
            open={stop !== undefined}
            placeName={stop?.placeName ?? ''}
            photos={stop?.photos ?? []}
            max={MAX_STOP_PHOTOS}
            coverKey={draft.coverKey}
            onCover={(coverKey) => update({ coverKey })}
            onChange={(photos) => updateStop(index, { photos })}
            onAdd={() => addStopPhoto(index)}
            onClose={() => setPhotoStop(null)}
          />
        )
      })()}

      <DetailsSheet
        open={detailsOpen}
        draft={draft}
        initial={initial}
        editing={editing?.status ?? null}
        busy={busy !== null}
        onClose={() => setDetailsOpen(false)}
        onDescription={(description) => update({ description })}
        onStop={updateStop}
        onCost={(cost) => update({ cost })}
        onAddPhoto={addStopPhoto}
        onUnpublish={() => void unpublish()}
        onDelete={confirmDelete}
      />
    </View>
  )
}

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

/** Rough distance for sorting (degrees; fine across a few blocks). */
const dist = (a: { latitude: number; longitude: number }, b: { latitude: number; longitude: number }) =>
  (a.latitude - b.latitude) ** 2 + ((a.longitude - b.longitude) * 0.74) ** 2

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.sand },
  glass: {
    backgroundColor: 'rgba(250,249,246,0.94)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.85)',
    shadowColor: colors.ink,
    shadowOpacity: 0.14,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 8 },
  },
  close: { width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center' },
  closeFloating: { position: 'absolute', left: 12 },
  top: { position: 'absolute', left: 12, right: 12, gap: 8, zIndex: 5 },
  searchRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  search: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10, height: 46, paddingHorizontal: 14, borderRadius: 999 },
  searchInput: { flex: 1, fontFamily: fonts.regular, fontSize: text.md, color: colors.ink },
  results: {
    borderRadius: 18,
    backgroundColor: colors.white,
    shadowColor: colors.ink,
    shadowOpacity: 0.18,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 12 },
  },
  resultsScroll: { maxHeight: 360, paddingVertical: 6 },
  resultsTitle: { paddingHorizontal: 14, paddingTop: 8, paddingBottom: 4, fontFamily: fonts.bold, fontSize: text.xs, letterSpacing: 0.5, color: colors.muted },
  result: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 10 },
  pressed: { backgroundColor: colors.paper },
  resultIcon: { width: 40, height: 40, borderRadius: 10, backgroundColor: colors.sand, alignItems: 'center', justifyContent: 'center' },
  resultText: { flex: 1, minWidth: 0, gap: 2 },
  resultName: { fontFamily: fonts.semibold, fontSize: text.base, color: colors.ink },
  resultMeta: { fontFamily: fonts.regular, fontSize: text.sm, color: colors.muted },
  toggle: { width: 30, height: 30, borderRadius: 15, backgroundColor: colors.sand, alignItems: 'center', justifyContent: 'center' },
  toggleOn: { backgroundColor: colors.ink },
  spinner: { paddingVertical: 12 },
  noResults: { paddingHorizontal: 14, paddingTop: 12, paddingBottom: 14, fontFamily: fonts.regular, fontSize: 14, color: colors.ink2 },
  sheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 4,
    backgroundColor: colors.white,
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    paddingTop: 8,
    paddingHorizontal: 18,
    gap: 10,
    shadowColor: colors.ink,
    shadowOpacity: 0.14,
    shadowRadius: 17,
    shadowOffset: { width: 0, height: -10 },
  },
  handle: { alignSelf: 'center', width: 40, height: 5, borderRadius: 5, backgroundColor: colors.lineStrong },
  sheetHead: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 12 },
  sheetTitle: { fontFamily: fonts.extrabold, fontSize: 20, letterSpacing: -0.4, color: colors.ink },
  sheetSummary: { flexShrink: 1, fontFamily: fonts.semibold, fontSize: text.sm, color: colors.muted },
  empty: { paddingTop: 6, paddingBottom: 4, fontFamily: fonts.regular, fontSize: text.base, lineHeight: 22, color: colors.ink2 },
  list: { maxHeight: 236, flexGrow: 0 },
  stop: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 6 },
  stopNumber: { width: 26, height: 26, borderRadius: 13, borderWidth: 2.5, borderColor: colors.crumb, alignItems: 'center', justifyContent: 'center' },
  stopNumberText: { fontFamily: fonts.extrabold, fontSize: text.xs, color: colors.ink },
  stopName: { fontFamily: fonts.bold, fontSize: text.md, color: colors.ink },
  iconButton: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  remove: { backgroundColor: colors.sand },
  stopThumb: { width: 30, height: 30, borderRadius: 8, backgroundColor: colors.sand },
  thumbCount: {
    position: 'absolute',
    right: -5,
    top: -5,
    minWidth: 16,
    height: 16,
    paddingHorizontal: 3,
    borderRadius: 8,
    backgroundColor: colors.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  thumbCountText: { fontFamily: fonts.bold, fontSize: 10, color: colors.white },
  leg: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingLeft: 38, paddingVertical: 2 },
  legText: { fontFamily: fonts.semibold, fontSize: text.xs, color: colors.muted },
  next: { height: 54, borderRadius: 999, backgroundColor: colors.line, alignItems: 'center', justifyContent: 'center' },
  nextOn: { backgroundColor: colors.ink },
  nextText: { fontFamily: fonts.bold, fontSize: text.lg, color: colors.muted },
  nextTextOn: { color: colors.white },
})
