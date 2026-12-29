/**
 * Choices kept on this phone for each account: who sees a new itinerary unless you change
 * it, and which maps app is picked first. Not sent to the API, so another phone starts
 * with the defaults. `prefs` is null until they've been read, so Make can wait instead of
 * posting to everyone by mistake. Used by Settings, Make and the Open in Maps sheet.
 */
import { useEffect, useSyncExternalStore } from 'react'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { TrailVisibility } from '@breadcrumb/contracts'
import type { MapsApp } from './mapsLinks'
import { useSession } from './session'

export type Preferences = { visibility: TrailVisibility; mapsApp: MapsApp }

const DEFAULTS: Preferences = { visibility: 'public', mapsApp: 'apple' }
const storageKey = (userId: string) => `preferences:${userId}`

const known = new Map<string, Preferences>()
const listeners = new Set<() => void>()
const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => void listeners.delete(listener)
}

function put(userId: string, prefs: Preferences | null) {
  if (prefs) known.set(userId, prefs)
  else known.delete(userId)
  listeners.forEach((listener) => listener())
}

async function read(userId: string): Promise<Preferences> {
  try {
    const saved = JSON.parse((await AsyncStorage.getItem(storageKey(userId))) ?? '{}') as Partial<Preferences>
    const visibility = TrailVisibility.safeParse(saved.visibility)
    return {
      visibility: visibility.success ? visibility.data : DEFAULTS.visibility,
      mapsApp: saved.mapsApp === 'google' ? 'google' : DEFAULTS.mapsApp,
    }
  } catch {
    return DEFAULTS
  }
}

export function usePreferences() {
  const userId = useSession().session?.user.id ?? null
  const prefs = useSyncExternalStore(subscribe, () => (userId ? (known.get(userId) ?? null) : null))

  useEffect(() => {
    if (!userId || known.has(userId)) return
    void read(userId).then((saved) => {
      if (!known.has(userId)) put(userId, saved)
    })
  }, [userId])

  /** Shows straight away; throws if the phone couldn't keep it, after putting it back. */
  async function change(patch: Partial<Preferences>) {
    if (!userId || !prefs) return
    const next = { ...prefs, ...patch }
    put(userId, next)
    try {
      await AsyncStorage.setItem(storageKey(userId), JSON.stringify(next))
    } catch (error) {
      put(userId, prefs)
      throw error
    }
  }

  return { prefs, change }
}

/** Removes an account's choices from this phone, once the account is deleted. */
export async function forgetPreferences(userId: string) {
  put(userId, null)
  await AsyncStorage.removeItem(storageKey(userId)).catch(() => undefined)
}
