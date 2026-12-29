/**
 * Make a trail's data, the same as the website's (apps/web/src/features/make/draft.ts
 * and edit-trail.ts; keep them in step): what a trail-in-progress looks like, the
 * "Ready to publish" checklist (a name, a category, 2–8 stops), the suggested cost and
 * time (the app also counts real walking time: plannedMinutes), the JSON save_trail() takes,
 * turning an existing trail into a draft for editing (with what saving from the editor
 * would drop), and someone else's into a draft to remix. No React here.
 */
import type { Category, SaveTrailBody, StopLibrary, TrailDetail, TrailVisibility, TravelMode } from '@breadcrumb/contracts'

export const MIN_STOPS = 2
export const MAX_STOPS = 8
/** Longest custom category name (matches the database). */
export const MAX_CUSTOM_CATEGORY = 30

export const CATEGORY_OPTIONS: { value: Category; label: string }[] = [
  { value: 'food_drink', label: 'Food & drink' },
  { value: 'outdoors', label: 'Outdoors' },
  { value: 'arts_culture', label: 'Arts & culture' },
  { value: 'shopping', label: 'Shopping' },
  { value: 'attractions', label: 'Sights' },
  { value: 'affordable', label: 'Budget' },
  { value: 'other', label: 'Custom' },
]

export const TRAVEL_OPTIONS: { value: TravelMode; label: string }[] = [
  { value: 'walk', label: 'Walk' },
  { value: 'train', label: 'T' },
  { value: 'bus', label: 'Bus' },
  { value: 'bike', label: 'Bike' },
  { value: 'ferry', label: 'Ferry' },
  { value: 'drive', label: 'Drive' },
]

export const VISIBILITY_OPTIONS: { value: TrailVisibility; label: string; hint: string }[] = [
  { value: 'public', label: 'Everyone', hint: 'Anyone on Breadcrumb can find it.' },
  { value: 'friends', label: 'Friends', hint: 'Only people you follow who follow you back.' },
  { value: 'close_friends', label: 'Close friends', hint: 'Only friends on your close friends list.' },
]

export type StopDraft = {
  /** Local id for lists and reordering (not a database id). */
  key: string
  /** Set when the stop came from the curated place library (kept when editing). */
  experienceId: string | null
  placeName: string
  address: string
  latitude: number | null
  longitude: number | null
  neighborhood: string | null
  /** Apple's kind of place ("Cafe", "Park"…) when it came from the map or search; app only, not saved. */
  kind: string | null
  estimatedCost: number | null
  /** How to get here from the previous stop (ignored for the first stop). */
  travelMode: TravelMode
  /** The small task at this stop ('' = none). */
  crumb: string
  /** Your photos for this stop, in order (first is shown first): new ones on the phone, or ones already saved (app only). */
  photos: StopPhoto[]
}

/** A stop photo in the editor: new (`savedId` null, a small clean JPEG on the phone, uploaded after saving) or already on the trail. */
export type StopPhoto = { key: string; uri: string; savedId: string | null }

export type TrailDraft = {
  title: string
  description: string
  category: Category | null
  customCategory: string
  /** Minutes; null = use the suggestion. */
  durationMinutes: number | null
  /** Dollars per person; null = the stops' known costs added up (suggestedCost). */
  cost: number | null
  /** The photo (StopPhoto.key) picked as the trail's thumbnail; null = leave it as it is. App only. */
  coverKey: string | null
  communityId: string | null
  visibility: TrailVisibility
  stops: StopDraft[]
}

export const emptyDraft = (): TrailDraft => ({
  title: '',
  description: '',
  category: null,
  customCategory: '',
  durationMinutes: null,
  cost: null,
  coverKey: null,
  communityId: null,
  visibility: 'public',
  stops: [],
})

let nextKey = 0
/** A fresh local key for a new stop. */
export const stopKey = () => `new-${Date.now()}-${nextKey++}`

/** Sum of the stops' known costs, or null if none are known. */
export function suggestedCost(stops: StopDraft[]): number | null {
  const known = stops.map((s) => s.estimatedCost).filter((c): c is number => c !== null)
  return known.length ? known.reduce((a, b) => a + b, 0) : null
}

/** About 45 min per stop, rounded to 30 min; the user can change it. */
export function suggestedMinutes(stopCount: number): number | null {
  if (stopCount === 0) return null
  return Math.max(30, Math.round((stopCount * 45) / 30) * 30)
}

/**
 * The time a trail takes when the walking between stops is known (Apple's routes): the
 * walking plus about 25 min at each stop, rounded to 30 min. Otherwise suggestedMinutes.
 */
export function plannedMinutes(stopCount: number, walkMinutes: number | null): number | null {
  if (stopCount === 0) return null
  if (walkMinutes === null) return suggestedMinutes(stopCount)
  return Math.max(30, Math.round((walkMinutes + stopCount * 25) / 30) * 30)
}

export type ChecklistItem = { key: 'basics' | 'stops'; label: string; done: boolean }

/** The "Ready to publish" list; publishing is allowed when every item is done. Crumbs are optional. */
export function publishChecklist(draft: TrailDraft): ChecklistItem[] {
  return [
    {
      key: 'basics',
      label: 'A name and a category',
      done:
        draft.title.trim() !== '' &&
        draft.category !== null &&
        (draft.category !== 'other' || draft.customCategory.trim() !== ''),
    },
    { key: 'stops', label: `${MIN_STOPS} to ${MAX_STOPS} stops`, done: draft.stops.length >= MIN_STOPS && draft.stops.length <= MAX_STOPS },
  ]
}

export const canPublish = (draft: TrailDraft) => publishChecklist(draft).every((item) => item.done)

/** The JSON body for POST / PUT /v1/trails (save_trail()). */
export function toSavePayload(draft: TrailDraft, status: 'draft' | 'published'): SaveTrailBody {
  return {
    title: draft.title.trim(),
    description: draft.description.trim() || null,
    category: draft.category,
    custom_category: draft.category === 'other' ? draft.customCategory.trim() || null : null,
    // Trails are go-anytime: saving clears any date an old trail had.
    scheduled_at: null,
    status,
    estimated_cost: draft.cost ?? suggestedCost(draft.stops),
    estimated_duration_minutes: draft.durationMinutes ?? suggestedMinutes(draft.stops.length),
    neighborhood: draft.stops[0]?.neighborhood ?? null,
    community_id: draft.communityId,
    visibility: draft.visibility,
    stops: draft.stops.map((s, i) => ({
      experience_id: s.experienceId,
      place_name: s.placeName.trim(),
      address: s.address.trim() || null,
      latitude: s.latitude,
      longitude: s.longitude,
      travel_mode_to_stop: i === 0 ? null : s.travelMode,
      estimated_cost: s.estimatedCost,
      crumb: s.crumb.trim(),
    })),
  }
}

/** One of your trails as a draft to edit; `library` is GET /v1/trails/:id/stop-library. */
export function draftFromTrail(trail: TrailDetail, library: StopLibrary['stops']): TrailDraft {
  const links = new Map(library.map((s) => [s.stopId, s]))
  return {
    title: trail.title,
    description: trail.description ?? '',
    category: trail.category,
    customCategory: trail.customCategory ?? '',
    durationMinutes: trail.estimatedMinutes,
    cost: trail.estimatedCost,
    coverKey: null,
    communityId: trail.communityId,
    visibility: trail.visibility,
    stops: trail.stops.map((stop, i) => ({
      key: stop.id,
      experienceId: links.get(stop.id)?.experienceId ?? null,
      placeName: stop.placeName,
      address: stop.address ?? '',
      latitude: stop.latitude,
      longitude: stop.longitude,
      // save_trail takes the trail's neighborhood from the first stop; keep the current one.
      neighborhood: links.get(stop.id)?.neighborhood ?? (i === 0 ? trail.neighborhood : null),
      kind: null,
      estimatedCost: stop.estimatedCost,
      travelMode: stop.travelModeToStop ?? 'walk',
      crumb: stop.crumbs[0]?.label ?? '',
      photos: [],
    })),
  }
}

/**
 * Someone else's trail as the start of yours: their stops in order, with how you get
 * between them and the first note at each. Not their photos, name, description, cost or
 * who can see it: those are theirs, and the cost and heading follow the stops you keep.
 */
export function remixDraft(trail: TrailDetail, library: StopLibrary['stops']): TrailDraft {
  const theirs = draftFromTrail(trail, library)
  return {
    ...emptyDraft(),
    category: theirs.category,
    customCategory: theirs.customCategory,
    stops: theirs.stops.map((stop) => ({ ...stop, key: stopKey() })),
  }
}

/**
 * What saving from the editor would drop that the form can't hold (save_trail replaces
 * the stops with one crumb each): extra crumbs, crumbs between stops, and stop
 * descriptions, plans or notes. Shown before saving, never lost silently. Null if nothing.
 */
export function editLosses(trail: TrailDetail): string | null {
  const extra = trail.stops.reduce((n, s) => n + Math.max(0, s.crumbs.length - 1), 0)
  const between = trail.betweenStopCrumbs.length
  const details = trail.stops.filter((s) => s.description || s.plannedActivity || s.notes).length
  const parts = [
    extra > 0 ? `${extra} extra ${extra === 1 ? 'crumb' : 'crumbs'} at stops` : null,
    between > 0 ? `${between} ${between === 1 ? 'crumb' : 'crumbs'} between stops` : null,
    details > 0 ? `notes on ${details} ${details === 1 ? 'stop' : 'stops'}` : null,
  ].filter(Boolean)
  return parts.length > 0 ? `Saving here keeps one crumb per stop, so it would drop ${parts.join(', ')}. Edit on the website to keep them.` : null
}
