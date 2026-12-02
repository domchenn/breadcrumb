/**
 * Trail data shared by Explore → Discover and Explore's map: fetchTrails() loads the feed
 * for a set of filters (newest first; in Trending order from GET /v1/trending, which
 * needs sign-in; or Closest, nearest first within the radius, using your position read
 * on the phone only), keeping only trails near the T when asked (MBTA stations), and useSaving() keeps your saved / started trails by id with a
 * bookmark toggle (signed out → Log in; a started trail opens instead, since unsaving
 * would stop it).
 */
import { useCallback, useState } from 'react'
import { useFocusEffect, useRouter } from 'expo-router'
import type { FeedTrail } from '@breadcrumb/contracts'
import { api } from '@/lib/api'
import { tapLight } from '@/lib/haptics'
import { getHere } from '@/lib/location'
import { loadStations, milesBetween } from '@/lib/mbta'
import { NEAR_T_MILES, toApiFilters, type Filters } from './filters'

/** How far back Trending looks, in days (the website's TRENDING_DAYS). */
const TRENDING_DAYS = 14

export type TrailsState =
  | { status: 'loading' }
  | { status: 'ready'; trails: FeedTrail[] }
  | { status: 'error' }
  | { status: 'signin' }
  /** Closest needs your location and you said no. */
  | { status: 'location' }
  /** Near the T couldn't load the MBTA stations. */
  | { status: 'stations' }

const start = (t: FeedTrail) => t.places.find((p) => p.latitude !== null && p.longitude !== null) ?? null
export type SavedStatus = 'saved' | 'in_progress'

export async function fetchTrails(filters: Filters, signedIn: boolean): Promise<TrailsState> {
  if (!api) return { status: 'error' }
  if (filters.sort === 'trending' && !signedIn) return { status: 'signin' }
  let trails: FeedTrail[]
  try {
    const feed = await api.getTrails(toApiFilters(filters))
    if (filters.sort === 'trending') {
      const entries = await api.getTrending({ days: TRENDING_DAYS })
      const byId = new Map(feed.map((t) => [t.id, t]))
      trails = entries.flatMap((e) => byId.get(e.trailId) ?? [])
    } else {
      trails = feed
    }
  } catch {
    return { status: 'error' }
  }

  if (filters.nearT) {
    const stations = await loadStations().catch(() => null)
    if (!stations) return { status: 'stations' }
    // Every stop must be near a station; stops without coordinates can't be checked, so they fail.
    trails = trails.filter(
      (t) =>
        t.places.length > 0 &&
        t.places.every(
          (p) => p.latitude !== null && p.longitude !== null && stations.some((s) => milesBetween({ latitude: p.latitude!, longitude: p.longitude! }, s) <= NEAR_T_MILES),
        ),
    )
  }

  if (filters.sort === 'closest') {
    const here = await getHere().catch(() => 'denied' as const)
    if (here === 'denied') return { status: 'location' }
    trails = trails
      .flatMap((t) => {
        const p = start(t)
        return p ? [{ t, miles: milesBetween(here, { latitude: p.latitude!, longitude: p.longitude! }) }] : []
      })
      .filter((x) => x.miles <= filters.radius)
      .sort((a, b) => a.miles - b.miles)
      .map((x) => x.t)
  }

  return { status: 'ready', trails }
}

/** Your saved and started trails (reloaded when the screen regains focus) and a bookmark toggle. */
export function useSaving(userId: string | null) {
  const router = useRouter()
  const [saved, setSaved] = useState<{ userId: string; map: Map<string, SavedStatus> } | null>(null)

  useFocusEffect(
    useCallback(() => {
      if (!api || !userId) return
      let cancelled = false
      api
        .getSavedTrails()
        .then((list) => !cancelled && setSaved({ userId, map: new Map(list.map((t) => [t.id, t.status])) }))
        .catch(() => undefined)
      return () => {
        cancelled = true
      }
    }, [userId]),
  )

  const map = userId && saved?.userId === userId ? saved.map : new Map<string, SavedStatus>()

  const set = (trailId: string, status: SavedStatus | null) => {
    if (!userId) return
    setSaved((prev) => {
      const next = new Map(prev?.userId === userId ? prev.map : [])
      if (status) next.set(trailId, status)
      else next.delete(trailId)
      return { userId, map: next }
    })
  }

  async function toggle(trailId: string) {
    if (!api || !userId) {
      router.push('/sign-in')
      return
    }
    const current = map.get(trailId) ?? null
    if (current === 'in_progress') {
      router.push(`/trail/${trailId}`)
      return
    }
    tapLight()
    set(trailId, current ? null : 'saved')
    try {
      if (current) await api.unsaveTrail(trailId)
      else await api.saveTrail(trailId)
    } catch {
      set(trailId, current) // put it back if saving failed
    }
  }

  /** null when signed out. */
  const statusOf = (trailId: string): SavedStatus | null => (userId ? (map.get(trailId) ?? null) : null)

  return { statusOf, toggle }
}
