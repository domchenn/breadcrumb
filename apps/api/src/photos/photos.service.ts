/**
 * Trail photos (M16a; private storage since photo privacy step 2), run as the caller,
 * so the existing rules still decide everything:
 * - reading: RLS shows a trail's photos wherever the trail is visible, and each comes
 *   with a link: a signed link that expires after an hour for photos in the private
 *   `photos` bucket, the public link for older photos (photo-files);
 * - adding: the image is cleaned first (image-cleaner: a JPEG with no GPS or other
 *   metadata), stored in the private bucket as "<trail id>/<random>.jpg" (no user id;
 *   storage policy: the trail's creator, or with it saved, started or finished), then
 *   recorded in quest_photos (same rule in RLS; the stop must be on that trail). If recording
 *   fails, the stored file is removed again;
 * - deleting: only your own photo (RLS), then its file;
 * - your photos: everything you uploaded, on trails you can still see, with the trail and stop.
 * Links are always made here, never taken from the client.
 */
import { ForbiddenException, Injectable, Logger, NotFoundException, UnprocessableEntityException } from '@nestjs/common'
import { randomUUID } from 'node:crypto'
import type { MyPhoto, TrailCreator, TrailPhoto } from '@breadcrumb/contracts'
import type { AuthUser } from '../auth/auth-user.js'
import { SupabaseClients } from '../supabase/supabase-clients.js'
import { cleanImage } from './image-cleaner.js'
import { PRIVATE_BUCKET, photoLinks, removePhotoFiles, type PhotoFile } from './photo-files.js'

const COLUMNS =
  'id, photo_url, storage_path, caption, created_at, stop_id, position, uploader:profiles!quest_photos_user_id_fkey(id, username, display_name, avatar_url)'
/** Progress statuses that may add photos (the quest_photos insert policy). */
const CAN_ADD = new Set(['saved', 'in_progress', 'completed'])
const NOT_STARTED = 'Start or save this trail before adding photos.'

type Row = PhotoFile & {
  id: string
  caption: string | null
  created_at: string
  stop_id: string | null
  position: number | null
  uploader: TrailCreator | null
}

/** The thumbnail first, then chosen positions (lower first), then newest first. */
export function orderPhotos<T extends { id: string; position: number | null; created_at: string }>(rows: T[], coverId: string | null): T[] {
  return [...rows].sort(
    (a, b) =>
      Number(b.id === coverId) - Number(a.id === coverId) ||
      (a.position ?? Infinity) - (b.position ?? Infinity) ||
      b.created_at.localeCompare(a.created_at),
  )
}

function fail(error: { code?: string; message?: string }): never {
  throw Object.assign(new Error(error.message ?? 'database error'), { code: error.code })
}

@Injectable()
export class PhotosService {
  private readonly logger = new Logger(PhotosService.name)

  constructor(private readonly clients: SupabaseClients) {}

  /** A trail's photos the caller can see, each with a link: the thumbnail first, then chosen order, then newest. */
  async list(trailId: string, user: AuthUser | null): Promise<{ photos: TrailPhoto[]; coverPhotoId: string | null }> {
    const db = this.clients.forUser(user)
    const [{ data, error }, { data: trail }] = await Promise.all([
      db.from('quest_photos').select(COLUMNS).eq('sidequest_id', trailId).order('created_at', { ascending: false }).returns<Row[]>(),
      db.from('sidequests').select('cover_photo_id').eq('id', trailId).returns<{ cover_photo_id: string | null }[]>().maybeSingle(),
    ])
    if (error) fail(error)
    const coverPhotoId = trail?.cover_photo_id ?? null
    const rows = orderPhotos(data, coverPhotoId)
    const links = await photoLinks(db, rows)
    const photos = rows.flatMap((row) => {
      const url = links.get(row)
      return url ? [this.toPhoto(row, url)] : []
    })
    return { photos, coverPhotoId: photos.some((p) => p.id === coverPhotoId) ? coverPhotoId : null }
  }

  /** Sets (or clears) a trail's thumbnail. Only its creator can (RLS); the photo must be on that trail (trigger). */
  async setCover(trailId: string, photoId: string | null, user: AuthUser): Promise<string | null> {
    const { data, error } = await this.clients
      .forUser(user)
      .from('sidequests')
      .update({ cover_photo_id: photoId })
      .eq('id', trailId)
      .select('id')
      .returns<{ id: string }[]>()
    if (error?.code === '23514' || error?.code === '23503') throw new UnprocessableEntityException('Pick one of this trail’s photos.')
    if (error) fail(error)
    if (data.length === 0) throw new ForbiddenException('Only the trail’s creator can pick its thumbnail.')
    return photoId
  }

  /** Puts your own photos on a trail in this order (others are left alone). Returns how many were yours. */
  async setOrder(trailId: string, photoIds: string[], user: AuthUser): Promise<number> {
    const db = this.clients.forUser(user)
    const results = await Promise.all(
      [...new Set(photoIds)].map((id, position) =>
        db.from('quest_photos').update({ position }).eq('id', id).eq('sidequest_id', trailId).eq('user_id', user.id).select('id').returns<{ id: string }[]>(),
      ),
    )
    const failed = results.find((r) => r.error)
    if (failed?.error) fail(failed.error)
    return results.reduce((n, r) => n + (r.data?.length ?? 0), 0)
  }

  /**
   * Your own photos, newest first, each with its trail and stop. Trails now hidden from you are left out.
   * The trail link is named: sidequests.cover_photo_id is a second link between the two tables.
   */
  async mine(user: AuthUser): Promise<MyPhoto[]> {
    const db = this.clients.forUser(user)
    const { data, error } = await db
      .from('quest_photos')
      .select(`${COLUMNS}, trail:sidequests!quest_photos_sidequest_id_fkey(id, title), stop:sidequest_stops(place_name)`)
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .returns<(Row & { trail: { id: string; title: string } | null; stop: { place_name: string } | null })[]>()
    if (error) fail(error)
    const visible = data.filter((row) => row.trail !== null)
    const links = await photoLinks(db, visible)
    return visible.flatMap((row) => {
      const url = links.get(row)
      return url ? [{ ...this.toPhoto(row, url), trail: row.trail!, stopName: row.stop?.place_name ?? null }] : []
    })
  }

  /** Cleans, stores and records a photo; returns it. */
  async add(trailId: string, image: Buffer, options: { caption?: string; stopId?: string }, user: AuthUser): Promise<TrailPhoto> {
    const db = this.clients.forUser(user)
    // Refuse before doing any work when the database would refuse the row anyway: you
    // made the trail, or you've saved, started or finished it.
    const [{ data: progress, error: progressError }, { data: trail, error: trailError }] = await Promise.all([
      db
        .from('user_sidequests')
        .select('status')
        .eq('user_id', user.id)
        .eq('sidequest_id', trailId)
        .returns<{ status: string }[]>()
        .maybeSingle(),
      db.from('sidequests').select('creator_id').eq('id', trailId).returns<{ creator_id: string | null }[]>().maybeSingle(),
    ])
    if (progressError) fail(progressError)
    if (trailError) fail(trailError)
    const isCreator = trail?.creator_id === user.id
    if (!isCreator && (!progress || !CAN_ADD.has(progress.status))) throw new ForbiddenException(NOT_STARTED)

    const clean = await cleanImage(image)
    const path = `${trailId}/${randomUUID()}.jpg`
    const stored = await db.storage.from(PRIVATE_BUCKET).upload(path, clean, { contentType: 'image/jpeg', cacheControl: '3600', upsert: false })
    if (stored.error) {
      this.logger.warn(`photo upload refused: ${stored.error.message}`)
      throw new Error('storage upload failed')
    }

    const { data, error } = await db
      .from('quest_photos')
      .insert({ user_id: user.id, sidequest_id: trailId, storage_path: path, caption: options.caption?.trim() || null, stop_id: options.stopId ?? null })
      .select(COLUMNS)
      .returns<Row[]>()
      .single()
    if (error) {
      await this.removeFiles(db, [{ storage_path: path, photo_url: null }])
      if (error.code === '42501') throw new ForbiddenException(NOT_STARTED)
      if (error.code === '23514') throw new UnprocessableEntityException('That stop isn’t on this trail.')
      if (error.code === '23503') throw new NotFoundException('This trail isn’t available anymore.')
      fail(error)
    }
    const url = (await photoLinks(db, [data])).get(data)
    if (!url) throw new Error('could not sign the new photo')
    return this.toPhoto(data, url)
  }

  /** Deletes one of your own photos (the row, then its file). */
  async remove(photoId: string, user: AuthUser): Promise<{ id: string; deleted: true }> {
    const db = this.clients.forUser(user)
    const { data, error } = await db.from('quest_photos').delete().eq('id', photoId).select('photo_url, storage_path').returns<PhotoFile[]>()
    if (error) fail(error)
    if (data.length === 0) throw new NotFoundException('You can only delete your own photos.')
    await this.removeFiles(db, data)
    return { id: photoId, deleted: true }
  }

  private toPhoto(row: Row, url: string): TrailPhoto {
    return { id: row.id, url, caption: row.caption, createdAt: row.created_at, stopId: row.stop_id, uploader: row.uploader }
  }

  /** Best effort: the record is already gone, so a file that couldn't be removed is only logged. */
  private async removeFiles(db: Parameters<typeof removePhotoFiles>[0], files: PhotoFile[]) {
    for (const problem of await removePhotoFiles(db, files)) this.logger.warn(`couldn't remove a photo file: ${problem}`)
  }
}
