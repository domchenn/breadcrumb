/**
 * Search for a place to add as a stop: Apple's place search around the map's centre
 * (Boston until it moves; modules/apple-directions searchPlaces), run 350 ms after you stop typing. Only the
 * typed text and the search area go to Apple. Without the native module (older
 * builds), `available` is false and you can still add a place by name.
 */
import { useEffect, useState } from 'react'
import { AppleDirections, type FoundPlace } from '../../../modules/apple-directions'

export type { FoundPlace }

/** Searches are centred on Boston (Downtown Crossing) unless given a point. */
const BOSTON = { latitude: 42.3555, longitude: -71.0605 }

export function usePlaceSearch(query: string, near: { latitude: number; longitude: number } = BOSTON) {
  const [result, setResult] = useState<{ query: string; places: FoundPlace[] } | null>(null)
  const trimmed = query.trim()
  // Rounded so small map moves don't search again.
  const latitude = Math.round(near.latitude * 100) / 100
  const longitude = Math.round(near.longitude * 100) / 100

  useEffect(() => {
    if (!AppleDirections || trimmed.length < 2) return
    const native = AppleDirections
    let cancelled = false
    const timer = setTimeout(() => {
      native.searchPlaces(trimmed, latitude, longitude).then(
        (places) => !cancelled && setResult({ query: trimmed, places }),
        () => !cancelled && setResult({ query: trimmed, places: [] }),
      )
    }, 350)
    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [trimmed, latitude, longitude])

  const current = result?.query === trimmed ? result.places : null
  return {
    available: AppleDirections !== null,
    /** null while searching (or nothing typed yet). */
    places: trimmed.length < 2 ? [] : current,
    searching: trimmed.length >= 2 && current === null,
  }
}
