/**
 * A trail's photos you can see (GET /v1/trails/:id/photos), for the trail page and its
 * stops. add() takes a photo or picks one from the library, shrinks it
 * to 1600 px as a fresh JPEG on the phone (under the API's 5 MB limit, with no location
 * or camera data; the API cleans it again) and uploads it, at a stop ("At <place>") or
 * for the whole trail. remove() deletes one of yours. Adding needs a saved, started or
 * finished trail (the API checks).
 */
import { useCallback, useState } from 'react'
import { useFocusEffect } from 'expo-router'
import * as ImagePicker from 'expo-image-picker'
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator'
import type { TrailPhoto, TrailStop } from '@breadcrumb/contracts'
import type { PhotoSource } from '@/components/PhotoStrip'
import { refreshCardPhotos } from '@/features/explore/FeedCard'
import { api, statusOf } from '@/lib/api'


/** Longest side of an uploaded photo, as the API stores it. */
const MAX_SIDE = 1600

/** A picked photo shrunk to MAX_SIDE as a fresh JPEG (no location or camera data). */
async function shrink(asset: ImagePicker.ImagePickerAsset): Promise<string> {
  const context = ImageManipulator.manipulate(asset.uri)
  if (Math.max(asset.width, asset.height) > MAX_SIDE) {
    context.resize(asset.width >= asset.height ? { width: MAX_SIDE } : { height: MAX_SIDE })
  }
  const image = await context.renderAsync()
  const saved = await image.saveAsync({ compress: 0.82, format: SaveFormat.JPEG })
  return saved.uri
}

/**
 * Asks for the camera or the library, then returns small clean JPEGs' file URIs (empty if
 * cancelled). From the library you can pick up to `limit` at once, in the order tapped;
 * the camera takes one. Used by Make a trail.
 */
export async function pickPhotos(source: PhotoSource, limit: number): Promise<string[] | 'denied'> {
  const permission =
    source === 'camera' ? await ImagePicker.requestCameraPermissionsAsync() : await ImagePicker.requestMediaLibraryPermissionsAsync()
  if (!permission.granted) return 'denied'
  const options: ImagePicker.ImagePickerOptions = {
    mediaTypes: ['images'],
    quality: 1,
    exif: false,
    ...(source === 'library' && limit > 1 ? { allowsMultipleSelection: true, selectionLimit: limit, orderedSelection: true } : {}),
  }
  const result = source === 'camera' ? await ImagePicker.launchCameraAsync(options) : await ImagePicker.launchImageLibraryAsync(options)
  if (result.canceled) return []
  return Promise.all(result.assets.slice(0, limit).map(shrink))
}

/** One photo (camera or library), as pickPhotos; null if cancelled. Used by the trail page. */
export async function pickPhoto(source: PhotoSource): Promise<string | null | 'denied'> {
  const picked = await pickPhotos(source, 1)
  return picked === 'denied' ? 'denied' : (picked[0] ?? null)
}

export function useTrailPhotos(trailId: string, userId: string | null) {
  const [photos, setPhotos] = useState<TrailPhoto[]>([])
  /** The stop a photo is uploading for, if any. */
  const [uploading, setUploading] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  // Reloaded whenever the screen comes back into view (e.g. after adding photos on the trail).
  useFocusEffect(
    useCallback(() => {
      if (!api) return
      let cancelled = false
      api.getTrailPhotos(trailId).then(
        (all) => !cancelled && setPhotos(all),
        () => undefined,
      )
      return () => {
        cancelled = true
      }
    }, [trailId]),
  )

  /** Loads the photos again now (e.g. after blocking someone). */
  const reload = useCallback(() => {
    api?.getTrailPhotos(trailId).then(setPhotos, () => undefined)
  }, [trailId])

  const add = useCallback(
    /** Resolves with the uploaded photo, or null when cancelled or it failed (see `error`). */
    async (stop: TrailStop | null, source: PhotoSource): Promise<TrailPhoto | null> => {
      if (!api) return null
      setError(null)
      let uri: string | null | 'denied'
      try {
        uri = await pickPhoto(source)
      } catch {
        setError('Couldn’t open that photo. Try another one.')
        return null
      }
      if (uri === 'denied') {
        setError(source === 'camera' ? 'Allow camera access in Settings to take photos.' : 'Allow photo access in Settings to add photos.')
        return null
      }
      if (!uri) return null
      setUploading(stop?.id ?? 'trail')
      try {
        const image = await (await fetch(uri)).blob()
        const photo = await api.addTrailPhoto(
          trailId,
          image,
          stop ? { stopId: stop.id, caption: `At ${stop.placeName}`.slice(0, 300) } : {},
        )
        setPhotos((prev) => [photo, ...prev])
        refreshCardPhotos(trailId)
        return photo
      } catch (err) {
        setError(statusOf(err) === 413 ? 'That photo is too big. Try another one.' : 'Your photo didn’t upload. Check your connection and try again.')
        return null
      } finally {
        setUploading(null)
      }
    },
    [trailId],
  )

  const remove = useCallback(async (photo: TrailPhoto) => {
    if (!api) return
    const before = photos
    setPhotos((prev) => prev.filter((p) => p.id !== photo.id))
    try {
      await api.deletePhoto(photo.id)
      refreshCardPhotos(trailId)
    } catch {
      setPhotos(before)
      setError('Couldn’t delete that photo. Try again.')
    }
  }, [photos, trailId])

  /** Whether a photo is one of yours (you can delete it). */
  const isMine = useCallback((photo: TrailPhoto) => userId !== null && photo.uploader?.id === userId, [userId])

  return { photos, uploading, error, add, remove, isMine, reload }
}
