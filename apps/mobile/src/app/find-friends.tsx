/**
 * Find your friends (prototype Onboarding board, step 8), right after a new account sets
 * up its profile. "Find friends from your contacts" explains itself, then asks iOS for
 * contacts access; members whose email is in your contacts show under Friends on
 * Breadcrumb ("In your contacts", Follow all). Email addresses are hashed on the phone
 * and nothing is stored (features/people/contactMatches). Below, People to follow
 * (GET /v1/me/suggested-people). Skip and Start exploring close it.
 */
import { useEffect, useState } from 'react'
import { ActivityIndicator, Alert, Linking, Pressable, ScrollView, StyleSheet, View } from 'react-native'
import { useRouter } from 'expo-router'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import Animated, { FadeInDown } from 'react-native-reanimated'
import { BookUser } from 'lucide-react-native'
import type { TrailCreator } from '@breadcrumb/contracts'
import { AppText } from '@/components/AppText'
import { Avatar } from '@/components/PersonRow'
import { PressableScale } from '@/components/PressableScale'
import { StateView } from '@/components/StateView'
import { contactsAllowed, findContactsOnBreadcrumb, type ContactMatches } from '@/features/people/contactMatches'
import { useFollowing } from '@/features/people/useFollowing'
import { BottomButton, StepTitle } from '@/features/welcome/parts'
import { api } from '@/lib/api'
import { colors, fonts, text } from '@/theme/tokens'

type Contacts = { status: 'idle' } | { status: 'busy' } | ContactMatches

export default function FindFriendsScreen() {
  const router = useRouter()
  const insets = useSafeAreaInsets()
  const follows = useFollowing()
  const [suggested, setSuggested] = useState<TrailCreator[] | null>(null)
  const [contacts, setContacts] = useState<Contacts>({ status: 'idle' })

  useEffect(() => {
    if (!api || !follows.signedIn) return
    let cancelled = false
    api.getSuggestedPeople(8).then(
      (list) => !cancelled && setSuggested(list),
      () => !cancelled && setSuggested([]),
    )
    // Already allowed (e.g. you've been here before): look again without asking.
    void contactsAllowed().then((allowed) => {
      if (!allowed || cancelled) return
      setContacts({ status: 'busy' })
      void findContactsOnBreadcrumb().then((result) => !cancelled && setContacts(result))
    })
    return () => {
      cancelled = true
    }
  }, [follows.signedIn])

  async function checkContacts() {
    setContacts({ status: 'busy' })
    setContacts(await findContactsOnBreadcrumb())
  }

  const done = () => router.dismissAll()
  const friends = contacts.status === 'ok' ? contacts.people : []
  const others = (suggested ?? []).filter((p) => !friends.some((f) => f.id === p.id))

  return (
    <View style={styles.screen}>
      <ScrollView contentContainerStyle={[styles.content, { paddingTop: insets.top + 42 }]}>
        <StepTitle title="Find your friends" line="See what they’re exploring, and get the trails they make." />

        {contacts.status === 'idle' || contacts.status === 'busy' ? (
          <PressableScale accessibilityRole="button" disabled={contacts.status === 'busy'} onPress={() => void checkContacts()} style={styles.contacts}>
            <View style={styles.contactsIcon}>
              {contacts.status === 'busy' ? <ActivityIndicator color={colors.ink} /> : <BookUser size={20} strokeWidth={2} color={colors.ink} />}
            </View>
            <View style={styles.contactsText}>
              <AppText style={styles.contactsTitle}>Find friends from your contacts</AppText>
              <AppText style={styles.contactsSub}>Emails are scrambled on your phone before they’re checked. Your contacts are never stored.</AppText>
            </View>
          </PressableScale>
        ) : contacts.status === 'denied' ? (
          <Pressable accessibilityRole="button" onPress={() => void Linking.openSettings()} style={styles.note}>
            <AppText style={styles.noteText}>
              Contacts are off for Breadcrumb. <AppText style={styles.noteLink}>Turn them on in Settings</AppText> to find friends here.
            </AppText>
          </Pressable>
        ) : contacts.status === 'error' ? (
          <Pressable accessibilityRole="button" onPress={() => void checkContacts()} style={styles.note}>
            <AppText style={styles.noteText}>
              We couldn’t check your contacts. <AppText style={styles.noteLink}>Try again</AppText>
            </AppText>
          </Pressable>
        ) : (
          <PeopleSection
            title="Friends on Breadcrumb"
            people={friends}
            sub={() => 'In your contacts'}
            empty="None of your contacts are on Breadcrumb yet."
            follows={follows}
          />
        )}

        {suggested === null ? (
          <View style={styles.loading}>
            <StateView kind="loading" />
          </View>
        ) : others.length > 0 ? (
          <PeopleSection title="People to follow" people={others} sub={(p) => (p.username && p.display_name ? `@${p.username}` : null)} follows={follows} />
        ) : null}
      </ScrollView>
      <Pressable accessibilityRole="button" onPress={done} hitSlop={8} style={[styles.skip, { top: insets.top + 4 }]}>
        <AppText style={styles.skipText}>Skip</AppText>
      </Pressable>
      <BottomButton label="Start exploring" onPress={done} />
    </View>
  )
}

function PeopleSection({
  title,
  people,
  sub,
  empty,
  follows,
}: {
  title: string
  people: TrailCreator[]
  sub: (p: TrailCreator) => string | null
  empty?: string
  follows: ReturnType<typeof useFollowing>
}) {
  const allOn = people.length > 0 && people.every((p) => follows.following.has(p.id))

  async function followAll() {
    const results = await Promise.all(people.filter((p) => follows.following.has(p.id) === allOn).map((p) => follows.setFollowing(p.id, !allOn)))
    if (results.includes(false)) Alert.alert('Some of those didn’t go through', 'Check your connection and try again.')
  }

  return (
    <View>
      <View style={styles.listHead}>
        <AppText style={styles.listTitle}>{title}</AppText>
        {people.length > 1 ? (
          <Pressable accessibilityRole="button" onPress={() => void followAll()} hitSlop={6}>
            <AppText style={styles.followAll}>{allOn ? 'Unfollow all' : 'Follow all'}</AppText>
          </Pressable>
        ) : null}
      </View>
      {people.length === 0 && empty ? <AppText style={styles.none}>{empty}</AppText> : null}
      {people.map((p, i) => {
        const on = follows.following.has(p.id)
        const name = p.display_name?.trim() || (p.username ? `@${p.username}` : 'Breadcrumb member')
        const line = sub(p)
        return (
          <Animated.View key={p.id} entering={FadeInDown.delay(i * 60).duration(400)} style={[styles.row, i > 0 && styles.rowLine]}>
            <Avatar person={p} size={44} />
            <View style={styles.rowText}>
              <AppText style={styles.name} numberOfLines={1}>
                {name}
              </AppText>
              {line ? <AppText style={styles.sub}>{line}</AppText> : null}
            </View>
            <PressableScale
              accessibilityRole="button"
              accessibilityLabel={`${on ? 'Unfollow' : 'Follow'} ${name}`}
              disabled={follows.pending.has(p.id)}
              onPress={async () => {
                const ok = await follows.setFollowing(p.id, !on)
                if (!ok) Alert.alert('That didn’t go through', 'Check your connection and try again.')
              }}
              style={[styles.follow, on && styles.following]}
            >
              <AppText style={[styles.followText, on && styles.followingText]}>{on ? 'Following' : 'Follow'}</AppText>
            </PressableScale>
          </Animated.View>
        )
      })}
    </View>
  )
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.white },
  content: { paddingHorizontal: 20, paddingBottom: 140 },
  loading: { paddingTop: 40 },
  contacts: {
    marginTop: 24,
    padding: 14,
    borderRadius: 18,
    borderWidth: 1.5,
    borderColor: colors.lineStrong,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  contactsIcon: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.paper, alignItems: 'center', justifyContent: 'center' },
  contactsText: { flex: 1, gap: 2 },
  contactsTitle: { fontFamily: fonts.bold, fontSize: text.base, color: colors.ink },
  contactsSub: { fontFamily: fonts.regular, fontSize: text.sm, lineHeight: 18, color: colors.muted },
  note: { marginTop: 24 },
  noteText: { fontFamily: fonts.regular, fontSize: text.base, lineHeight: 22, color: colors.ink2 },
  noteLink: { fontFamily: fonts.semibold, color: colors.ink },
  none: { marginTop: 8, fontFamily: fonts.regular, fontSize: text.base, lineHeight: 22, color: colors.ink2 },
  listHead: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', marginTop: 26, marginBottom: 4 },
  listTitle: { fontFamily: fonts.bold, fontSize: text.base, color: colors.ink2 },
  followAll: { fontFamily: fonts.bold, fontSize: text.base, color: colors.ink },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12 },
  rowLine: { borderTopWidth: 1, borderTopColor: colors.line },
  rowText: { flex: 1, minWidth: 0, gap: 2 },
  name: { fontFamily: fonts.bold, fontSize: text.md, color: colors.ink },
  sub: { fontFamily: fonts.regular, fontSize: text.sm, color: colors.muted },
  follow: { height: 34, paddingHorizontal: 16, borderRadius: 999, borderWidth: 1, borderColor: colors.ink, backgroundColor: colors.ink, justifyContent: 'center' },
  following: { backgroundColor: colors.white, borderColor: colors.lineStrong },
  followText: { fontFamily: fonts.bold, fontSize: 14, color: colors.white },
  followingText: { color: colors.ink },
  skip: { position: 'absolute', right: 16, height: 40, justifyContent: 'center' },
  skipText: { fontFamily: fonts.semibold, fontSize: text.base, color: colors.muted },
})
