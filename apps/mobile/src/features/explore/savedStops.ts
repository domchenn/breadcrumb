/**
 * "Includes JP Licks, on your saved trail A slow Sunday": finds a stop of a trail that's
 * also a stop of a trail you saved (not started), matched by place name. Shared by Home
 * (HomeFeed) and Search, which show that stop in orange.
 */
import type { FeedTrail } from '@breadcrumb/contracts'
import type { SavedStatus } from './trailData'
import type { PostOverlap } from './HomePost'

/** Returns overlapOf(trail): the first such stop and the saved trail's title, or null. */
export function savedOverlap(trails: FeedTrail[], statusOf: (trailId: string) => SavedStatus | null) {
  const savedStops = new Map<string, { id: string; title: string }>()
  for (const t of trails) {
    if (statusOf(t.id) !== 'saved') continue
    for (const p of t.places) {
      const k = p.name.trim().toLowerCase()
      if (k && !savedStops.has(k)) savedStops.set(k, { id: t.id, title: t.title })
    }
  }
  return (trail: FeedTrail): PostOverlap | null => {
    for (const p of trail.places) {
      const hit = savedStops.get(p.name.trim().toLowerCase())
      if (hit && hit.id !== trail.id) return { stop: p.name, savedTitle: hit.title }
    }
    return null
  }
}
