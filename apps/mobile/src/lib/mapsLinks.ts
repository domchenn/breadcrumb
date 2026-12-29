/**
 * Directions links for a trail in Apple Maps or Google Maps, using how the creator said
 * to get to each stop (walk, bike, bus, T, ferry or drive) instead of assuming walking.
 * The whole trail opens as one route only when every leg uses the same mode and it isn't
 * transit: neither app takes several stops for transit directions. Each stop also gets
 * its own link, from the stop before it (or from where you are, for the first).
 * placeLink() shows one saved place. Used by the trail page's Open in Maps sheet and
 * Saved's PlaceSheet.
 */
import type { SavedPlace, TrailStop, TravelMode } from '@breadcrumb/contracts'

export type MapsApp = 'apple' | 'google'

export const MAPS_APPS: { value: MapsApp; label: string }[] = [
  { value: 'apple', label: 'Apple Maps' },
  { value: 'google', label: 'Google Maps' },
]

/** Each app's name for a travel mode. Bus, T and ferry are all transit. */
const MODES: Record<TravelMode, { apple: string; google: string; label: string }> = {
  walk: { apple: 'walking', google: 'walking', label: 'Walking' },
  bike: { apple: 'cycling', google: 'bicycling', label: 'Biking' },
  drive: { apple: 'driving', google: 'driving', label: 'Driving' },
  bus: { apple: 'transit', google: 'transit', label: 'Transit' },
  train: { apple: 'transit', google: 'transit', label: 'Transit' },
  ferry: { apple: 'transit', google: 'transit', label: 'Transit' },
}

const isTransit = (mode: TravelMode) => mode === 'bus' || mode === 'train' || mode === 'ferry'

/** A stop for a maps link: its coordinates when known, else its name and address. */
function point(stop: TrailStop): string {
  if (stop.latitude !== null && stop.longitude !== null) return `${stop.latitude},${stop.longitude}`
  return [stop.placeName, stop.address].filter(Boolean).join(', ')
}

function link(app: MapsApp, to: TrailStop, opts: { from?: TrailStop; via?: TrailStop[]; mode: TravelMode | null }): string {
  const mode = opts.mode ? MODES[opts.mode][app] : null
  const destination = encodeURIComponent(point(to))
  const via = (opts.via ?? []).map(point)
  if (app === 'apple') {
    return (
      `https://maps.apple.com/directions?destination=${destination}` +
      (opts.from ? `&source=${encodeURIComponent(point(opts.from))}` : '') +
      via.map((p) => `&waypoint=${encodeURIComponent(p)}`).join('') +
      (mode ? `&mode=${mode}` : '')
    )
  }
  return (
    `https://www.google.com/maps/dir/?api=1&destination=${destination}` +
    (opts.from ? `&origin=${encodeURIComponent(point(opts.from))}` : '') +
    (via.length ? `&waypoints=${encodeURIComponent(via.join('|'))}` : '') +
    (mode ? `&travelmode=${mode}` : '')
  )
}

/**
 * The whole trail as one route from where you are, or null when that isn't possible
 * (legs use different modes, or any leg is transit). Legs with no mode don't count.
 */
export function wholeTrail(stops: TrailStop[]): { label: string; url: (app: MapsApp) => string } | null {
  if (stops.length < 2) return null
  const modes = [...new Set(stops.slice(1).flatMap((s) => (s.travelModeToStop ? [s.travelModeToStop] : [])))]
  if (modes.length > 1 || (modes[0] && isTransit(modes[0]))) return null
  const mode = modes[0] ?? null
  const last = stops[stops.length - 1]!
  return {
    label: mode ? `${MODES[mode].label} directions` : 'Directions',
    url: (app) => link(app, last, { via: stops.slice(0, -1), mode }),
  }
}

/** One link per stop: from the stop before it with that leg's mode, the first from where you are. */
export function stopByStop(stops: TrailStop[]): { stop: TrailStop; how: string; url: (app: MapsApp) => string }[] {
  return stops.map((stop, i) => {
    const from = i > 0 ? stops[i - 1]! : undefined
    const mode = i > 0 ? stop.travelModeToStop : null
    const how = !from ? 'From where you are' : `${mode ? MODES[mode].label : 'Directions'} from ${from.placeName}`
    return { stop, how, url: (app) => link(app, stop, { from, mode }) }
  })
}

/** One place on the map: at its pin when known, else a search for its name and address. */
export function placeLink(app: MapsApp, place: SavedPlace): string {
  const text = encodeURIComponent([place.name, place.address].filter(Boolean).join(', '))
  const pin = place.latitude !== null && place.longitude !== null ? `${place.latitude},${place.longitude}` : null
  if (app === 'apple') return pin ? `https://maps.apple.com/?q=${encodeURIComponent(place.name)}&ll=${pin}` : `https://maps.apple.com/?q=${text}`
  // Google's search link takes a name or a pin, not both: the name with its address finds the place's page.
  return `https://www.google.com/maps/search/?api=1&query=${pin && !place.address ? pin : text}`
}
