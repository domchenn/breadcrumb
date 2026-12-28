/**
 * Your saved places (GET / POST / DELETE /v1/me/saved-places), private to you: reloaded
 * when the screen regains focus, with a bookmark toggle that shows straight away and is
 * put back if saving fails. find() matches a stop or search result to a saved place
 * (lib/samePlace). Used by Saved's Places tab and the itinerary page's stops.
 */
import { useCallback, useRef, useState } from 'react'
import { Alert } from 'react-native'
import { useFocusEffect, useRouter } from 'expo-router'
import type { SavedPlace, SavePlaceBody } from '@breadcrumb/contracts'
import { api } from '@/lib/api'
import { tapLight } from '@/lib/haptics'
import { samePlace, type Spot } from '@/lib/samePlace'
import { useSession } from '@/lib/session'

type State = { userId: string; places: SavedPlace[] | null; failed: boolean }

const spotOf = (p: SavePlaceBody): Spot => ({ name: p.name, latitude: p.latitude ?? null, longitude: p.longitude ?? null })

export function useSavedPlaces() {
  const router = useRouter()
  const userId = useSession().session?.user.id ?? null
  const [state, setState] = useState<State | null>(null)
  /** Places being saved or removed, so a second tap waits for the first. */
  const pending = useRef(new Set<string>())

  const reload = useCallback(async () => {
    if (!api || !userId) return
    try {
      const places = await api.getSavedPlaces()
      setState({ userId, places, failed: false })
    } catch {
      // Keep what's already showing; only an empty screen needs the error.
      setState((prev) => (prev?.userId === userId && prev.places ? prev : { userId, places: null, failed: true }))
    }
  }, [userId])

  useFocusEffect(
    useCallback(() => {
      void reload()
    }, [reload]),
  )

  const current = state?.userId === userId ? state : null
  const places = current?.places ?? null
  const change = (edit: (list: SavedPlace[]) => SavedPlace[]) =>
    setState((prev) => (userId ? { userId, places: edit((prev?.userId === userId ? prev.places : null) ?? []), failed: false } : prev))

  const find = (place: Spot) => places?.find((p) => samePlace(p, place)) ?? null

  /** Saves a place, or removes it when it's already saved. */
  async function toggle(place: SavePlaceBody) {
    if (!api || !userId) return void router.push('/sign-in')
    const key = place.name
    if (pending.current.has(key)) return
    pending.current.add(key)
    tapLight()
    const saved = find(spotOf(place))
    try {
      if (saved) {
        change((list) => list.filter((p) => p.id !== saved.id))
        await api.removeSavedPlace(saved.id)
      } else {
        const temporary: SavedPlace = {
          ...spotOf(place),
          id: `new:${key}`,
          address: place.address ?? null,
          neighborhood: place.neighborhood ?? null,
          kind: place.kind ?? null,
          savedAt: new Date().toISOString(),
        }
        change((list) => [temporary, ...list])
        const added = await api.savePlace(place)
        change((list) => [added, ...list.filter((p) => p.id !== temporary.id && p.id !== added.id)])
      }
    } catch {
      change((list) => (saved ? [saved, ...list].sort((a, b) => b.savedAt.localeCompare(a.savedAt)) : list.filter((p) => p.id !== `new:${key}`)))
      Alert.alert(saved ? 'Couldn’t remove that place' : 'Couldn’t save that place', 'Check your connection and try again.')
    } finally {
      pending.current.delete(key)
    }
  }

  return { places, failed: current?.failed ?? false, reload, find, toggle }
}
