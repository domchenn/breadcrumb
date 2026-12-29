/**
 * Which published itineraries go to each of your saved places: the feed (GET /v1/trails,
 * so only ones you're allowed to see), reloaded when the screen regains focus and matched
 * on the phone by lib/samePlace. If it can't load, places simply show none. Also words the
 * line under a place ("On Jules’s itinerary"). Used by Saved's Places tab.
 */
import { useCallback, useMemo, useState } from 'react'
import { useFocusEffect } from 'expo-router'
import type { FeedTrail, SavedPlace } from '@breadcrumb/contracts'
import { firstName } from '@/features/explore/HomePost'
import { api } from '@/lib/api'
import { nameKey, samePlace } from '@/lib/samePlace'

export function usePlaceItineraries(places: SavedPlace[] | null) {
  const [feed, setFeed] = useState<FeedTrail[]>([])

  const reload = useCallback(async () => {
    try {
      if (api) setFeed(await api.getTrails({}))
    } catch {
      // What's already showing stays.
    }
  }, [])

  useFocusEffect(
    useCallback(() => {
      void reload()
    }, [reload]),
  )

  const byPlace = useMemo(() => {
    // By name first, so each saved place is compared with a few itineraries, not the feed.
    const byName = new Map<string, Set<FeedTrail>>()
    for (const trail of feed) {
      for (const stop of trail.places) {
        const key = nameKey(stop.name)
        const list = byName.get(key)
        if (list) list.add(trail)
        else byName.set(key, new Set([trail]))
      }
    }
    return new Map(
      (places ?? []).map((place) => [place.id, [...(byName.get(nameKey(place.name)) ?? [])].filter((t) => t.places.some((p) => samePlace(p, place)))]),
    )
  }, [feed, places])

  return { itinerariesFor: (place: SavedPlace) => byPlace.get(place.id) ?? [], reload }
}

/** "On Jules’s itinerary", "On your itinerary", "On 3 itineraries", or null for none. */
export function itinerariesLine(trails: FeedTrail[], me: string | null): string | null {
  const only = trails[0]
  if (!only) return null
  if (trails.length > 1) return `On ${trails.length} itineraries`
  if (only.isCurated) return 'On a Breadcrumb itinerary'
  if (!only.creator) return 'On 1 itinerary'
  return only.creator.id === me ? 'On your itinerary' : `On ${firstName(only.creator)}’s itinerary`
}
