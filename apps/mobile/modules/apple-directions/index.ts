/**
 * JavaScript side of the local apple-directions module (ios/AppleDirectionsModule.swift):
 * place search, walking routes and small map snapshots from Apple MapKit.
 * null on platforms without it (Android, web, or a build made before the module existed),
 * so callers simply draw no route.
 */
import { requireOptionalNativeModule } from 'expo'

export type WalkingRoute = {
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
}

type AppleDirectionsNative = {
  /** Up to 15 places matching `query` near the given point. */
  searchPlaces(query: string, nearLatitude: number, nearLongitude: number): Promise<FoundPlace[]>
  walkingRoute(fromLatitude: number, fromLongitude: number, toLatitude: number, toLongitude: number): Promise<WalkingRoute | null>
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
