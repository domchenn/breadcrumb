/**
 * Whether an itinerary's stops could go in a clearly shorter order. Compares straight-line
 * distances between stops, only to suggest an order: no distance or time from here is
 * shown. Keeps the first stop first, tries every order of the rest (8 stops at most) and
 * only speaks up when it saves at least a fifth and a quarter mile. Null when a stop has
 * no pin or a leg isn't walked or biked. No React here. Used by src/app/make.tsx.
 */
import { milesBetween } from '@/lib/mbta'
import type { StopDraft } from './draft'

const MIN_SHARE = 0.2
const MIN_MILES = 0.25

/** The stops in a shorter order, or null when the order is already about as good. */
export function shorterOrder(stops: StopDraft[]): StopDraft[] | null {
  if (stops.length < 3) return null
  if (stops.some((s) => s.latitude === null || s.longitude === null)) return null
  if (stops.slice(1).some((s) => s.travelMode !== 'walk' && s.travelMode !== 'bike')) return null
  const miles = stops.map((a) =>
    stops.map((b) => milesBetween({ latitude: a.latitude!, longitude: a.longitude! }, { latitude: b.latitude!, longitude: b.longitude! })),
  )
  const now = stops.slice(1).reduce((sum, _, i) => sum + miles[i]![i + 1]!, 0)

  let best = now
  let bestPath: number[] | null = null
  const visit = (path: number[], length: number) => {
    if (length >= best) return
    if (path.length === stops.length) {
      best = length
      bestPath = path
      return
    }
    for (let i = 1; i < stops.length; i++) {
      if (!path.includes(i)) visit([...path, i], length + miles[path[path.length - 1]!]![i]!)
    }
  }
  visit([0], 0)

  if (!bestPath || now - best < MIN_MILES || (now - best) / now < MIN_SHARE) return null
  return (bestPath as number[]).map((i) => stops[i]!)
}
