/**
 * Someone's profile (/person/:id, id or username): their name, @username, bio and
 * community, follower / following counts (tap for the lists), Follow / Following /
 * Follow back, and the trails of theirs you can see. A private account shows a note
 * until you're friends (a mutual follow). The … menu blocks them. Your own profile
 * sends you to the You tab. Someone who doesn't exist, or a block, shows "Not found".
 */
import { useCallback, useState } from 'react'
import { Pressable, ScrollView, StyleSheet, View } from 'react-native'
import { Stack, useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router'
import { MoreHorizontal } from 'lucide-react-native'
import type { FollowCounts, ProfileTrail, PublicProfile, Relationship } from '@breadcrumb/contracts'
import { AppText } from '@/components/AppText'
import { Avatar } from '@/components/PersonRow'
import { StateView } from '@/components/StateView'
import { TrailRow } from '@/components/TrailRow'
import { FollowButton } from '@/features/people/FollowButton'
import { useFollowing } from '@/features/people/useFollowing'
import { confirmBlock, personName } from '@/features/reports/contentActions'
import { api } from '@/lib/api'
import { colors, fonts, text } from '@/theme/tokens'

type Data = { profile: PublicProfile; counts: FollowCounts; trails: ProfileTrail[]; relationship: Relationship | null }
type State = { status: 'loading' } | { status: 'ready'; data: Data } | { status: 'missing' } | { status: 'error' }

async function fetchPerson(handle: string, signedIn: boolean): Promise<State> {
  if (!api) return { status: 'error' }
  try {
    const profile = await api.getProfile(handle)
    if (!profile) return { status: 'missing' }
    const [counts, trails, relationship] = await Promise.all([
      api.getFollowCounts(profile.id),
      api.getMadeTrails(profile.id),
      signedIn ? api.getRelationship(profile.id).catch(() => null) : Promise.resolve(null),
    ])
    return { status: 'ready', data: { profile, counts, trails, relationship } }
  } catch {
    return { status: 'error' }
  }
}

export default function PersonScreen() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const router = useRouter()
  const follows = useFollowing()
  const [state, setState] = useState<{ id: string; value: State } | null>(null)

  useFocusEffect(
    useCallback(() => {
      let cancelled = false
      fetchPerson(id, follows.signedIn).then((value) => !cancelled && setState({ id, value }))
      return () => {
        cancelled = true
      }
    }, [id, follows.signedIn]),
  )

  const current = state?.id === id ? state.value : { status: 'loading' as const }
  if (current.status === 'loading') return <StateView kind="loading" />
  if (current.status === 'missing') return <StateView kind="message" title="Not found" body="This person isn’t on Breadcrumb, or you can’t see their profile." />
  if (current.status === 'error') {
    return (
      <StateView
        kind="message"
        title="Couldn’t load this profile"
        body="Check your connection and try again."
        action={{ label: 'Try again', onPress: () => void fetchPerson(id, follows.signedIn).then((value) => setState({ id, value })) }}
      />
    )
  }

  const { profile, counts, trails, relationship } = current.data
  if (profile.id === follows.me) {
    return <StateView kind="message" title="That’s you" body="Your profile is on the You tab." action={{ label: 'Go to You', onPress: () => router.replace('/me') }} />
  }
  const following = follows.following.has(profile.id)
  const friends = following && relationship?.followsYou === true
  const hidden = profile.is_private && !friends

  return (
    <ScrollView contentContainerStyle={styles.content}>
      <Stack.Screen
        options={{
          title: personName(profile),
          headerRight: follows.signedIn
            ? () => (
                <Pressable accessibilityRole="button" accessibilityLabel="More" hitSlop={10} onPress={() => confirmBlock(profile, () => router.back())}>
                  <MoreHorizontal size={22} color={colors.ink} />
                </Pressable>
              )
            : undefined,
        }}
      />
      <View style={styles.head}>
        <Avatar person={profile} size={64} />
        <View style={styles.who}>
          <AppText style={styles.name}>{profile.display_name || profile.username || 'Someone'}</AppText>
          {profile.username ? <AppText style={styles.sub}>@{profile.username}</AppText> : null}
          {friends ? <AppText style={styles.badge}>Friends</AppText> : relationship?.followsYou ? <AppText style={styles.badge}>Follows you</AppText> : null}
        </View>
      </View>
      {profile.bio ? <AppText style={styles.bio}>{profile.bio}</AppText> : null}
      {profile.community ? <AppText style={styles.sub}>{profile.community.name}</AppText> : null}

      <View style={styles.counts}>
        <Pressable accessibilityRole="button" onPress={() => router.push(`/person/${profile.id}/followers`)}>
          <AppText style={styles.count}>
            <AppText style={styles.countValue}>{counts.followers}</AppText> followers
          </AppText>
        </Pressable>
        <Pressable accessibilityRole="button" onPress={() => router.push(`/person/${profile.id}/following`)}>
          <AppText style={styles.count}>
            <AppText style={styles.countValue}>{counts.following}</AppText> following
          </AppText>
        </Pressable>
      </View>

      <FollowButton personId={profile.id} follows={follows} label={relationship?.followsYou ? 'Follow back' : 'Follow'} />

      <AppText style={styles.section}>Trails</AppText>
      {hidden ? (
        <AppText style={styles.sub}>This account is private. When you follow each other, you’ll see their trails.</AppText>
      ) : trails.length === 0 ? (
        <AppText style={styles.sub}>No trails you can see yet.</AppText>
      ) : (
        trails.map((trail) => (
          <TrailRow
            key={trail.id}
            trail={{ ...trail, estimatedMinutes: trail.durationMinutes, rating: { average: null, count: 0, verdictCount: 0, wouldAgain: 0 } }}
            onPress={() => router.push(`/trail/${trail.id}`)}
          />
        ))
      )}
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  content: { padding: 16, gap: 14, paddingBottom: 40 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  who: { flex: 1, gap: 2 },
  name: { fontFamily: fonts.extrabold, fontSize: text.xl, color: colors.ink },
  sub: { fontFamily: fonts.regular, fontSize: text.base, color: colors.muted },
  badge: { fontFamily: fonts.semibold, fontSize: text.sm, color: colors.blue },
  bio: { fontFamily: fonts.regular, fontSize: text.md, color: colors.ink, lineHeight: 22 },
  counts: { flexDirection: 'row', gap: 20 },
  count: { fontFamily: fonts.regular, fontSize: text.base, color: colors.muted },
  countValue: { fontFamily: fonts.bold, color: colors.ink },
  section: { fontFamily: fonts.bold, fontSize: text.lg, color: colors.ink, marginTop: 8 },
})
