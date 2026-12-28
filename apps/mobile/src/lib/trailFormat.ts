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

/**
 * An itinerary's heading, so nobody has to name one: its length and the neighborhood it
 * starts in ("A couple of hours around Back Bay"). Without a length it's "3 stops around
 * Back Bay"; without a neighborhood, "A couple of hours, 3 stops". Only what's recorded.
 */
export function outingLabel(minutes: number | null, neighborhood: string | null, stops: number): string {
  const length = outingLength(minutes)
  const where = neighborhood?.trim()
  if (where) return `${length ?? stopCount(stops)} around ${where}`
  return length ? `${length}, ${stopCount(stops)}` : stopCount(stops)
}

/** The page's heading, with who posted it: "Maya spent half a day around Back Bay". */
export function outingSentence(who: string, minutes: number | null, neighborhood: string | null, stops: number): string {
  const length = outingLength(minutes)
  const where = neighborhood?.trim() ? `around ${neighborhood.trim()}` : null
  if (!length) return [who, 'went to', stopCount(stops), where].filter(Boolean).join(' ')
  const verb = minutes !== null && minutes < 45 ? 'went on' : 'spent'
  return `${who} ${verb} ${length[0]!.toLowerCase()}${length.slice(1)} ${where ?? `at ${stopCount(stops)}`}`
}

function outingLength(minutes: number | null): string | null {
  if (minutes === null) return null
  if (minutes < 45) return 'A quick outing'
  if (minutes < 90) return 'About an hour'
  if (minutes < 180) return 'A couple of hours'
  if (minutes < 330) return 'Half a day'
  return minutes <= 720 ? 'A full day' : 'More than a day'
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

/**
 * The App boards' day for a post: "Today", "Yesterday", a weekday this week ("Saturday"),
 * "Last Sunday" the week before, then a date ("Dec 12"; with the year if it isn't this year).
 */
export function dayLabel(iso: string, now = Date.now()): string {
  const d = new Date(iso)
  const today = new Date(now)
  const midnight = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime()
  const days = Math.round((midnight(today) - midnight(d)) / 86_400_000)
  if (days <= 0) return 'Today'
  if (days === 1) return 'Yesterday'
  const weekday = d.toLocaleDateString('en-US', { weekday: 'long' })
  if (days < 7) return weekday
  if (days < 14) return `Last ${weekday}`
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: d.getFullYear() === today.getFullYear() ? undefined : 'numeric' })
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
