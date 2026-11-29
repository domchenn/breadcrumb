/**
 * Who you follow (GET /v1/me/following-ids), shared by every screen that shows Follow
 * buttons, with follow() / unfollow() that update it straight away and undo on
 * failure. Empty and inert when signed out.
 */
import { useCallback, useEffect, useState } from 'react'
import { api } from '@/lib/api'
import { useSession } from '@/lib/session'

export function useFollowing() {
  const userId = useSession().session?.user.id ?? null
  const [ids, setIds] = useState<{ userId: string; set: Set<string> } | null>(null)
  const [pending, setPending] = useState<Set<string>>(new Set())

  useEffect(() => {
    if (!api || !userId) return
    let cancelled = false
    api.getFollowingIds().then(
      (list) => !cancelled && setIds({ userId, set: new Set(list) }),
      () => undefined,
    )
    return () => {
      cancelled = true
    }
  }, [userId])

  const following = userId && ids?.userId === userId ? ids.set : new Set<string>()

  const setFollowing = useCallback(
    async (personId: string, on: boolean) => {
      if (!api || !userId) return false
      const apply = (value: boolean) =>
        setIds((prev) => {
          const next = new Set(prev?.userId === userId ? prev.set : [])
          if (value) next.add(personId)
          else next.delete(personId)
          return { userId, set: next }
        })
      apply(on)
      setPending((p) => new Set(p).add(personId))
      try {
        await api.setFollowing(personId, on)
        return true
      } catch {
        apply(!on)
        return false
      } finally {
        setPending((p) => {
          const next = new Set(p)
          next.delete(personId)
          return next
        })
      }
    },
    [userId],
  )

  return { following, pending, setFollowing, signedIn: userId !== null, me: userId }
}
