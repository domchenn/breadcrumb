/**
 * MBTA rapid-transit stations (Red, Mattapan, Orange, Blue and the Green branches) from
 * the public V3 API, for Explore's "Near the T" filter, as the website does
 * (apps/web/src/lib/mbta.ts). Loaded once per app run (8 small requests; no key needed
 * at this rate). Only the station list is fetched: nothing about you is sent.
 * Distances are straight-line; no walking times are invented.
 */
export type Station = { id: string; name: string; latitude: number; longitude: number }
export type Point = { latitude: number; longitude: number }

const ROUTES = ['Red', 'Mattapan', 'Orange', 'Blue', 'Green-B', 'Green-C', 'Green-D', 'Green-E'] as const
const API = 'https://api-v3.mbta.com'

type StopsResponse = { data: { id: string; attributes: { name: string; latitude: number; longitude: number } }[] }

let stationsPromise: Promise<Station[]> | null = null

async function fetchRouteStops(route: (typeof ROUTES)[number]) {
  const params = new URLSearchParams({ 'filter[route]': route, 'fields[stop]': 'name,latitude,longitude' })
  const res = await fetch(`${API}/stops?${params}`)
  if (!res.ok) throw new Error(`MBTA API ${res.status}`)
  return ((await res.json()) as StopsResponse).data
}

/** Every rapid-transit station (cached for this run of the app; a failure is retried next time). */
export function loadStations(): Promise<Station[]> {
  if (stationsPromise) return stationsPromise
  stationsPromise = Promise.all(ROUTES.map(fetchRouteStops))
    .then((lists) => {
      const byId = new Map<string, Station>()
      for (const stop of lists.flat()) {
        byId.set(stop.id, { id: stop.id, name: stop.attributes.name, latitude: stop.attributes.latitude, longitude: stop.attributes.longitude })
      }
      return [...byId.values()]
    })
    .catch((error: unknown) => {
      stationsPromise = null
      throw error
    })
  return stationsPromise
}

/** Straight-line distance in miles (haversine). */
export function milesBetween(a: Point, b: Point): number {
  const toRad = (d: number) => (d * Math.PI) / 180
  const dLat = toRad(b.latitude - a.latitude)
  const dLng = toRad(b.longitude - a.longitude)
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.latitude)) * Math.cos(toRad(b.latitude)) * Math.sin(dLng / 2) ** 2
  return 3958.8 * 2 * Math.asin(Math.sqrt(h))
}
