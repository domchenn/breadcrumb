/**
 * Saved places: single places a person keeps for later (Saved → Places in the app),
 * private to them. GET and POST /v1/me/saved-places, DELETE /v1/me/saved-places/:placeId.
 * A place carries its own details, from Apple's search or an itinerary's stop; places
 * someone typed in themselves have no coordinates. Saving one twice returns the first.
 */
import { z } from 'zod'

export const SavePlaceBody = z
  .object({
    name: z.string().trim().min(1).max(200),
    address: z.string().max(300).nullable().optional(),
    latitude: z.number().min(-90).max(90).nullable().optional(),
    longitude: z.number().min(-180).max(180).nullable().optional(),
    neighborhood: z.string().max(80).nullable().optional(),
    /** Apple's kind of place, e.g. "Cafe". */
    kind: z.string().max(60).nullable().optional(),
  })
  .strict()
  .refine((p) => (p.latitude ?? null) === null === ((p.longitude ?? null) === null), { message: 'Send both coordinates, or neither.' })
export type SavePlaceBody = z.infer<typeof SavePlaceBody>

export const SavedPlace = z.object({
  id: z.uuid(),
  name: z.string(),
  address: z.string().nullable(),
  latitude: z.number().nullable(),
  longitude: z.number().nullable(),
  neighborhood: z.string().nullable(),
  kind: z.string().nullable(),
  savedAt: z.string(),
})
export type SavedPlace = z.infer<typeof SavedPlace>

/** GET /v1/me/saved-places: newest first. */
export const SavedPlaceList = z.object({ places: z.array(SavedPlace) })
export type SavedPlaceList = z.infer<typeof SavedPlaceList>

export const SavedPlaceParams = z.object({ placeId: z.uuid() })

/** DELETE /v1/me/saved-places/:placeId response (also when it was already gone). */
export const SavedPlaceRemoved = z.object({ removed: z.literal(true) })
export type SavedPlaceRemoved = z.infer<typeof SavedPlaceRemoved>
