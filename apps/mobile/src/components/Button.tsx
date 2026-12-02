/**
 * The app's button: a rounded rectangle 52 pt tall that springs when pressed. "primary"
 * is the brand orange with white text, "secondary" a soft sand fill, "ghost" plain text.
 * One primary per screen. Shows a spinner and ignores taps while `busy`.
 */
import { ActivityIndicator, StyleSheet, type PressableProps, type StyleProp, type ViewStyle } from 'react-native'
import { colors, fonts, radius, text } from '@/theme/tokens'
import { AppText } from './AppText'
import { PressableScale } from './PressableScale'

type Props = Omit<PressableProps, 'children' | 'style'> & {
  label: string
  variant?: 'primary' | 'secondary' | 'ghost'
  busy?: boolean
  style?: StyleProp<ViewStyle>
}

export function Button({ label, variant = 'primary', busy = false, disabled, style, ...props }: Props) {
  const inactive = Boolean(disabled || busy)
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityState={{ disabled: inactive, busy }}
      disabled={inactive}
      style={[styles.base, styles[variant], inactive && styles.inactive, style]}
      {...props}
    >
      {busy ? (
        <ActivityIndicator color={variant === 'primary' ? colors.white : colors.crumbStrong} />
      ) : (
        <AppText style={[styles.label, variant === 'primary' ? styles.labelOnAccent : styles.labelInk]}>{label}</AppText>
      )}
    </PressableScale>
  )
}

const styles = StyleSheet.create({
  base: { minHeight: 52, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 22 },
  primary: { backgroundColor: colors.crumbStrong },
  secondary: { backgroundColor: colors.sand },
  ghost: { backgroundColor: 'transparent' },
  inactive: { opacity: 0.55 },
  label: { fontFamily: fonts.bold, fontSize: text.md },
  labelOnAccent: { color: colors.white },
  labelInk: { color: colors.ink },
})
