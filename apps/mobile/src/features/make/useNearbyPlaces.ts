/**
 * The + places on Make a trail's map (prototype Make board): Apple's cafés, parks,
 * museums and other stop-worthy places around the middle of the map
 * (modules/apple-directions nearbyPlaces), asked 600 ms after the map stops moving and
 * only when zoomed in to a few blocks. Only that map point goes to Apple, never your
 * location. Answers are kept per spot while the app runs. Empty on builds without it.
 */
import { useEffect, useState } from 'react'
import { AppleDirections, type FoundPlace } from '../../../modules/apple-directions'

/** Wider than this (degrees of latitude on screen) and the map is too far out for pins. */
export const NEARBY_MAX_SPAN = 0.05
/** Apple caps the search radius anyway; this keeps it to a walkable area. */
const MAX_RADIUS = 1500

const cache = new Map<string, Promise<FoundPlace[]>>()

export type MapCenter = { latitude: number; longitude: number; latitudeDelta: number }

export function useNearbyPlaces(center: MapCenter | null): FoundPlace[] {
  const [found, setFound] = useState<{ key: string; places: FoundPlace[] }>({ key: '', places: [] })
  const usable = center !== null && center.latitudeDelta <= NEARBY_MAX_SPAN && Boolean(AppleDirections?.nearbyPlaces)
  // About 100 m steps, so nudging the map doesn't ask again.
  const latitude = center ? Math.round(center.latitude * 1000) / 1000 : 0
  const longitude = center ? Math.round(center.longitude * 1000) / 1000 : 0
  const radius = center ? Math.min(MAX_RADIUS, Math.round((center.latitudeDelta * 111_000) / 2 / 100) * 100) : 0
  const key = `${latitude},${longitude},${radius}`

  useEffect(() => {
    if (!usable || !AppleDirections?.nearbyPlaces) return
    const native = AppleDirections
    let cancelled = false
    const timer = setTimeout(() => {
      let request = cache.get(key)
      if (!request) {
        request = native.nearbyPlaces!(latitude, longitude, radius).catch(() => {
          cache.delete(key) // retried next time (e.g. offline)
          return []
        })
        cache.set(key, request)
      }
      request.then((places) => !cancelled && setFound({ key, places }))
    }, 600)
    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [usable, key, latitude, longitude, radius])

  // Keep the last pins while the next spot loads, so they don't blink out; clear when zoomed out.
  return usable ? found.places : []
}
