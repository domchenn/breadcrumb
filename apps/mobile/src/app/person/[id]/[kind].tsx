/**
 * Someone's followers or the people they follow (/person/:id/followers|following),
 * newest first (the API's cap is 500), each with a Follow button; tapping a row opens
 * their profile. People hidden from you (blocks) are left out by the API.
 */
import { useEffect, useState } from 'react'
import { FlatList, StyleSheet } from 'react-native'
import { Stack, useLocalSearchParams, useRouter } from 'expo-router'
import type { TrailCreator } from '@breadcrumb/contracts'
import { PersonRow } from '@/components/PersonRow'
import { StateView } from '@/components/StateView'
import { FollowButton } from '@/features/people/FollowButton'
import { useFollowing } from '@/features/people/useFollowing'
import { api } from '@/lib/api'

type State = { status: 'loading' } | { status: 'ready'; people: TrailCreator[] } | { status: 'error' }

export default function FollowListScreen() {
  const { id, kind } = useLocalSearchParams<{ id: string; kind: string }>()
  const list = kind === 'following' ? 'following' : 'followers'
  const router = useRouter()
  const follows = useFollowing()
  const [state, setState] = useState<{ key: string; value: State } | null>(null)
  const key = `${id}:${list}`

  useEffect(() => {
    if (!api) return
    let cancelled = false
    api.getFollowList(id, list).then(
      (people) => !cancelled && setState({ key, value: { status: 'ready', people } }),
      () => !cancelled && setState({ key, value: { status: 'error' } }),
    )
    return () => {
      cancelled = true
    }
  }, [id, list, key])

  const current = state?.key === key ? state.value : { status: 'loading' as const }
  return (
    <>
      <Stack.Screen options={{ title: list === 'following' ? 'Following' : 'Followers' }} />
      {current.status === 'loading' ? (
        <StateView kind="loading" />
      ) : current.status === 'error' ? (
        <StateView kind="message" title="Couldn’t load this list" body="Check your connection and try again." />
      ) : (
        <FlatList
          data={current.people}
          keyExtractor={(p) => p.id}
          contentContainerStyle={styles.list}
          ListEmptyComponent={<StateView kind="message" title="No one yet" body={list === 'following' ? 'They don’t follow anyone yet.' : 'No followers yet.'} />}
          renderItem={({ item }) => (
            <PersonRow person={item} onPress={() => router.push(`/person/${item.id}`)} right={<FollowButton personId={item.id} follows={follows} />} />
          )}
        />
      )}
    </>
  )
}

const styles = StyleSheet.create({
  list: { padding: 16, flexGrow: 1 },
})
