/**
 * Real routes between a trail's stops, from Apple (modules/apple-directions): for each
 * stop reached on foot, by bike or by car, the line from the previous stop and its time.
 * Bus, T and ferry legs (Apple has no transit route lines) and stops without coordinates
 * get nothing: we never draw straight lines or invent times (PRD §5.5). Routes are cached while the app runs and fetched one
 * at a time, spaced out across the app (Apple limits how fast apps may ask). Only stop coordinates go to Apple.
 */
import { useEffect, useState } from 'react'
import type { TrailStop, TravelMode } from '@breadcrumb/contracts'
import { TRAVEL_LABELS } from '@/lib/trailFormat'
import { AppleDirections, type RoutedMode, type TravelRoute } from '../../modules/apple-directions'

export type { RoutedMode, TravelRoute }

/** The travel modes Apple can draw a route for. */
export function routedMode(mode: TravelMode | null | undefined): RoutedMode | null {
  return mode === 'walk' || mode === 'bike' || mode === 'drive' ? mode : null
}

export type Point = { latitude: number; longitude: number }

const cache = new Map<string, Promise<TravelRoute | null>>()

/** Apple allows about 50 route requests a minute per app; leave room under that. */
const SPACING_MS = 1300
let queue: Promise<unknown> = Promise.resolve()

/** Runs route requests one after another, spaced out, across the whole app. */
function queued<T>(task: () => Promise<T>): Promise<T> {
  const run = queue.then(task, task)
  queue = run.then(
    () => new Promise((resolve) => setTimeout(resolve, SPACING_MS)),
    () => new Promise((resolve) => setTimeout(resolve, SPACING_MS)),
  )
  return run
}

/** Apple's route between two points for that mode (cached), or null. */
export function routeBetween(from: Point, to: Point, mode: RoutedMode): Promise<TravelRoute | null> {
  if (!AppleDirections) return Promise.resolve(null)
  const native = AppleDirections
  const key = `${mode}:${from.latitude},${from.longitude}>${to.latitude},${to.longitude}`
  let route = cache.get(key)
  if (!route) {
    const leg = { fromLatitude: from.latitude, fromLongitude: from.longitude, toLatitude: to.latitude, toLongitude: to.longitude, mode }
    route = queued(() => native.route(leg)).catch(() => {
      cache.delete(key) // a failure (e.g. offline) is retried next time
      return null
    })
    cache.set(key, route)
  }
  return route
}

/** What routing needs from a stop: a trail's stops, or Make a trail's draft stops. */
export type RoutableStop = Pick<TrailStop, 'id' | 'latitude' | 'longitude' | 'travelModeToStop'>

/** Routes keyed by the id of the stop they arrive at. Fills in as Apple answers. */
export function useStopRoutes(stops: RoutableStop[]): Record<string, TravelRoute> {
  const [routes, setRoutes] = useState<{ key: string; value: Record<string, TravelRoute> }>({ key: '', value: {} })
  const key = stops.map((s) => `${s.id}:${s.latitude},${s.longitude}:${s.travelModeToStop}`).join('|')

  useEffect(() => {
    if (!AppleDirections) return
    let cancelled = false
    ;(async () => {
      const found: Record<string, TravelRoute> = {}
      for (let i = 1; i < stops.length; i++) {
        const from = stops[i - 1]!
        const to = stops[i]!
        const mode = routedMode(to.travelModeToStop)
        const routable = mode !== null && from.latitude !== null && from.longitude !== null && to.latitude !== null && to.longitude !== null
        if (!routable) continue
        const route = await routeBetween(
          { latitude: from.latitude!, longitude: from.longitude! },
          { latitude: to.latitude!, longitude: to.longitude! },
          mode,
        )
        if (cancelled) return
        if (route && route.coordinates.length > 1) {
          found[to.id] = route
          setRoutes({ key, value: { ...found } })
        }
      }
    })()
    return () => {
      cancelled = true
    }
    // `key` captures everything about the stops that matters.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])

  return routes.key === key ? routes.value : {}
}

const ROUTE_WORDS: Record<RoutedMode, string> = { walk: 'walk', bike: 'bike ride', drive: 'drive' }

/** 240 s → "4 min walk" / "4 min bike ride" / "4 min drive"; rounds up so it's never shorter than Apple says. */
export function routeMinutes(route: TravelRoute, mode: RoutedMode): string {
  return `${Math.max(1, Math.ceil(route.seconds / 60))} min ${ROUTE_WORDS[mode]}`
}

/** How a stop is reached: Apple's time when it gave a route ("4 min walk"), else the mode ("Take the T here"). */
export function legLabel(mode: TravelMode | null, route: TravelRoute | undefined): string | null {
  if (!mode) return null
  const routed = routedMode(mode)
  return route && routed ? routeMinutes(route, routed) : TRAVEL_LABELS[mode]
}
