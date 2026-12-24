/**
 * How the app words trail facts, matching the website (apps/web/src/components/
 * trailFormat.ts): short category names, cost ("~$25" / "Free"), length ("2.5 hr") and
 * how you get to a stop. Used by TrailRow and the trail pages.
 */
import type { Category, TravelMode } from '@breadcrumb/contracts'

const CATEGORY_LABELS: Record<Category, string> = {
  food_drink: 'Food',
  outdoors: 'Outdoors',
  arts_culture: 'Arts',
  shopping: 'Shopping',
  attractions: 'Sights',
  affordable: 'Budget',
  other: 'Other',
}

/** The creator's own category when they typed one, else the short label. */
export function categoryLabel(category: Category | null, custom?: string | null): string | null {
  if (!category) return null
  if (category === 'other' && custom?.trim()) return custom.trim()
  return CATEGORY_LABELS[category]
}

/** 0 → "Free", 24.5 → "~$25". */
export function formatCost(cost: number): string {
  return cost <= 0 ? 'Free' : `~$${Math.round(cost)}`
}

/** 45 → "45 min", 90 → "1.5 hr", 120 → "2 hr" (rounded to the half hour). */
export function formatMinutes(minutes: number): string {
  if (minutes < 60) return `${minutes} min`
  return `${Math.round(minutes / 30) / 2} hr`
}

/** The stored way to reach a stop. No times: we only know the mode, not the route. */
export const TRAVEL_LABELS: Record<TravelMode, string> = {
  walk: 'Walk here',
  bike: 'Bike here',
  bus: 'Bus here',
  train: 'Take the T here',
  ferry: 'Take the ferry here',
  drive: 'Drive here',
}

/** "3 stops" / "1 stop". */
export function stopCount(count: number): string {
  return `${count} ${count === 1 ? 'stop' : 'stops'}`
}

/** "just now", "5m ago", "3h ago", "2 days ago", "1 week ago", then "Nov 2". */
export function timeAgo(iso: string, now = Date.now()): string {
  const minutes = Math.floor(Math.max(0, now - Date.parse(iso)) / 60_000)
  if (minutes < 1) return 'just now'
  if (minutes < 60) return `${minutes}m ago`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours}h ago`
  const days = Math.floor(hours / 24)
  if (days < 7) return days === 1 ? '1 day ago' : `${days} days ago`
  if (days < 30) return Math.floor(days / 7) === 1 ? '1 week ago' : `${Math.floor(days / 7)} weeks ago`
  return new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
}

/** Compact age for tight rows: "now", "5m", "3h", "2d", "1w", then "Nov 2". */
export function shortAgo(iso: string, now = Date.now()): string {
  const minutes = Math.floor(Math.max(0, now - Date.parse(iso)) / 60_000)
  if (minutes < 1) return 'now'
  if (minutes < 60) return `${minutes}m`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours}h`
  const days = Math.floor(hours / 24)
  if (days < 7) return `${days}d`
  if (days < 30) return `${Math.floor(days / 7)}w`
  return new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
}

/** Elapsed time on a trail: 754 s → "12:34", 5025 s → "1:23:45". */
export function formatClock(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000))
  const h = Math.floor(total / 3600)
  const m = Math.floor((total % 3600) / 60)
  const s = String(total % 60).padStart(2, '0')
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${s}` : `${m}:${s}`
}

/** A finished trail's time: 6120000 ms → "1h 42m", 900000 → "15m". */
export function formatDuration(ms: number): string {
  const minutes = Math.max(1, Math.round(ms / 60_000))
  const h = Math.floor(minutes / 60)
  return h > 0 ? `${h}h ${minutes % 60}m` : `${minutes}m`
}
