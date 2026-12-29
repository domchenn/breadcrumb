/**
 * Settings (owner's board "Settings"), opened from the gear on You: headings with rows
 * divided by hairlines (features/settings/SettingsRows). Who sees new itineraries and the
 * maps app are kept on this phone (lib/preferences); private account, contact finding,
 * close friends and blocks are on the account. Delete account (DELETE /v1/me) asks twice.
 * Logging out or deleting lands on the welcome (the root layout switches by itself). The
 * board's "Tell me when" isn't here: the app has no notifications yet.
 */
import { useCallback, useEffect, useState } from 'react'
import { Alert, Linking, ScrollView, StyleSheet } from 'react-native'
import Constants from 'expo-constants'
import { Stack, useFocusEffect, useRouter } from 'expo-router'
import { AppText } from '@/components/AppText'
import { VISIBILITY_CHOICES } from '@/features/make/OptionsSheet'
import { chooseOne, SettingRow, SettingsSection, SettingSwitch } from '@/features/settings/SettingsRows'
import { api } from '@/lib/api'
import { config } from '@/lib/config'
import { MAPS_APPS } from '@/lib/mapsLinks'
import { forgetPreferences, usePreferences, type Preferences } from '@/lib/preferences'
import { useSession } from '@/lib/session'
import { colors, display, fonts } from '@/theme/tokens'

export default function SettingsScreen() {
  const { session, signOut } = useSession()
  const router = useRouter()
  const { prefs, change } = usePreferences()
  const [deleting, setDeleting] = useState(false)
  const [closeCount, setCloseCount] = useState<number | null>(null)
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

  // Again on the way back from Close friends, where it changes.
  useFocusEffect(
    useCallback(() => {
      let cancelled = false
      api?.getCloseFriendIds().then(
        (ids) => !cancelled && setCloseCount(ids.length),
        () => undefined,
      )
      return () => {
        cancelled = true
      }
    }, []),
  )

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

  function confirmLogOut() {
    Alert.alert('Log out?', undefined, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Log out', style: 'destructive', onPress: () => void signOut() },
    ])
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
    if (userId) await forgetPreferences(userId)
    // The account is gone; clear the session on the phone (its token no longer works anyway).
    await signOut().catch(() => undefined)
    Alert.alert('Your account is deleted', 'Your itineraries, progress, photos and reviews are gone.')
  }

  function confirmDelete() {
    Alert.alert(
      'Delete your account?',
      'This removes your profile, the itineraries you made, your progress, photos and reviews. It can’t be undone.',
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

  const visibility = prefs?.visibility ?? null
  // A private account's itineraries only reach friends, whatever they're set to.
  const audience = visibility === null ? undefined : visibility === 'public' && privateNow ? 'Friends' : VISIBILITY_CHOICES.find((v) => v.value === visibility)?.label
  const save = (patch: Partial<Preferences>) =>
    void change(patch).catch(() => Alert.alert('Couldn’t save that', 'Try again in a moment.'))
  const providers = (session?.user.app_metadata.providers ?? []) as string[]

  return (
    <ScrollView contentContainerStyle={styles.screen}>
      <Stack.Screen options={{ title: 'Settings', headerTitle: '', headerBackButtonDisplayMode: 'minimal', headerTintColor: colors.ink }} />
      <AppText style={styles.title} accessibilityRole="header">
        Settings
      </AppText>

      <SettingsSection title="Your itineraries">
        <SettingRow
          label="Who can see new ones"
          value={audience}
          onPress={prefs ? () => chooseOne('Who can see new itineraries', VISIBILITY_CHOICES, (value) => save({ visibility: value })) : undefined}
        />
        <SettingRow
          label="Open stops in"
          value={MAPS_APPS.find((a) => a.value === prefs?.mapsApp)?.label}
          onPress={prefs ? () => chooseOne('Open stops in', MAPS_APPS, (value) => save({ mapsApp: value })) : undefined}
        />
      </SettingsSection>

      <SettingsSection title="Friends">
        <SettingRow label="Close friends" value={closeCount === null ? undefined : String(closeCount)} opens onPress={() => router.push('/me/close-friends')} />
        <SettingRow label="Find friends from contacts" opens onPress={() => router.push('/find-friends')} />
      </SettingsSection>

      <SettingsSection title="Privacy">
        <SettingSwitch
          label="Private account"
          hint="Only friends, people you follow who follow you back, see your itineraries."
          value={privateNow}
          onChange={(v) => void changePrivate(v)}
        />
        <SettingSwitch
          label="Let friends find me"
          hint="People who have your email in their contacts can find you."
          value={findableNow}
          onChange={(v) => void changeFindable(v)}
        />
        <SettingRow label="Blocked people" opens onPress={() => router.push('/me/blocked')} />
        <SettingRow label="Location, photos and contacts" hint="Choose what Breadcrumb can use, in iPhone Settings." opens onPress={() => void Linking.openSettings()} />
      </SettingsSection>

      <SettingsSection title="Account">
        <SettingRow label="Edit profile" opens onPress={() => router.push('/onboarding')} />
        {session?.user.email ? <SettingRow label="Email" value={session.user.email} /> : null}
        {providers.includes('email') ? <SettingRow label="Change password" opens onPress={() => router.push('/me/password')} /> : null}
        {providers.includes('google') ? <SettingRow label="Log in with" value="Google" /> : null}
      </SettingsSection>

      <SettingsSection title="About">
        <SettingRow label="Privacy policy" opens onPress={() => void Linking.openURL(`${config.websiteUrl}/privacy`)} />
        <SettingRow label="Terms" opens onPress={() => void Linking.openURL(`${config.websiteUrl}/terms`)} />
        {Constants.expoConfig?.version ? <SettingRow label="Version" value={Constants.expoConfig.version} /> : null}
      </SettingsSection>

      <SettingsSection>
        <SettingRow label="Log out" onPress={confirmLogOut} />
        <SettingRow label="Delete account" danger busy={deleting} onPress={confirmDelete} />
      </SettingsSection>

      <AppText style={styles.note}>Breadcrumb never tracks where you go. You add places yourself.</AppText>
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  screen: { paddingHorizontal: 20, paddingBottom: 140, gap: 30 },
  title: { fontFamily: display.semibold, fontSize: 29, lineHeight: 38, letterSpacing: display.tracking(29), color: colors.ink },
  note: { paddingTop: 16, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.lineStrong, fontFamily: fonts.regular, fontSize: 14, lineHeight: 20, color: colors.ink2 },
})
