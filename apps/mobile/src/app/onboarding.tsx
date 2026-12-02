/**
 * Set up your profile (prototype Onboarding board, step 7): your initials, Name, and
 * @username (required: 3–30 lowercase letters, numbers or underscores; a taken one is
 * refused), through the API (PUT /v1/me/profile), then on to Find your friends. New
 * accounts land here from the welcome or the root layout; Name is required (a name made
 * from the email doesn't count) and "Not you? Log out" means it's never a dead end. It
 * doubles as Edit profile (its own top bar with Cancel, and a bio up to 500 characters),
 * which goes back when saved. The
 * board's photo upload and birthday aren't here yet (no upload or birthday is stored).
 */
import { useState } from 'react'
import { Pressable, ScrollView, StyleSheet, TextInput, View, type TextInputProps } from 'react-native'
import { useRouter } from 'expo-router'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { AppText } from '@/components/AppText'
import { StateView } from '@/components/StateView'
import { BottomButton, StepTitle } from '@/features/welcome/parts'
import { api, statusOf } from '@/lib/api'
import { useSession } from '@/lib/session'
import { colors, fonts, text } from '@/theme/tokens'

const USERNAME = /^[a-z0-9_]{3,30}$/

export default function OnboardingScreen() {
  const { session, profile, profileLoading } = useSession()
  // A name the database made from the email ("cchendominic") isn't your name: start empty.
  const emailName = session?.user.email?.split('@')[0]?.toLowerCase() ?? null
  const savedName = profile?.displayName ?? ''
  // Google gives your real name; use it when nothing better is saved.
  const meta = session?.user.user_metadata as { full_name?: string; name?: string } | undefined
  const fromGoogle = (meta?.full_name ?? meta?.name ?? '').trim()
  const startName = !profile?.username && (savedName === '' || savedName.toLowerCase() === emailName) ? fromGoogle : savedName
  if (!session || !api) return <StateView kind="message" title="Log in first" body="Log in to set up your profile." />
  if (profileLoading) return <StateView kind="loading" />
  // Keyed by account so the fields start from that account's saved values.
  return <ProfileForm key={session.user.id} initialUsername={profile?.username ?? ''} initialName={startName} initialBio={profile?.bio ?? ''} />
}

function ProfileForm({ initialUsername, initialName, initialBio }: { initialUsername: string; initialName: string; initialBio: string }) {
  const { refreshProfile, signOut } = useSession()
  const router = useRouter()
  const [username, setUsername] = useState(initialUsername)
  const [displayName, setDisplayName] = useState(initialName)
  const [bio, setBio] = useState(initialBio)
  const [busy, setBusy] = useState(false)
  const [usernameError, setUsernameError] = useState<string | null>(null)
  const [formError, setFormError] = useState<string | null>(null)
  const insets = useSafeAreaInsets()
  const editing = Boolean(initialUsername)

  async function save() {
    const name = username.trim().toLowerCase()
    if (!editing && displayName.trim() === '') return setFormError('Add your name, so friends know it’s you.')
    if (!USERNAME.test(name)) return setUsernameError('Use 3–30 lowercase letters, numbers or underscores.')
    if (displayName.trim().length > 80) return setFormError('Use a display name of 80 characters or fewer.')
    if (bio.trim().length > 500) return setFormError('Keep your bio to 500 characters or fewer.')
    setBusy(true)
    setUsernameError(null)
    setFormError(null)
    try {
      await api!.updateMyProfile(editing ? { username: name, displayName, bio } : { username: name, displayName })
      await refreshProfile()
      // A new account goes on to Find your friends; Edit profile goes back.
      if (!editing) router.replace('/find-friends')
      else if (router.canGoBack()) router.back()
    } catch (error) {
      const status = statusOf(error)
      if (status === 409) setUsernameError('That username is taken. Try another one.')
      else if (status === 400 || status === 422) setFormError('Some of those details aren’t allowed. Check each field and try again.')
      else setFormError(status ? 'Something went wrong on our end. Please try again.' : 'We couldn’t reach Breadcrumb. Check your connection and try again.')
    } finally {
      setBusy(false)
    }
  }

  const initials = (displayName.trim() || username)
    .split(/\s+/)
    .map((w) => w[0]?.toUpperCase() ?? '')
    .join('')
    .slice(0, 2)

  return (
    <View style={styles.flex}>
      {editing ? (
        <View style={[styles.bar, { paddingTop: insets.top }]}>
          <Pressable accessibilityRole="button" onPress={() => router.back()} hitSlop={8} style={styles.barSide}>
            <AppText style={styles.cancel}>Cancel</AppText>
          </Pressable>
          <AppText style={styles.barTitle} accessibilityRole="header">
            Edit profile
          </AppText>
          <View style={styles.barSide} />
        </View>
      ) : null}
      <ScrollView
        contentContainerStyle={[styles.screen, { paddingTop: editing ? 20 : insets.top + 42 }]}
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
      >
        {editing ? null : <StepTitle title="Set up your profile" line="This is how friends will find you." />}
        <View style={styles.avatar} accessibilityElementsHidden>
          <AppText style={styles.initials}>{initials || '?'}</AppText>
        </View>
        <Field
          label="Name"
          value={displayName}
          onChangeText={setDisplayName}
          autoComplete="name"
          maxLength={80}
          placeholder="Your name"
          error={editing ? null : formError}
        />
        <Field
          label="Username"
          prefix="@"
          value={username}
          onChangeText={(value) => setUsername(value.toLowerCase())}
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="username"
          maxLength={30}
          placeholder="username"
          hint="3–30 lowercase letters, numbers or underscores."
          returnKeyType="done"
          onSubmitEditing={() => void save()}
          error={usernameError}
        />
        {editing ? (
          <Field
            label="Bio"
            value={bio}
            onChangeText={setBio}
            multiline
            maxLength={500}
            placeholder="A line about you"
            hint="Optional. Shows on your profile."
            error={formError}
          />
        ) : null}
      </ScrollView>
      <BottomButton
        label={busy ? 'Saving…' : editing ? 'Save changes' : 'Continue'}
        enabled={!busy && username.trim().length > 0 && (editing || displayName.trim().length > 0)}
        onPress={() => void save()}
        below={
          editing ? null : (
            // Never a dead end: a new account can always back out.
            <Pressable accessibilityRole="button" onPress={() => void signOut()} hitSlop={8} style={styles.logOut}>
              <AppText style={styles.logOutText}>Not you? Log out</AppText>
            </Pressable>
          )
        }
      />
    </View>
  )
}

/** The board's field: a small grey label, a 52 pt box, and a hint or error under it. */
function Field({
  label,
  prefix,
  hint,
  error,
  multiline,
  ...props
}: TextInputProps & {
  label: string
  prefix?: string
  hint?: string
  error?: string | null
}) {
  return (
    <View style={styles.field}>
      <AppText style={styles.label}>{label}</AppText>
      <View>
        <TextInput
          {...props}
          multiline={multiline}
          accessibilityLabel={label}
          placeholderTextColor={colors.muted}
          style={[styles.input, prefix ? styles.inputPrefixed : null, multiline && styles.multiline, error ? styles.inputError : null]}
        />
        {prefix ? <AppText style={styles.prefix}>{prefix}</AppText> : null}
      </View>
      {error ? <AppText style={styles.error}>{error}</AppText> : hint ? <AppText style={styles.hint}>{hint}</AppText> : null}
    </View>
  )
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.white },
  bar: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingBottom: 6, borderBottomWidth: 1, borderBottomColor: colors.line },
  barSide: { width: 70, height: 44, justifyContent: 'center' },
  barTitle: { flex: 1, textAlign: 'center', fontFamily: fonts.bold, fontSize: text.lg, color: colors.ink },
  cancel: { fontFamily: fonts.semibold, fontSize: text.md, color: colors.ink2 },
  logOut: { alignSelf: 'center', paddingVertical: 4 },
  logOutText: { fontFamily: fonts.semibold, fontSize: text.sm, color: colors.muted },
  screen: { paddingHorizontal: 20, paddingBottom: 140, gap: 16 },
  avatar: {
    alignSelf: 'center',
    marginTop: 8,
    width: 92,
    height: 92,
    borderRadius: 46,
    backgroundColor: colors.paper,
    alignItems: 'center',
    justifyContent: 'center',
  },
  initials: { fontFamily: fonts.extrabold, fontSize: 28, color: colors.muted },
  field: { gap: 6 },
  label: {
    paddingLeft: 2,
    fontFamily: fonts.semibold,
    fontSize: text.sm,
    color: colors.muted,
  },
  input: {
    height: 52,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderColor: colors.lineStrong,
    borderRadius: 14,
    fontFamily: fonts.regular,
    fontSize: text.lg,
    color: colors.ink,
  },
  inputPrefixed: { paddingLeft: 30 },
  inputError: { borderColor: colors.crumbDeep },
  multiline: { height: 96, paddingTop: 14, textAlignVertical: 'top' },
  prefix: {
    position: 'absolute',
    left: 14,
    top: 15,
    fontFamily: fonts.regular,
    fontSize: text.lg,
    color: colors.muted,
  },
  hint: {
    paddingLeft: 2,
    fontFamily: fonts.regular,
    fontSize: text.xs,
    lineHeight: 17,
    color: colors.muted,
  },
  error: {
    paddingLeft: 2,
    fontFamily: fonts.regular,
    fontSize: text.xs,
    color: colors.crumbDeep,
  },
})
