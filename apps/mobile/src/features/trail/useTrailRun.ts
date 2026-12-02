/**
 * Your run of a trail you've started, for the trail page's live mode: which stops you've
 * checked off (and when) or skipped, the timer (with pause) and your ticked crumbs. Stops,
 * times and the timer are kept on this phone only (AsyncStorage), never sent; crumbs are
 * saved to your account straight away (undone if saving fails). The next stop's index is
 * also written under the older `active-stop` key, which My Trails reads (readSavedStop).
 */
import { useCallback, useEffect, useRef, useState } from 'react'
import AsyncStorage from '@react-native-async-storage/async-storage'
import type { TrailDetail } from '@breadcrumb/contracts'
import { api } from '@/lib/api'

/** What this phone remembers about one run. Times are ISO strings. */
type RunState = {
  /** Stop id → when you checked it off (null when unknown, e.g. carried over from the older app). */
  done: Record<string, string | null>
  skipped: string[]
  /** When you started on this phone; null when unknown (started elsewhere), so no timer. */
  startedAt: string | null
  pausedAt: string | null
  /** Time spent paused before the current pause. */
  pausedMs: number
}

const EMPTY: RunState = { done: {}, skipped: [], startedAt: null, pausedAt: null, pausedMs: 0 }

const runKey = (userId: string, trailId: string) => `trail-run:${userId}:${trailId}`
const stopKey = (userId: string, trailId: string) => `active-stop:${userId}:${trailId}`

/** The stop (0-based) you were last on in a trail on this phone, or null if unknown. */
export async function readSavedStop(userId: string, trailId: string): Promise<number | null> {
  const saved = await AsyncStorage.getItem(stopKey(userId, trailId)).catch(() => null)
  const n = Number(saved)
  return saved !== null && Number.isInteger(n) && n >= 0 ? n : null
}

/** Reads this phone's run, carrying over the older app's "current stop" (earlier stops count as done). */
async function readRun(userId: string, trailId: string, trail: TrailDetail): Promise<RunState | null> {
  const raw = await AsyncStorage.getItem(runKey(userId, trailId)).catch(() => null)
  if (raw) {
    try {
      const parsed = JSON.parse(raw) as Partial<RunState>
      return { ...EMPTY, ...parsed, done: parsed.done ?? {}, skipped: parsed.skipped ?? [] }
    } catch {
      // A broken entry is replaced below.
    }
  }
  const old = await readSavedStop(userId, trailId)
  if (old === null) return null
  return { ...EMPTY, done: Object.fromEntries(trail.stops.slice(0, old).map((s) => [s.id, null])) }
}

/** Index of the first stop neither checked off nor skipped, or -1 when none is left. */
export function nextStopIndex(trail: TrailDetail, run: Pick<RunState, 'done' | 'skipped'>): number {
  return trail.stops.findIndex((s) => !(s.id in run.done) && !run.skipped.includes(s.id))
}

export function useTrailRun(trail: TrailDetail, userId: string | null, live: boolean) {
  const [run, setRun] = useState<RunState | null>(null)
  const [ticked, setTicked] = useState<Set<string>>(new Set())
  const [error, setError] = useState<string | null>(null)
  const [finishing, setFinishing] = useState(false)
  // Guards against double taps before React re-renders.
  const inFlight = useRef<Set<string>>(new Set())
  const trailId = trail.id

  // Load this phone's run and your ticked crumbs once the trail is live.
  useEffect(() => {
    if (!live || !userId) return
    let cancelled = false
    void readRun(userId, trailId, trail).then((saved) => !cancelled && setRun((prev) => prev ?? saved ?? EMPTY))
    api?.getTickedCrumbs(trailId).then(
      (ids) => !cancelled && setTicked(new Set(ids)),
      () => undefined,
    )
    return () => {
      cancelled = true
    }
    // The trail's stops only matter for carrying over the older app's state, read once.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [live, userId, trailId])

  /** Applies a change and saves it (and the next stop, for My Trails) on this phone. */
  const update = useCallback(
    (change: (prev: RunState) => RunState) => {
      if (!userId) return
      setRun((prev) => {
        const next = change(prev ?? EMPTY)
        void AsyncStorage.setItem(runKey(userId, trailId), JSON.stringify(next)).catch(() => undefined)
        const index = nextStopIndex(trail, next)
        void AsyncStorage.setItem(stopKey(userId, trailId), String(index < 0 ? trail.stops.length - 1 : index)).catch(() => undefined)
        return next
      })
    },
    [userId, trailId, trail],
  )

  const state = run ?? EMPTY
  const next = nextStopIndex(trail, state)

  /** Starts the timer (when you start the trail on this phone). */
  const begin = useCallback(() => update((prev) => (prev.startedAt ? prev : { ...prev, startedAt: new Date().toISOString() })), [update])

  /** Checks a stop off now (or again, keeping its first time). */
  const checkOff = useCallback(
    (stopId: string) =>
      update((prev) => ({
        ...prev,
        done: { ...prev.done, [stopId]: prev.done[stopId] ?? new Date().toISOString() },
        skipped: prev.skipped.filter((id) => id !== stopId),
        pausedAt: null,
        pausedMs: prev.pausedAt ? prev.pausedMs + (Date.now() - Date.parse(prev.pausedAt)) : prev.pausedMs,
      })),
    [update],
  )

  const skip = useCallback(
    (stopId: string) => update((prev) => ({ ...prev, skipped: prev.skipped.includes(stopId) ? prev.skipped : [...prev.skipped, stopId] })),
    [update],
  )

  /** Puts a checked-off or skipped stop back on the list. */
  const reopen = useCallback(
    (stopId: string) =>
      update((prev) => {
        const done = { ...prev.done }
        delete done[stopId]
        return { ...prev, done, skipped: prev.skipped.filter((id) => id !== stopId) }
      }),
    [update],
  )

  const togglePause = useCallback(
    () =>
      update((prev) =>
        prev.pausedAt
          ? { ...prev, pausedAt: null, pausedMs: prev.pausedMs + (Date.now() - Date.parse(prev.pausedAt)) }
          : { ...prev, pausedAt: new Date().toISOString() },
      ),
    [update],
  )

  /** Time on the trail so far, not counting pauses; null without a start time. */
  const elapsed = useCallback(
    (now = Date.now()) => {
      if (!state.startedAt) return null
      const pausedNow = state.pausedAt ? now - Date.parse(state.pausedAt) : 0
      return Math.max(0, now - Date.parse(state.startedAt) - state.pausedMs - pausedNow)
    },
    [state.startedAt, state.pausedAt, state.pausedMs],
  )

  /** Ticks or unticks a crumb right away, then saves; undoes it if saving fails. */
  async function toggleCrumb(crumbId: string) {
    if (!api || inFlight.current.has(crumbId)) return
    inFlight.current.add(crumbId)
    const on = !ticked.has(crumbId)
    const apply = (value: boolean) =>
      setTicked((prev) => {
        const nextSet = new Set(prev)
        if (value) nextSet.add(crumbId)
        else nextSet.delete(crumbId)
        return nextSet
      })
    apply(on)
    setError(null)
    try {
      await api.setCrumb(crumbId, on)
    } catch {
      apply(!on)
      setError('That crumb didn’t save. Check your connection and try again.')
    } finally {
      inFlight.current.delete(crumbId)
    }
  }

  /** Marks the trail finished and forgets this phone's run. Resolves true when it worked. */
  async function finish(): Promise<boolean> {
    if (!api || !userId || inFlight.current.has('finish')) return false
    inFlight.current.add('finish')
    setFinishing(true)
    setError(null)
    try {
      await api.trailAction(trailId, 'finish')
      void AsyncStorage.multiRemove([runKey(userId, trailId), stopKey(userId, trailId)]).catch(() => undefined)
      return true
    } catch {
      setError('Couldn’t finish the trail. Check your connection and try again.')
      return false
    } finally {
      inFlight.current.delete('finish')
      setFinishing(false)
    }
  }

  return {
    loaded: run !== null,
    done: state.done,
    skipped: state.skipped,
    next,
    paused: state.pausedAt !== null,
    begin,
    checkOff,
    skip,
    reopen,
    togglePause,
    elapsed,
    ticked,
    toggleCrumb,
    error,
    finish,
    finishing,
  }
}

export type TrailRun = ReturnType<typeof useTrailRun>
