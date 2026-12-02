/**
 * "Continue with Google" as on the prototype Onboarding board: a white 56 pt pill with a
 * thin outline and Google's four-colour G. The G's colours are Google's brand mark (its
 * sign-in guidelines require them), not theme colours. Used by the welcome's account
 * sheet and Log in; the caller runs useSession().signInWithGoogle.
 */
import { ActivityIndicator, StyleSheet } from 'react-native'
import Svg, { Path } from 'react-native-svg'
import { AppText } from './AppText'
import { PressableScale } from './PressableScale'
import { colors, fonts, text } from '@/theme/tokens'

/** Google's G, in Google's brand colours. */
function GoogleLogo() {
  return (
    <Svg width={18} height={18} viewBox="0 0 24 24" accessibilityElementsHidden>
      <Path fill="#4285F4" d="M22.5 12.3c0-.8-.1-1.5-.2-2.2H12v4.2h5.9c-.3 1.4-1 2.5-2.2 3.3v2.7h3.5c2.1-1.9 3.3-4.7 3.3-8z" />
      <Path fill="#34A853" d="M12 23c3 0 5.5-1 7.3-2.7l-3.5-2.7c-1 .7-2.3 1.1-3.8 1.1-2.9 0-5.4-2-6.3-4.7H2.1v2.8C3.9 20.4 7.7 23 12 23z" />
      <Path fill="#FBBC05" d="M5.7 14c-.2-.7-.4-1.4-.4-2.1s.1-1.4.4-2.1V7.1H2.1C1.4 8.6 1 10.2 1 12s.4 3.4 1.1 4.9z" />
      <Path fill="#EA4335" d="M12 5.4c1.6 0 3.1.6 4.2 1.7l3.2-3.2C17.5 2.1 15 1 12 1 7.7 1 3.9 3.6 2.1 7.1l3.6 2.8C6.6 7.3 9.1 5.4 12 5.4z" />
    </Svg>
  )
}

export function GoogleButton({ busy = false, onPress }: { busy?: boolean; onPress: () => void }) {
  return (
    <PressableScale accessibilityRole="button" accessibilityState={{ busy }} disabled={busy} haptic onPress={onPress} style={styles.button}>
      {busy ? <ActivityIndicator color={colors.ink} /> : <GoogleLogo />}
      <AppText style={styles.label}>Continue with Google</AppText>
    </PressableScale>
  )
}

const styles = StyleSheet.create({
  button: {
    height: 56,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.lineStrong,
    backgroundColor: colors.white,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  label: { fontFamily: fonts.bold, fontSize: text.lg, color: colors.ink },
})
