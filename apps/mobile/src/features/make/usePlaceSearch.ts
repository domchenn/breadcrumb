/**
 * Search for a place to add as a stop: Apple's place search near Boston
 * (modules/apple-directions searchPlaces), run 350 ms after you stop typing. Only the
 * typed text and the search area go to Apple. Without the native module (older
 * builds), `available` is false and you can still add a place by name.
 */
import { useEffect, useState } from 'react'
import { AppleDirections, type FoundPlace } from '../../../modules/apple-directions'

export type { FoundPlace }

/** Searches are centred on Boston (Downtown Crossing). */
const BOSTON = { latitude: 42.3555, longitude: -71.0605 }

export function usePlaceSearch(query: string) {
  const [result, setResult] = useState<{ query: string; places: FoundPlace[] } | null>(null)
  const trimmed = query.trim()

  useEffect(() => {
    if (!AppleDirections || trimmed.length < 2) return
    const native = AppleDirections
    let cancelled = false
    const timer = setTimeout(() => {
      native.searchPlaces(trimmed, BOSTON.latitude, BOSTON.longitude).then(
        (places) => !cancelled && setResult({ query: trimmed, places }),
        () => !cancelled && setResult({ query: trimmed, places: [] }),
      )
    }, 350)
    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [trimmed])

  const current = result?.query === trimmed ? result.places : null
  return {
    available: AppleDirections !== null,
    /** null while searching (or nothing typed yet). */
    places: trimmed.length < 2 ? [] : current,
    searching: trimmed.length >= 2 && current === null,
  }
}
