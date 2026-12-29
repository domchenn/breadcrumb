/**
 * Settings → Change password, for accounts that log in with email and a password. Asks
 * for the current one first, so someone holding your unlocked phone can't take the
 * account. Google accounts have no password here, so Settings doesn't link to this.
 */
import { useState } from 'react'
import { Alert, KeyboardAvoidingView, Platform, ScrollView, StyleSheet } from 'react-native'
import { Stack, useRouter } from 'expo-router'
import { Button } from '@/components/Button'
import { TextField } from '@/components/TextField'
import { useSession } from '@/lib/session'

export default function PasswordScreen() {
  const router = useRouter()
  const { changePassword } = useSession()
  const [current, setCurrent] = useState('')
  const [next, setNext] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function submit() {
    if (busy) return
    if (!current) return setError('Enter your current password.')
    if (next.length < 8) return setError('Use a password of at least 8 characters.')
    setBusy(true)
    setError(null)
    const result = await changePassword(current, next)
    setBusy(false)
    if (!result.ok) return setError(result.message)
    router.back()
    Alert.alert('Password changed', 'Use the new one next time you log in.')
  }

  return (
    <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Stack.Screen options={{ title: 'Change password', headerBackTitle: 'Settings' }} />
      <ScrollView contentContainerStyle={styles.screen} keyboardShouldPersistTaps="handled">
        <TextField label="Current password" value={current} onChangeText={setCurrent} secureTextEntry autoComplete="current-password" textContentType="password" returnKeyType="next" />
        <TextField
          label="New password"
          value={next}
          onChangeText={setNext}
          secureTextEntry
          autoComplete="new-password"
          textContentType="newPassword"
          hint="At least 8 characters."
          error={error}
          returnKeyType="go"
          onSubmitEditing={() => void submit()}
        />
        <Button label="Change password" variant="dark" busy={busy} onPress={() => void submit()} />
      </ScrollView>
    </KeyboardAvoidingView>
  )
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  screen: { padding: 20, gap: 18 },
})
