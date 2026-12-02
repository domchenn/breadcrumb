/**
 * Where you are, for Explore's Closest sort: asks for location while the app is open
 * (when-in-use) and reads it once. The position is used on the phone only, kept in
 * memory, never stored or sent (owner's privacy rule for location).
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
