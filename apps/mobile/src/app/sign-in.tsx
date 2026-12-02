/**
 * Log in / Create account (opens over the welcome; ?mode=sign-up starts on Create
 * account): Continue with Google, or email and password with a switch between the two,
 * the same messages as the website. After creating an account that needs email confirmation, it says so; otherwise the root layout opens the app
 * (and onboarding for a new account without a username).
 */
import { useState } from 'react'
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native'
import { useLocalSearchParams } from 'expo-router'
import { AppText } from '@/components/AppText'
import { Button } from '@/components/Button'
import { GoogleButton } from '@/components/GoogleButton'
import { TextField } from '@/components/TextField'
import { useSession } from '@/lib/session'

type Mode = 'sign-in' | 'sign-up'

export default function SignInScreen() {
  const { signIn, signUp, signInWithGoogle } = useSession()
  const [googleBusy, setGoogleBusy] = useState(false)
  // ?mode=sign-up opens on Create account (the welcome's "Save my trails").
  const params = useLocalSearchParams<{ mode?: string }>()
  const [mode, setMode] = useState<Mode>(params.mode === 'sign-up' ? 'sign-up' : 'sign-in')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [checkEmail, setCheckEmail] = useState(false)

  async function submit() {
    if (!email.includes('@')) return setError('Enter your email address.')
    if (password.length < (mode === 'sign-up' ? 8 : 1)) {
      return setError(mode === 'sign-up' ? 'Use a password of at least 8 characters.' : 'Enter your password.')
    }
    setBusy(true)
    setError(null)
    const result = mode === 'sign-in' ? await signIn(email, password) : await signUp(email, password)
    setBusy(false)
    if (!result.ok) return setError(result.message)
    if (result.needsConfirmation) return setCheckEmail(true)
    // Signed in: the root layout swaps to the app by itself (welcome and Log in close).
  }

  if (checkEmail) {
    return (
      <View style={styles.screen}>
        <AppText variant="title">Check your email</AppText>
        <AppText variant="secondary">
          We sent a link to {email.trim()}. Open it to confirm your account, then log in here.
        </AppText>
        <Button
          label="Log in"
          onPress={() => {
            setCheckEmail(false)
            setMode('sign-in')
          }}
        />
      </View>
    )
  }

  return (
    <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.screen} keyboardShouldPersistTaps="handled">
        <AppText variant="title">{mode === 'sign-in' ? 'Welcome back' : 'Join Breadcrumb'}</AppText>
        <AppText variant="secondary">
          {mode === 'sign-in' ? 'Log in to save trails, run them and see your friends.' : 'Make an account to save and run trails around Boston.'}
        </AppText>
        <GoogleButton
          busy={googleBusy}
          onPress={async () => {
            setGoogleBusy(true)
            setError(null)
            const result = await signInWithGoogle()
            setGoogleBusy(false)
            if (!result.ok && !('cancelled' in result)) setError(result.message)
          }}
        />
        <AppText variant="meta" style={styles.or}>
          or with email
        </AppText>
        <TextField
          label="Email"
          value={email}
          onChangeText={setEmail}
          autoCapitalize="none"
          autoComplete="email"
          keyboardType="email-address"
          textContentType="emailAddress"
          returnKeyType="next"
        />
        <TextField
          label="Password"
          value={password}
          onChangeText={setPassword}
          secureTextEntry
          autoComplete={mode === 'sign-in' ? 'current-password' : 'new-password'}
          textContentType={mode === 'sign-in' ? 'password' : 'newPassword'}
          hint={mode === 'sign-up' ? 'At least 8 characters.' : undefined}
          error={error}
          returnKeyType="go"
          onSubmitEditing={() => void submit()}
        />
        <Button label={mode === 'sign-in' ? 'Log in' : 'Create account'} busy={busy} onPress={() => void submit()} />
        <Button
          label={mode === 'sign-in' ? 'New here? Create an account' : 'Have an account? Log in'}
          variant="ghost"
          onPress={() => {
            setError(null)
            setMode(mode === 'sign-in' ? 'sign-up' : 'sign-in')
          }}
        />
      </ScrollView>
    </KeyboardAvoidingView>
  )
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  screen: { padding: 20, gap: 16 },
  or: { textAlign: 'center' },
})
