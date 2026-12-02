/**
 * Follow / Following for one person, using the shared useFollowing() state. Hidden for
 * yourself; signed out, it opens Log in. A failed change is undone with an alert.
 */
import { Alert } from 'react-native'
import { useRouter } from 'expo-router'
import { Button } from '@/components/Button'
import type { useFollowing } from './useFollowing'

export function FollowButton({
  personId,
  follows,
  label,
  small = false,
}: {
  personId: string
  follows: ReturnType<typeof useFollowing>
  label?: string
  /** A 34 pt ink pill (the trail page's creator row). */
  small?: boolean
}) {
  const router = useRouter()
  if (follows.me === personId) return null
  const on = follows.following.has(personId)
  return (
    <Button
      label={on ? 'Following' : (label ?? 'Follow')}
      variant={on ? 'secondary' : small ? 'dark' : 'primary'}
      size={small ? 'small' : 'regular'}
      disabled={follows.pending.has(personId)}
      onPress={async () => {
        if (!follows.signedIn) return router.push('/sign-in')
        const ok = await follows.setFollowing(personId, !on)
        if (!ok) Alert.alert('That didn’t go through', 'Check your connection and try again.')
      }}
    />
  )
}
