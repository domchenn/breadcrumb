/**
 * Search for a place to add as a stop, like Apple Maps: suggestions as you type
 * (modules/apple-directions suggestPlaces, many results even for half a word), 150 ms
 * after you stop typing, around the map's centre. resolve() turns a tapped suggestion
 * into a place with coordinates. Builds without autocomplete fall back to one-shot
 * search (searchPlaces, 350 ms), shown the same way. Only the typed text and the search
 * area go to Apple. Without the native module, `available` is false and you can still
 * add a place by name.
 */
import { useEffect, useState } from 'react'
import { AppleDirections, type FoundPlace, type PlaceSuggestion } from '../../../modules/apple-directions'

export type { FoundPlace, PlaceSuggestion }

/** A row in the results: a suggestion to resolve, or (older builds) a place already found. */
export type SearchRow = { key: string; title: string; subtitle: string; place: FoundPlace | null }

/** Searches are centred on Boston (Downtown Crossing) unless given a point. */
const BOSTON = { latitude: 42.3555, longitude: -71.0605 }

export function usePlaceSearch(query: string, near: { latitude: number; longitude: number } = BOSTON) {
  const [result, setResult] = useState<{ query: string; rows: SearchRow[] } | null>(null)
  const trimmed = query.trim()
  // Rounded so small map moves don't search again.
  const latitude = Math.round(near.latitude * 100) / 100
  const longitude = Math.round(near.longitude * 100) / 100
  const autocomplete = Boolean(AppleDirections?.suggestPlaces)

  useEffect(() => {
    if (!AppleDirections || trimmed.length < 2) return
    const native = AppleDirections
    let cancelled = false
    const timer = setTimeout(
      () => {
        const done = (rows: SearchRow[]) => !cancelled && setResult({ query: trimmed, rows })
        if (native.suggestPlaces) {
          native.suggestPlaces(trimmed, latitude, longitude).then(
            (list) => done(list.map((s, i) => ({ key: `${s.title}|${s.subtitle}|${i}`, title: s.title, subtitle: s.subtitle, place: null }))),
            () => done([]),
          )
        } else {
          native.searchPlaces(trimmed, latitude, longitude).then(
            (places) => done(places.map((p, i) => ({ key: `${p.name}|${p.latitude}|${i}`, title: p.name, subtitle: p.address, place: p }))),
            () => done([]),
          )
        }
      },
      autocomplete ? 150 : 350,
    )
    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [trimmed, latitude, longitude, autocomplete])

  const current = result?.query === trimmed ? result.rows : null
  return {
    available: AppleDirections !== null,
    /** null while searching (or nothing typed yet). */
    rows: trimmed.length < 2 ? [] : current,
    searching: trimmed.length >= 2 && current === null,
    /** The place behind a row (a tapped suggestion), or null if Apple can't find it. */
    async resolve(row: SearchRow): Promise<FoundPlace | null> {
      if (row.place) return row.place
      return (await AppleDirections?.resolveSuggestion?.(row.title, row.subtitle).catch(() => null)) ?? null
    },
  }
}
