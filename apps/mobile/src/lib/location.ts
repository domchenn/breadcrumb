/**
 * Where you are, for Explore's Closest sort: asks for location while the app is open
 * (when-in-use) and reads it once. The position is used on the phone only, kept in
 * memory, never stored or sent to Breadcrumb (owner's privacy rule for location). Home's
 * city name comes from the phone's own geocoder (cityOf).
 */
import * as Location from 'expo-location'

export type Here = { latitude: number; longitude: number }

/** Your position, or 'denied' when you said no (or location is off). */
export async function getHere(): Promise<Here | 'denied'> {
  const permission = await Location.requestForegroundPermissionsAsync()
  if (!permission.granted) return 'denied'
  const last = await Location.getLastKnownPositionAsync({ maxAge: 5 * 60_000 })
  const position = last ?? (await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }))
  return { latitude: position.coords.latitude, longitude: position.coords.longitude }
}

/** Your position only if location is already allowed (never asks); null otherwise. Used by Explore's distances. */
export async function getHereIfAllowed(): Promise<Here | null> {
  const permission = await Location.getForegroundPermissionsAsync().catch(() => null)
  if (!permission?.granted) return null
  const last = await Location.getLastKnownPositionAsync({ maxAge: 10 * 60_000 }).catch(() => null)
  return last ? { latitude: last.coords.latitude, longitude: last.coords.longitude } : null
}

/** The city (or town) you're in, from the phone's geocoder; null when it can't tell. Never stored. */
export async function cityOf(here: Here): Promise<string | null> {
  const [place] = await Location.reverseGeocodeAsync(here).catch(() => [])
  return place?.city ?? place?.subregion ?? null
}
