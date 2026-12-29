/**
 * Settings → Blocked people (GET /v1/me/blocks): everyone you blocked, newest first,
 * each with Unblock (DELETE /v1/me/blocks/:userId, after asking). Unblocking doesn't
 * restore follows; you'd follow each other again yourselves.
 */
import { useCallback, useState } from 'react'
import { Alert, FlatList, StyleSheet, View } from 'react-native'
import { Stack, useFocusEffect } from 'expo-router'
import type { BlockedPeople } from '@breadcrumb/contracts'
import { AppText } from '@/components/AppText'
import { Button } from '@/components/Button'
import { StateView } from '@/components/StateView'
import { personName } from '@/features/reports/contentActions'
import { api } from '@/lib/api'
import { colors, fonts, text } from '@/theme/tokens'

type Person = BlockedPeople['people'][number]
type State = { status: 'loading' } | { status: 'ready'; people: Person[] } | { status: 'error' }

export default function BlockedPeopleScreen() {
  const [state, setState] = useState<State>({ status: 'loading' })

  const load = useCallback(async () => {
    if (!api) return
    try {
      setState({ status: 'ready', people: await api.getBlockedPeople() })
    } catch {
      setState({ status: 'error' })
    }
  }, [])

  useFocusEffect(
    useCallback(() => {
      void load()
    }, [load]),
  )

  function confirmUnblock(person: Person) {
    const name = personName(person)
    Alert.alert(`Unblock ${name}?`, 'You’ll be able to see each other’s profiles and itineraries again.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Unblock',
        onPress: async () => {
          try {
            await api?.setBlocked(person.id, false)
            void load()
          } catch {
            Alert.alert('Couldn’t unblock them', 'Check your connection and try again.')
          }
        },
      },
    ])
  }

  return (
    <>
      <Stack.Screen options={{ title: 'Blocked people', headerBackTitle: 'Settings' }} />
      {state.status === 'loading' ? (
        <StateView kind="loading" />
      ) : state.status === 'error' ? (
        <StateView kind="message" title="Couldn’t load this list" body="Check your connection and try again." action={{ label: 'Try again', onPress: () => void load() }} />
      ) : (
        <FlatList
          data={state.people}
          keyExtractor={(p) => p.id}
          contentContainerStyle={styles.list}
          ListEmptyComponent={<StateView kind="message" title="No one blocked" body="People you block show up here." />}
          renderItem={({ item }) => (
            <View style={styles.row}>
              <View style={styles.who}>
                <AppText style={styles.name}>{item.display_name || personName(item)}</AppText>
                {item.username ? <AppText style={styles.handle}>@{item.username}</AppText> : null}
              </View>
              <Button label="Unblock" variant="secondary" onPress={() => confirmUnblock(item)} />
            </View>
          )}
        />
      )}
    </>
  )
}

const styles = StyleSheet.create({
  list: { padding: 16, flexGrow: 1 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.lineStrong,
  },
  who: { flex: 1 },
  name: { fontFamily: fonts.semibold, fontSize: text.md, color: colors.ink },
  handle: { fontFamily: fonts.regular, fontSize: text.sm, color: colors.muted },
})
