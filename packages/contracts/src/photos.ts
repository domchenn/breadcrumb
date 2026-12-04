/**
 * Photos contract (M16a): a trail's public photos (GET /v1/trails/:trailId/photos,
 * sign-in optional), adding one (POST, the image itself as the request body, with an
 * optional caption and stop in the query) and deleting your own
 * (DELETE /v1/photos/:photoId), and your own photos across trails (GET /v1/me/photos). The API re-encodes every upload as a clean JPEG with
 * no location or camera data. Same data as the web's lib/api/photos.ts.
 */
import { z } from 'zod'
import { TrailCreator } from './trails.js'

const Uuid = z.uuid()

export const TrailPhoto = z.object({
  id: Uuid,
  url: z.string(),
  caption: z.string().nullable(),
  createdAt: z.string(),
  /** The stop it was taken at, if it was added from a stop on Active trail. */
  stopId: Uuid.nullable(),
  uploader: TrailCreator.nullable(),
})
export type TrailPhoto = z.infer<typeof TrailPhoto>

/**
 * The trail's thumbnail first (its creator's pick, if any), then each uploader's chosen
 * order, then newest first. `coverPhotoId` is that pick, or null (missing from older APIs).
 */
export const TrailPhotoList = z.object({ photos: z.array(TrailPhoto), coverPhotoId: Uuid.nullable().optional() })

/** One of your own photos (GET /v1/me/photos), with the trail and stop it was taken at. */
export const MyPhoto = TrailPhoto.extend({
  trail: z.object({ id: Uuid, title: z.string() }),
  /** The stop's place name, if it was added at a stop. */
  stopName: z.string().nullable(),
})
export type MyPhoto = z.infer<typeof MyPhoto>

/** GET /v1/me/photos: your photos on trails you can still see, newest first (the You tab's Crumbs). */
export const MyPhotoList = z.object({ photos: z.array(MyPhoto) })
export type MyPhotoList = z.infer<typeof MyPhotoList>
export type TrailPhotoList = z.infer<typeof TrailPhotoList>

/** POST /v1/trails/:trailId/photos query. The stop must be on this trail. */
export const AddPhotoQuery = z
  .object({ caption: z.string().max(300).optional(), stopId: Uuid.optional() })
  .strict()
export type AddPhotoQuery = z.infer<typeof AddPhotoQuery>

/** POST /v1/trails/:trailId/photos response (201). */
export const PhotoAdded = z.object({ photo: TrailPhoto })
export type PhotoAdded = z.infer<typeof PhotoAdded>

export const PhotoParams = z.object({ photoId: Uuid })
export type PhotoParams = z.infer<typeof PhotoParams>

/** DELETE /v1/photos/:photoId response. */
export const PhotoDeleted = z.object({ id: Uuid, deleted: z.literal(true) })
export type PhotoDeleted = z.infer<typeof PhotoDeleted>

/** PUT /v1/trails/:trailId/cover (the trail's creator): one of its photos as the thumbnail, or null for none. */
export const TrailCover = z.object({ photoId: Uuid.nullable() }).strict()
export type TrailCover = z.infer<typeof TrailCover>

/** PUT /v1/trails/:trailId/photo-order: your own photos on that trail, first to last (others keep theirs). */
export const PhotoOrderBody = z.object({ photoIds: z.array(Uuid).max(50) }).strict()
export type PhotoOrderBody = z.infer<typeof PhotoOrderBody>

export const PhotoOrderSaved = z.object({ ordered: z.number().int().min(0) })
export type PhotoOrderSaved = z.infer<typeof PhotoOrderSaved>

/** Image types the upload accepts as its Content-Type (HEIC is refused after decoding). */
export const PHOTO_CONTENT_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/avif', 'image/heic', 'image/heif'] as const
