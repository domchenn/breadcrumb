/**
 * Whether two places are the same one: the same name (accents, "&" and punctuation
 * aside) and not somewhere else, so a chain's other branch is a different place. A place
 * without a pin matches by name. Used by saved places and Make's suggestions. No React.
 */
import { milesBetween } from './mbta'

export type Spot = { name: string; latitude: number | null; longitude: number | null }

/** Two places with the same name this close are the same place. */
export const SAME_MILES = 0.15

/** "Trident Booksellers & Café" and "… and Cafe" are one name. */
export const nameKey = (name: string) =>
  name
    .normalize('NFD')
    .toLowerCase()
    .replace(/&/g, 'and')
    .replace(/[^\p{L}\p{N}]/gu, '')

/** Miles between two places in a straight line, or null when either has no pin. */
export function milesApart(a: Spot, b: Spot): number | null {
  if (a.latitude === null || a.longitude === null || b.latitude === null || b.longitude === null) return null
  return milesBetween({ latitude: a.latitude, longitude: a.longitude }, { latitude: b.latitude, longitude: b.longitude })
}

export const samePlace = (a: Spot, b: Spot) => nameKey(a.name) === nameKey(b.name) && (milesApart(a, b) ?? 0) <= SAME_MILES
