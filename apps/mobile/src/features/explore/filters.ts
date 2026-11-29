/**
 * Explore's filters and search, matching the website (apps/web/src/features/explore/
 * filters.ts and api.ts): category, neighborhood, cost, length and Open late go to
 * GET /v1/trails; the search box filters the loaded trails on the phone by title,
 * description, neighborhood and stop names, as the website does. Used by ForYouFeed.
 */
import type { Category, FeedTrail, TrailListFilters } from '@breadcrumb/contracts'
import { CATEGORY_OPTIONS } from '@/features/make/draft'

export type Filters = {
  category: Category | null
  neighborhood: string | null
  /** An index into COST_OPTIONS, or null for any cost. */
  cost: number | null
  maxMinutes: number | null
  late: boolean
}

export const NO_FILTERS: Filters = { category: null, neighborhood: null, cost: null, maxMinutes: null, late: false }

/** The website's categories, with "Other" for the custom ones. */
export const CATEGORY_CHOICES = CATEGORY_OPTIONS.map((o) => ({ value: o.value, label: o.value === 'other' ? 'Other' : o.label }))

export const COST_OPTIONS: { label: string; min?: number; max?: number }[] = [
  { label: 'Free', max: 0 },
  { label: 'Under $10', max: 10 },
  { label: 'Under $25', max: 25 },
  { label: '$25+', min: 25 },
]

export const LENGTH_OPTIONS = [
  { value: 60, label: 'Up to 1 hr' },
  { value: 120, label: 'Up to 2 hr' },
  { value: 180, label: 'Up to 3 hr' },
]

export function toApiFilters(f: Filters): TrailListFilters {
  const cost = f.cost === null ? undefined : COST_OPTIONS[f.cost]
  return {
    category: f.category ?? undefined,
    neighborhood: f.neighborhood ?? undefined,
    minCost: cost?.min,
    maxCost: cost?.max,
    maxMinutes: f.maxMinutes ?? undefined,
    lateNight: f.late || undefined,
  }
}

export function activeFilterCount(f: Filters): number {
  return [f.category, f.neighborhood, f.cost, f.maxMinutes].filter((v) => v !== null).length + (f.late ? 1 : 0)
}

/** The website's search: title, description, neighborhood or a stop name contains the text. */
export function matchesSearch(trail: FeedTrail, q: string): boolean {
  const needle = q.trim().toLowerCase()
  if (!needle) return true
  return [trail.title, trail.description, trail.neighborhood, ...trail.places.map((p) => p.name)].some((field) =>
    field?.toLowerCase().includes(needle),
  )
}
