/**
 * My Trails data (prototype My Trails board): your trails from GET /v1/me/saved-trails
 * (saved, and in progress with the next stop from this phone and its name from the
 * trail), /v1/me/trails?status=completed and your made trails, each tagged with where it
 * shows: Continue, or the Saved / Done / Made tabs. Plus search across all of them by
 * title, category, neighborhood or a stop name (the first and last stops are all these
 * lists carry). Used by src/app/(tabs)/saved/index.tsx.
 */
import type { Category, ProfileTrail, SavedTrail, TrailVisibility, Verdict } from '@breadcrumb/contracts'
import { readSavedStop } from '@/features/trail/useTrailRun'
import { api } from '@/lib/api'
import { categoryLabel } from '@/lib/trailFormat'
import { ratingLabel } from '@/lib/verdict'

export type Kind = 'progress' | 'saved' | 'done' | 'made'

export type MyTrail = {
  id: string
  kind: Kind
  title: string
  category: Category | null
  customCategory: string | null
  neighborhood: string | null
  /** Saved: what everyone thought, "6 of 7 would do it again" (or the old "★ 4.5"). */
  ratingText: string | null
  /** Done: your answer, or the 1–5 average of an older rating that has none. */
  myVerdict: Verdict | null
  myRating: number | null
  /** Saved: the creator's username, when the API has it. */
  creator: string | null
  stops: string[]
  stopCount: number
  /** In progress: the next stop (0-based) from this phone, and its name. */
  next: number | null
  nextName: string | null
  /** Done: when you finished. */
  completedAt: string | null
  /** Made: draft or published, and who can see it (missing from older APIs). */
  draft: boolean
  visibility: TrailVisibility | null
}

const base = { ratingText: null, myVerdict: null, myRating: null, creator: null, stops: [], stopCount: 0, next: null, nextName: null, completedAt: null, draft: false, visibility: null }

const fromSaved = (t: SavedTrail): MyTrail => ({
  ...base,
  id: t.id,
  kind: t.status === 'in_progress' ? 'progress' : 'saved',
  title: t.title,
  category: t.category,
  customCategory: t.customCategory,
  neighborhood: t.neighborhood,
  ratingText: ratingLabel(t.rating),
  creator: t.creator?.username ?? null,
  stops: [t.firstStopName, t.lastStopName].filter((s): s is string => Boolean(s)),
  stopCount: t.stopCount,
})

const fromProfile = (t: ProfileTrail, kind: Kind): MyTrail => ({
  ...base,
  id: t.id,
  kind,
  title: t.title,
  category: t.category,
  customCategory: t.customCategory,
  neighborhood: t.neighborhood,
  myVerdict: kind === 'done' ? t.myVerdict : null,
  myRating: kind === 'done' && !t.myVerdict ? t.myRating : null,
  completedAt: t.completedAt,
  draft: t.trailStatus === 'draft',
  visibility: t.visibility ?? null,
})

/** An in-progress trail with this phone's next stop and, from the trail itself, its name. */
async function withNext(userId: string, trail: MyTrail): Promise<MyTrail> {
  const next = await readSavedStop(userId, trail.id)
  if (next === null || !api) return { ...trail, next }
  const detail = await api.getTrail(trail.id).catch(() => null)
  return { ...trail, next, nextName: detail?.stops[next]?.placeName ?? null }
}

export async function loadMyTrails(userId: string): Promise<MyTrail[]> {
  if (!api) throw new Error('No API')
  const [savedList, done, made] = await Promise.all([api.getSavedTrails(), api.getMyTrails('completed'), api.getMadeTrails(userId)])
  const saved = await Promise.all(savedList.map(fromSaved).map((t) => (t.kind === 'progress' ? withNext(userId, t) : t)))
  return [...saved, ...done.map((t) => fromProfile(t, 'done')), ...made.map((t) => fromProfile(t, 'made'))]
}

/** A trail matches when its title, category, neighborhood or a stop name contains `q` (lower case). */
export function matches(t: MyTrail, q: string): boolean {
  if (!q) return true
  const category = categoryLabel(t.category, t.customCategory) ?? ''
  return [t.title, category, t.neighborhood ?? '', ...t.stops].some((s) => s.toLowerCase().includes(q))
}
