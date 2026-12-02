/**
 * My Trails data (redesign): one list of your trails from GET /v1/me/saved-trails (saved
 * and in progress, with the stop you're on from this phone), /v1/me/trails?status=
 * completed and your made trails, each tagged with which chip it belongs to, plus the
 * search the design describes: title, category, neighborhood or a stop name (the first
 * and last stops are all these lists carry), with the matching part marked.
 */
import type { Category, ProfileTrail, SavedTrail, TrailVisibility } from '@breadcrumb/contracts'
import { readSavedStop } from '@/features/trail/useActiveTrail'
import { api } from '@/lib/api'
import { categoryLabel } from '@/lib/trailFormat'

export type Kind = 'progress' | 'saved' | 'done' | 'made'

export const KINDS: { value: Kind; label: string }[] = [
  { value: 'progress', label: 'In progress' },
  { value: 'saved', label: 'Saved' },
  { value: 'done', label: 'Finished' },
  { value: 'made', label: 'Created' },
]

export type MyTrail = {
  id: string
  kind: Kind
  title: string
  category: Category | null
  customCategory: string | null
  neighborhood: string | null
  cost: number | null
  minutes: number | null
  rating: number | null
  stops: string[]
  /** In progress: the stop you're on (0-based) from this phone, and how many stops. */
  stop: number | null
  stopCount: number
  /** Made: draft or published, and who can see it (missing from older APIs). */
  draft: boolean
  visibility: TrailVisibility | null
}

const fromSaved = (t: SavedTrail, stop: number | null): MyTrail => ({
  id: t.id,
  kind: t.status === 'in_progress' ? 'progress' : 'saved',
  title: t.title,
  category: t.category,
  customCategory: t.customCategory,
  neighborhood: t.neighborhood,
  cost: t.estimatedCost,
  minutes: t.estimatedMinutes,
  rating: t.rating.average,
  stops: [t.firstStopName, t.lastStopName].filter((s): s is string => Boolean(s)),
  stop,
  stopCount: t.stopCount,
  draft: false,
  visibility: null,
})

const fromProfile = (t: ProfileTrail, kind: Kind): MyTrail => ({
  id: t.id,
  kind,
  title: t.title,
  category: t.category,
  customCategory: t.customCategory,
  neighborhood: t.neighborhood,
  cost: t.estimatedCost,
  minutes: t.durationMinutes,
  rating: kind === 'done' ? t.myRating : null,
  stops: [],
  stop: null,
  stopCount: 0,
  draft: t.trailStatus === 'draft',
  visibility: t.visibility ?? null,
})

export async function loadMyTrails(userId: string): Promise<MyTrail[]> {
  if (!api) throw new Error('No API')
  const [savedList, done, made] = await Promise.all([api.getSavedTrails(), api.getMyTrails('completed'), api.getMadeTrails(userId)])
  const saved = await Promise.all(
    savedList.map(async (t) => fromSaved(t, t.status === 'in_progress' ? await readSavedStop(userId, t.id) : null)),
  )
  return [...saved, ...done.map((t) => fromProfile(t, 'done')), ...made.map((t) => fromProfile(t, 'made'))]
}

/** [before, match, after] for highlighting; the whole text in `before` when it doesn't match. */
export function splitMatch(text: string, q: string): [string, string, string] {
  const i = q ? text.toLowerCase().indexOf(q) : -1
  return i < 0 ? [text, '', ''] : [text.slice(0, i), text.slice(i, i + q.length), text.slice(i + q.length)]
}

/** A trail matches when its title, category, neighborhood or a stop name contains `q`. Returns the matching stop, if that's what matched. */
export function searchMatch(t: MyTrail, q: string): { ok: boolean; stop: string | null } {
  if (!q) return { ok: true, stop: null }
  const category = categoryLabel(t.category, t.customCategory) ?? ''
  const inText = [t.title, category, t.neighborhood ?? ''].some((s) => s.toLowerCase().includes(q))
  const stop = t.stops.find((s) => s.toLowerCase().includes(q)) ?? null
  return { ok: inText || stop !== null, stop: t.title.toLowerCase().includes(q) ? null : stop }
}
