/**
 * JavaScript side of the local apple-directions module (ios/AppleDirectionsModule.swift):
 * place search, nearby places, walking / cycling / driving routes and small map snapshots from Apple MapKit.
 * null on platforms without it (Android, web, or a build made before the module existed),
 * so callers simply draw no route.
 */
import { requireOptionalNativeModule } from 'expo'

/** The ways Apple can route (it has no transit route lines). */
export type RoutedMode = 'walk' | 'bike' | 'drive'

export type TravelRoute = {
  seconds: number
  meters: number
  coordinates: { latitude: number; longitude: number }[]
}

export type FoundPlace = {
  name: string
  address: string
  latitude: number
  longitude: number
  /** The area Apple puts it in (e.g. "Back Bay"), or null. */
  neighborhood: string | null
  /** Apple's kind of place without its prefix ("Cafe", "Park", "Museum"…), or null. Missing on older builds. */
  kind?: string | null
}

/** One Apple Maps-style suggestion while typing (a place or an address). */
export type PlaceSuggestion = { title: string; subtitle: string }

type AppleDirectionsNative = {
  /** Up to 15 suggestions for a half-typed query near the given point. Missing on older builds. */
  suggestPlaces?(query: string, nearLatitude: number, nearLongitude: number): Promise<PlaceSuggestion[]>
  /** The place behind one of the last suggestions, or null. Missing on older builds. */
  resolveSuggestion?(title: string, subtitle: string): Promise<FoundPlace | null>
  /** Up to 15 places matching `query` near the given point. */
  searchPlaces(query: string, nearLatitude: number, nearLongitude: number): Promise<FoundPlace[]>
  /** Up to 25 cafés, parks, museums and other stop-worthy places within `radius` meters. Missing on older builds. */
  nearbyPlaces?(latitude: number, longitude: number, radius: number): Promise<FoundPlace[]>
  route(leg: { fromLatitude: number; fromLongitude: number; toLatitude: number; toLongitude: number; mode: RoutedMode }): Promise<TravelRoute | null>
  /** A cached PNG (file URL) of a real map around the points, with a dot on each; null on failure. */
  snapshot(request: {
    /** Names the cached file: unique per trail and its stops. */
    key: string
    latitudes: number[]
    longitudes: number[]
    width: number
    height: number
    dotHex: string
    startHex: string
    /** Real routes drawn under the dots, one array per line. */
    lineLatitudes?: number[][]
    lineLongitudes?: number[][]
    lineHex?: string
    /** Only return an already-made image (null if there isn't one). */
    cachedOnly?: boolean
  }): Promise<string | null>
}

export const AppleDirections = requireOptionalNativeModule<AppleDirectionsNative>('AppleDirections')
