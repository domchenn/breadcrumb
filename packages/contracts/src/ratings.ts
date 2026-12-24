/**
 * Ratings contract (M14b): the caller's own rating of a trail. GET, PUT (create or
 * edit) and DELETE /v1/me/trails/:trailId/rating all answer { rating }, null when
 * there is none. The rules (finish the trail first, never your own trail) live in the
 * database trigger validate_rating; the field limits here match its column checks.
 * Since 2026-12-24 a rating is one answer, "would you do it again" (Verdict), not four
 * 1–5 scores; older ratings have scores and no verdict.
 */
import { z } from 'zod'

const Score = z.number().int().min(1).max(5)

/** sidequest_ratings.verdict: I'd do it again, Good, Not for me. */
export const Verdict = z.enum(['again', 'good', 'not_for_me'])
export type Verdict = z.infer<typeof Verdict>

/** Longest review the database accepts (check constraint on review_text). */
export const MAX_REVIEW_LENGTH = 2000

const Review = z.string().max(MAX_REVIEW_LENGTH).nullable().optional()

/** The app's rating: would you do it again. */
export const VerdictRatingBody = z.object({ verdict: Verdict, review: Review }).strict()

/** The website's rating, until it's retired: four 1–5 scores. */
export const ScoresRatingBody = z
  .object({ price: Score, time: Score, enjoyment: Score, memorability: Score, review: Review })
  .strict()

/**
 * PUT /v1/me/trails/:trailId/rating body: a verdict or the four scores, never both. A
 * blank review is stored as none, and rating again replaces whichever the old one had.
 */
export const RatingBody = z.union([VerdictRatingBody, ScoresRatingBody])
export type RatingBody = z.infer<typeof RatingBody>

export const MyRating = z.object({
  id: z.uuid(),
  /** Null on a rating given as four scores. */
  verdict: Verdict.nullable(),
  /** The four scores, on a rating given that way (older ones, and the website's). */
  price: Score.nullable().default(null),
  time: Score.nullable().default(null),
  enjoyment: Score.nullable().default(null),
  memorability: Score.nullable().default(null),
  review: z.string().nullable(),
  createdAt: z.string(),
})
export type MyRating = z.infer<typeof MyRating>

/** Every rating endpoint's response: the caller's rating after the call, or null. */
export const MyRatingResponse = z.object({ rating: MyRating.nullable() })
export type MyRatingResponse = z.infer<typeof MyRatingResponse>
