/**
 * Explore's sort, filters and search (the redesign's filter sheet): sort by Newest or
 * Trending; category, neighborhood, cost, length and Late night go to GET /v1/trails;
 * the search box filters the loaded trails on the phone by title, description,
 * neighborhood and stop names, as the website does. Used by DiscoverFeed and FilterSheet.
 */
import type { Category, FeedTrail, TrailListFilters } from '@breadcrumb/contracts'
import { categoryLabel } from '@/lib/trailFormat'

export type Sort = 'newest' | 'trending'

export type Filters = {
  sort: Sort
  category: Category | null
  neighborhood: string | null
  /** An index into COST_OPTIONS, or null for any cost. */
  cost: number | null
  maxMinutes: number | null
  late: boolean
}

export const NO_FILTERS: Filters = { sort: 'newest', category: null, neighborhood: null, cost: null, maxMinutes: null, late: false }

export const SORT_OPTIONS: { value: Sort; label: string }[] = [
  { value: 'newest', label: 'Newest' },
  { value: 'trending', label: 'Trending' },
]

const CATEGORIES: Category[] = ['food_drink', 'outdoors', 'arts_culture', 'shopping', 'attractions', 'affordable', 'other']

/** The short category names the cards use (Food, Outdoors, Arts…). */
export const CATEGORY_CHOICES = CATEGORIES.map((value) => ({ value, label: categoryLabel(value) ?? value }))

export const COST_OPTIONS: { label: string; max: number }[] = [
  { label: 'Free', max: 0 },
  { label: 'Under $10', max: 10 },
  { label: 'Under $20', max: 20 },
  { label: 'Under $40', max: 40 },
]

export const LENGTH_OPTIONS = [
  { value: 60, label: 'Up to 1 hr' },
  { value: 120, label: 'Up to 2 hr' },
  { value: 180, label: 'Up to 3 hr' },
]

export function toApiFilters(f: Filters): TrailListFilters {
  return {
    category: f.category ?? undefined,
    neighborhood: f.neighborhood ?? undefined,
    maxCost: f.cost === null ? undefined : COST_OPTIONS[f.cost]?.max,
    maxMinutes: f.maxMinutes ?? undefined,
    lateNight: f.late || undefined,
  }
}

/** How many filters are on (Trending counts, so the Filters button shows its dot). */
export function activeFilterCount(f: Filters): number {
  return (
    [f.category, f.neighborhood, f.cost, f.maxMinutes].filter((v) => v !== null).length + (f.late ? 1 : 0) + (f.sort === 'newest' ? 0 : 1)
  )
}

/** The website's search: title, description, neighborhood or a stop name contains the text. */
export function matchesSearch(trail: FeedTrail, q: string): boolean {
  const needle = q.trim().toLowerCase()
  if (!needle) return true
  return [trail.title, trail.description, trail.neighborhood, ...trail.places.map((p) => p.name)].some((field) =>
    field?.toLowerCase().includes(needle),
  )
}
