/**
 * Find people: search by name or @username (GET /v1/people?q=, from 2 characters, run
 * 300 ms after you stop typing) and, before you type, suggestions
 * (GET /v1/me/suggested-people: people who follow you, then people who made trails,
 * then new members, minus anyone you follow). Each has a
 * Follow button; tapping opens their profile. Signed in only.
 */
import { useEffect, useState } from 'react'
import { ActivityIndicator, FlatList, StyleSheet, View } from 'react-native'
import { Stack, useRouter } from 'expo-router'
import type { TrailCreator } from '@breadcrumb/contracts'
import { AppText } from '@/components/AppText'
import { PersonRow } from '@/components/PersonRow'
import { StateView } from '@/components/StateView'
import { TextField } from '@/components/TextField'
import { FollowButton } from '@/features/people/FollowButton'
import { useFollowing } from '@/features/people/useFollowing'
import { api } from '@/lib/api'
import { colors } from '@/theme/tokens'

export default function FindPeopleScreen() {
  const router = useRouter()
  const follows = useFollowing()
  const [query, setQuery] = useState('')
  const [suggested, setSuggested] = useState<TrailCreator[] | null>(null)
  const [results, setResults] = useState<{ q: string; people: TrailCreator[] } | null>(null)
  const q = query.trim()

  useEffect(() => {
    if (!api || !follows.signedIn) return
    let cancelled = false
    api.getSuggestedPeople(12).then(
      (people) => !cancelled && setSuggested(people),
      () => !cancelled && setSuggested([]),
    )
    return () => {
      cancelled = true
    }
  }, [follows.signedIn])

  useEffect(() => {
    if (!api || q.length < 2) return
    const client = api
    let cancelled = false
    const timer = setTimeout(() => {
      client.searchPeople(q, 20).then(
        (people) => !cancelled && setResults({ q, people }),
        () => !cancelled && setResults({ q, people: [] }),
      )
    }, 300)
    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [q])

  if (!follows.signedIn) {
    return (
      <StateView kind="message" title="Find people" body="Log in to find and follow friends." action={{ label: 'Log in', onPress: () => router.replace('/sign-in') }} />
    )
  }

  const searching = q.length >= 2
  const people = searching ? (results?.q === q ? results.people : null) : suggested

  return (
    <View style={styles.screen}>
      <Stack.Screen options={{ title: 'Find people' }} />
      <View style={styles.search}>
        <TextField label="Search" value={query} onChangeText={setQuery} placeholder="Name or @username" autoCapitalize="none" autoCorrect={false} />
      </View>
      {people === null ? (
        <ActivityIndicator color={colors.crumbStrong} style={styles.spinner} />
      ) : (
        <FlatList
          data={people}
          keyExtractor={(p) => p.id}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.list}
          ListHeaderComponent={!searching && people.length > 0 ? <AppText variant="label">Suggested for you</AppText> : undefined}
          ListEmptyComponent={
            <AppText variant="secondary">{searching ? `No one matches “${q}”.` : 'Search for friends by name or @username.'}</AppText>
          }
          renderItem={({ item }) => (
            <PersonRow person={item} onPress={() => router.push(`/person/${item.id}`)} right={<FollowButton personId={item.id} follows={follows} />} />
          )}
        />
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  search: { paddingHorizontal: 16, paddingTop: 12 },
  spinner: { marginTop: 24 },
  list: { padding: 16, gap: 4 },
})
