/**
 * Settings, opened from the gear on You: who you're logged in as, Edit profile (the
 * onboarding screen), Log out, the privacy policy and terms (on the website), and
 * Delete account (DELETE /v1/me, after two confirmations): removes the account and
 * everything linked to it, as the website does. Blocked people lists who you blocked.
 * Close friends and privacy come with M21c.
 */
import { useState } from 'react'
import { Alert, Linking, ScrollView, StyleSheet, View } from 'react-native'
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
    router.back()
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
          onPress={async () => {
            await signOut()
            router.back()
          }}
        />
      </View>

      <View style={styles.actions}>
        <AppText style={styles.label}>About</AppText>
        <Button label="Privacy policy" variant="ghost" onPress={() => void Linking.openURL(`${config.websiteUrl}/privacy`)} />
        <Button label="Terms" variant="ghost" onPress={() => void Linking.openURL(`${config.websiteUrl}/terms`)} />
      </View>

      {session ? (
        <View style={styles.actions}>
          <AppText style={styles.label}>Account</AppText>
          <Button label="Blocked people" variant="ghost" onPress={() => router.push('/me/blocked')} />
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
})
