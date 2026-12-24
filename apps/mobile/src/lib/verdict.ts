/**
 * How the app words "would you do it again" (owner decision 2026-12-24, App board "Rate"):
 * the three answers with their crumb counts, and a trail's "6 of 7 would do it again".
 * Older ratings were four 1–5 scores; trails rated only that way still show "★ 4.5".
 * Used by RateTrail, the trail page, Home posts, cards and rows.
 */
import type { TrailRating, Verdict } from '@breadcrumb/contracts'

/**
 * The answers in the order the Rate board lists them: what you pick, how it reads beside
 * someone else's name, and how many crumbs are orange.
 */
export const VERDICTS: { value: Verdict; label: string; theirs: string; crumbs: 1 | 2 | 3 }[] = [
  { value: 'again', label: 'I’d do it again', theirs: 'Would do it again', crumbs: 3 },
  { value: 'good', label: 'Good', theirs: 'Good', crumbs: 2 },
  { value: 'not_for_me', label: 'Not for me', theirs: 'Not for me', crumbs: 1 },
]

export const verdictOf = (value: Verdict) => VERDICTS.find((v) => v.value === value)!

/**
 * "6 of 7 would do it again", "Both would do it again", "All 4 …", "1 person would do
 * it again". Null when nobody answered or nobody said they would: the trail's "N people
 * did this" carries it then.
 */
export function wouldAgainLabel(rating: Pick<TrailRating, 'verdictCount' | 'wouldAgain'>): string | null {
  const { verdictCount: n, wouldAgain: yes } = rating
  if (n === 0 || yes === 0) return null
  if (yes < n) return `${yes} of ${n} would do it again`
  if (n === 1) return '1 person would do it again'
  if (n === 2) return 'Both would do it again'
  return `All ${n} would do it again`
}

/** Crumbs to colour for a trail: 3 when most would do it again, 2 when some would, else 1. */
export function wouldAgainCrumbs(rating: Pick<TrailRating, 'verdictCount' | 'wouldAgain'>): 1 | 2 | 3 {
  const { verdictCount: n, wouldAgain: yes } = rating
  if (n === 0) return 3
  return yes * 2 > n ? 3 : yes > 0 ? 2 : 1
}

/** The short line cards and rows show: would-do-again when anyone answered, else the old stars, else null. */
export function ratingLabel(rating: TrailRating): string | null {
  return wouldAgainLabel(rating) ?? (rating.verdictCount === 0 && rating.average !== null ? `★ ${rating.average.toFixed(1)}` : null)
}

/** For sorting: the share who'd do it again, else the old average scaled to 0–1, else 0. */
export function ratingScore(rating: TrailRating): number {
  if (rating.verdictCount > 0) return rating.wouldAgain / rating.verdictCount
  return rating.average !== null ? (rating.average - 1) / 4 : 0
}
