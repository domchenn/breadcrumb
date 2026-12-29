/**
 * Places to add next while making an itinerary (canvas board "Add an itinerary"), each
 * with a true reason: "Maya went here next" (the next stop on someone's itinerary that
 * also has your last stop), "You saved this" or "On an itinerary you saved" (within a mile
 * and a half), or "Café · 0.2 mi away" (Apple's places around your last stop, a different
 * kind first). With no stops yet: your saved places, then where other itineraries start. Only the stop's position goes to
 * Apple, never yours. lookUp() asks Apple for a place's address, area and kind when it
 * came from an itinerary. Used by src/app/make.tsx.
 */
import { useEffect, useMemo, useState } from 'react'
import type { FeedPlace, FeedTrail, SavedPlace } from '@breadcrumb/contracts'
import { firstName } from '@/features/explore/HomePost'
import { api } from '@/lib/api'
import { milesApart, SAME_MILES, samePlace, type Spot } from '@/lib/samePlace'
import { AppleDirections, type FoundPlace } from '../../../modules/apple-directions'
import type { StopDraft } from './draft'
import { kindLabel } from './placeKinds'
import { useNearbyPlaces } from './useNearbyPlaces'

export type NextPlace = { key: string; why: string; place: FoundPlace; /** Came from an itinerary: ask Apple for the rest. */ partial: boolean }

/** How far a saved stop may be from your last one. */
const SAVED_MILES = 1.5
const MOST = 12

const spotOf = (s: StopDraft): Spot => ({ name: s.placeName, latitude: s.latitude, longitude: s.longitude })

export function useNextPlaces(stops: StopDraft[], userId: string | null): NextPlace[] {
  const [trails, setTrails] = useState<FeedTrail[]>([])
  const [savedIds, setSavedIds] = useState<Set<string>>(new Set())
  const [savedPlaces, setSavedPlaces] = useState<SavedPlace[]>([])

  useEffect(() => {
    if (!api) return
    let cancelled = false
    api.getTrails({}).then(
      (list) => !cancelled && setTrails(list),
      () => undefined,
    )
    if (userId) {
      api.getSavedTrails().then(
        (list) => !cancelled && setSavedIds(new Set(list.map((t) => t.id))),
        () => undefined,
      )
      api.getSavedPlaces().then(
        (list) => !cancelled && setSavedPlaces(list),
        () => undefined,
      )
    }
    return () => {
      cancelled = true
    }
  }, [userId])

  const last = stops[stops.length - 1] ?? null
  const pinned = [...stops].reverse().find((s) => s.latitude !== null && s.longitude !== null) ?? null
  const nearby = useNearbyPlaces(pinned ? { latitude: pinned.latitude!, longitude: pinned.longitude!, latitudeDelta: 0.012 } : null)

  return useMemo(() => {
    const found: NextPlace[] = []
    const add = (place: FoundPlace, why: string, partial: boolean) => {
      const taken = (other: Spot) => samePlace(other, place)
      if (stops.some((s) => taken(spotOf(s))) || found.some((f) => taken(f.place))) return
      found.push({ key: `${place.name}|${place.latitude}|${place.longitude}`, why, place, partial })
    }
    const fromFeed = (p: FeedPlace, neighborhood: string | null): FoundPlace | null =>
      p.latitude === null || p.longitude === null ? null : { name: p.name, address: '', latitude: p.latitude, longitude: p.longitude, neighborhood }

    const mine = savedPlaces.flatMap((p) =>
      p.latitude === null || p.longitude === null
        ? []
        : [{ partial: p.kind === null, place: { name: p.name, address: p.address ?? '', latitude: p.latitude, longitude: p.longitude, neighborhood: p.neighborhood, kind: p.kind } }],
    )
    const others = trails.filter((t) => t.creator !== null && t.creator.id !== userId)
    if (!last) {
      // A few of yours, leaving room for other people's.
      for (const m of mine.slice(0, 3)) add(m.place, 'You saved this', m.partial)
      for (const t of others) {
        const place = t.places[0] ? fromFeed(t.places[0], t.neighborhood) : null
        if (place) add(place, `${firstName(t.creator!)} started here`, true)
        if (found.length >= MOST) break
      }
      return found
    }

    for (const t of others) {
      const at = t.places.findIndex((p) => samePlace(p, spotOf(last)))
      const next = at >= 0 ? t.places[at + 1] : undefined
      const place = next ? fromFeed(next, null) : null
      if (place) add(place, `${firstName(t.creator!)} went here next`, true)
    }

    if (pinned) {
      const here = spotOf(pinned)
      const mineNear = mine
        .map((m) => ({ ...m, miles: milesApart(here, m.place)! }))
        .filter((m) => m.miles <= SAVED_MILES)
        .sort((a, b) => a.miles - b.miles)
      for (const m of mineNear) add(m.place, 'You saved this', m.partial)

      const saved = trails
        .filter((t) => savedIds.has(t.id))
        .flatMap((t) => t.places.flatMap((p) => fromFeed(p, null) ?? []))
        .map((place) => ({ place, miles: milesApart(here, place)! }))
        .filter((s) => s.miles <= SAVED_MILES)
        .sort((a, b) => a.miles - b.miles)
      for (const s of saved) add(s.place, 'On an itinerary you saved', true)

      const around = nearby
        .map((place) => ({ place, miles: milesApart(here, place)! }))
        // A different kind of place first: after a café, probably not another café.
        .sort((a, b) => Number(a.place.kind === pinned.kind) - Number(b.place.kind === pinned.kind) || a.miles - b.miles)
      for (const n of around) {
        add(n.place, [kindLabel(n.place.kind), n.miles < 0.1 ? 'Right nearby' : `${n.miles.toFixed(1)} mi away`].filter(Boolean).join(' · '), false)
      }
    }
    return found.slice(0, MOST)
  }, [trails, savedIds, savedPlaces, stops, last, pinned, nearby, userId])
}

/** Fills in the address, area and kind of a place from an itinerary; as it was if Apple has no match there. */
export async function lookUp(next: NextPlace): Promise<FoundPlace> {
  if (!next.partial || !AppleDirections) return next.place
  const { place } = next
  const matches = await AppleDirections.searchPlaces(place.name, place.latitude, place.longitude).catch(() => [])
  const match = matches.find((m) => (milesApart(m, place) ?? 1) <= SAME_MILES)
  return match ? { ...match, name: place.name, latitude: place.latitude, longitude: place.longitude, neighborhood: match.neighborhood ?? place.neighborhood } : place
}
