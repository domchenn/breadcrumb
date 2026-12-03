/**
 * Settings, opened from the gear on You: who you're logged in as, Edit profile (the
 * onboarding screen), Log out, the privacy policy and terms (on the website), and
 * Delete account (DELETE /v1/me, after two confirmations): removes the account and
 * everything linked to it, as the website does. Privacy: the private-account switch
 * (PUT /v1/me/privacy), "Let friends find me from their contacts" (PUT
 * /v1/me/contact-finding; on by default), Close friends and Blocked people. Logging out
 * or deleting the account lands on the welcome (the root layout switches by itself).
 */
import { useEffect, useState } from 'react'
import { Alert, Linking, ScrollView, StyleSheet, Switch, View } from 'react-native'
import { Stack, useRouter } from 'expo-router'
import { AppText } from '@/components/AppText'
import { Button } from '@/components/Button'
import { api } from '@/lib/api'
import { config } from '@/lib/config'
import { useSession } from '@/lib/session'
import { colors, fonts, text } from '@/theme/tokens'

export default function SettingsScreen() {
  const { session, signOut } = useSession()
  const router = useRouter()
  const [deleting, setDeleting] = useState(false)
  const userId = session?.user.id ?? null
  // Whether your account is private (null while loading).
  const [isPrivate, setIsPrivate] = useState<{ userId: string; value: boolean } | null>(null)
  const privateNow = userId && isPrivate?.userId === userId ? isPrivate.value : null
  // Whether people can find you from their contacts (null while loading).
  const [findable, setFindable] = useState<{ userId: string; value: boolean } | null>(null)
  const findableNow = userId && findable?.userId === userId ? findable.value : null

  useEffect(() => {
    if (!api || !userId) return
    let cancelled = false
    api.getProfile(userId).then(
      (profile) => !cancelled && profile && setIsPrivate({ userId, value: profile.is_private }),
      () => undefined,
    )
    api.getContactFinding().then(
      (value) => !cancelled && setFindable({ userId, value }),
      () => undefined,
    )
    return () => {
      cancelled = true
    }
  }, [userId])

  async function changePrivate(value: boolean) {
    if (!api || !userId) return
    setIsPrivate({ userId, value })
    try {
      await api.setPrivateAccount(value)
    } catch {
      setIsPrivate({ userId, value: !value })
      Alert.alert('That didn’t go through', 'Check your connection and try again.')
    }
  }

  async function changeFindable(value: boolean) {
    if (!api || !userId) return
    setFindable({ userId, value })
    try {
      await api.setContactFinding(value)
    } catch {
      setFindable({ userId, value: !value })
      Alert.alert('That didn’t go through', 'Check your connection and try again.')
    }
  }

  async function deleteAccount() {
    if (!api) return
    setDeleting(true)
    try {
      await api.deleteMyAccount()
    } catch {
      setDeleting(false)
      Alert.alert('Couldn’t delete your account', 'Check your connection and try again.')
      return
    }
    // The account is gone; clear the session on the phone (its token no longer works anyway).
    await signOut().catch(() => undefined)
    Alert.alert('Your account is deleted', 'Your trails, progress, photos and reviews are gone.')
  }

  function confirmDelete() {
    Alert.alert(
      'Delete your account?',
      'This removes your profile, the trails you made, your progress, photos and reviews. It can’t be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Continue',
          style: 'destructive',
          onPress: () =>
            Alert.alert('Are you sure?', 'Your account will be deleted for good.', [
              { text: 'Keep my account', style: 'cancel' },
              { text: 'Delete forever', style: 'destructive', onPress: () => void deleteAccount() },
            ]),
        },
      ],
    )
  }

  return (
    <ScrollView contentContainerStyle={styles.screen}>
      <Stack.Screen options={{ title: 'Settings', headerBackTitle: 'You' }} />
      {session?.user.email ? (
        <View style={styles.group}>
          <AppText style={styles.label}>Logged in as</AppText>
          <AppText style={styles.value}>{session.user.email}</AppText>
        </View>
      ) : null}

      <View style={styles.actions}>
        <Button label="Edit profile" variant="secondary" onPress={() => router.push('/onboarding')} />
        <Button
          label="Log out"
          variant="ghost"
          onPress={() => void signOut()}
        />
      </View>

      <View style={styles.actions}>
        <AppText style={styles.label}>About</AppText>
        <Button label="Privacy policy" variant="ghost" onPress={() => void Linking.openURL(`${config.websiteUrl}/privacy`)} />
        <Button label="Terms" variant="ghost" onPress={() => void Linking.openURL(`${config.websiteUrl}/terms`)} />
      </View>

      {session ? (
        <View style={styles.actions}>
          <AppText style={styles.label}>Privacy</AppText>
          <View style={styles.switchRow}>
            <View style={styles.flex}>
              <AppText style={styles.value}>Private account</AppText>
              <AppText style={styles.hint}>Only friends (people you follow who follow you back) see your trails.</AppText>
            </View>
            <Switch
              value={privateNow ?? false}
              disabled={privateNow === null}
              onValueChange={(v) => void changePrivate(v)}
              trackColor={{ true: colors.crumbStrong, false: colors.lineStrong }}
              accessibilityLabel="Private account"
            />
          </View>
          <View style={styles.switchRow}>
            <View style={styles.flex}>
              <AppText style={styles.value}>Let friends find me from their contacts</AppText>
              <AppText style={styles.hint}>People who have your email in their contacts see you under Find your friends.</AppText>
            </View>
            <Switch
              value={findableNow ?? true}
              disabled={findableNow === null}
              onValueChange={(v) => void changeFindable(v)}
              trackColor={{ true: colors.crumbStrong, false: colors.lineStrong }}
              accessibilityLabel="Let friends find me from their contacts"
            />
          </View>
          <Button label="Close friends" variant="ghost" onPress={() => router.push('/me/close-friends')} />
          <Button label="Blocked people" variant="ghost" onPress={() => router.push('/me/blocked')} />
        </View>
      ) : null}

      {session ? (
        <View style={styles.actions}>
          <AppText style={styles.label}>Account</AppText>
          <Button label="Delete account" variant="secondary" busy={deleting} onPress={confirmDelete} />
          <AppText style={styles.hint}>Deletes your account and everything linked to it. This can’t be undone.</AppText>
        </View>
      ) : null}
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  screen: { padding: 16, gap: 28 },
  group: { gap: 2 },
  label: { fontFamily: fonts.medium, fontSize: text.sm, color: colors.muted },
  value: { fontFamily: fonts.regular, fontSize: text.md, color: colors.ink },
  actions: { gap: 10 },
  hint: { fontFamily: fonts.regular, fontSize: text.sm, color: colors.muted },
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  flex: { flex: 1 },
})
