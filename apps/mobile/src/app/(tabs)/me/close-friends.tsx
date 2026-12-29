/**
 * Settings → Close friends: your friends (mutual follows, GET /v1/me/friends) with a
 * switch for each to put them on your close friends list (PUT / DELETE
 * /v1/me/close-friends/:id). Only you see the list; itineraries shared with "Close friends"
 * are visible to the people on it. Only friends can be added (the database checks).
 */
import { useCallback, useState } from 'react'
import { Alert, FlatList, StyleSheet, Switch } from 'react-native'
import { Stack, useFocusEffect, useRouter } from 'expo-router'
import type { TrailCreator } from '@breadcrumb/contracts'
import { AppText } from '@/components/AppText'
import { PersonRow } from '@/components/PersonRow'
import { StateView } from '@/components/StateView'
import { api } from '@/lib/api'
import { colors } from '@/theme/tokens'

type State = { status: 'loading' } | { status: 'ready'; friends: TrailCreator[]; close: Set<string> } | { status: 'error' }

export default function CloseFriendsScreen() {
  const router = useRouter()
  const [state, setState] = useState<State>({ status: 'loading' })

  const load = useCallback(async () => {
    if (!api) return
    try {
      const [friends, ids] = await Promise.all([api.getFriends(), api.getCloseFriendIds()])
      setState({ status: 'ready', friends, close: new Set(ids) })
    } catch {
      setState({ status: 'error' })
    }
  }, [])

  useFocusEffect(
    useCallback(() => {
      void load()
    }, [load]),
  )

  async function toggle(personId: string, on: boolean) {
    if (!api || state.status !== 'ready') return
    const set = (value: boolean) =>
      setState((s) => {
        if (s.status !== 'ready') return s
        const close = new Set(s.close)
        if (value) close.add(personId)
        else close.delete(personId)
        return { ...s, close }
      })
    set(on)
    try {
      await api.setCloseFriend(personId, on)
    } catch {
      set(!on)
      Alert.alert('That didn’t go through', 'Check your connection and try again.')
    }
  }

  return (
    <>
      <Stack.Screen options={{ title: 'Close friends', headerBackTitle: 'Settings' }} />
      {state.status === 'loading' ? (
        <StateView kind="loading" />
      ) : state.status === 'error' ? (
        <StateView kind="message" title="Couldn’t load your friends" body="Check your connection and try again." action={{ label: 'Try again', onPress: () => void load() }} />
      ) : (
        <FlatList
          data={state.friends}
          keyExtractor={(p) => p.id}
          contentContainerStyle={styles.list}
          ListHeaderComponent={
            <AppText variant="secondary" style={styles.intro}>
              Itineraries you share with “Close friends” are only seen by the people you switch on here. Only you see this list.
            </AppText>
          }
          ListEmptyComponent={
            <StateView
              kind="message"
              title="No friends yet"
              body="Friends are people you follow who follow you back."
              action={{ label: 'Find people', onPress: () => router.push('/find-people') }}
            />
          }
          renderItem={({ item }) => (
            <PersonRow
              person={item}
              onPress={() => router.push(`/person/${item.id}`)}
              right={
                <Switch
                  value={state.close.has(item.id)}
                  onValueChange={(on) => void toggle(item.id, on)}
                  trackColor={{ true: colors.crumbStrong, false: colors.lineStrong }}
                  accessibilityLabel={`Close friend: ${item.display_name || item.username || 'friend'}`}
                />
              }
            />
          )}
        />
      )}
    </>
  )
}

const styles = StyleSheet.create({
  list: { padding: 16, flexGrow: 1 },
  intro: { marginBottom: 8 },
})
