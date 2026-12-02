/**
 * The app's button: a rounded rectangle 52 pt tall that springs when pressed. "primary"
 * is the brand orange with white text, "secondary" a soft sand fill, "ghost" plain text,
 * "dark" an ink pill (the prototype boards' main action). `size="small"` is a 34 pt pill
 * (Follow). One primary per screen. Shows a spinner and ignores taps while `busy`.
 */
import { ActivityIndicator, StyleSheet, type PressableProps, type StyleProp, type ViewStyle } from 'react-native'
import { colors, fonts, radius, text } from '@/theme/tokens'
import { AppText } from './AppText'
import { PressableScale } from './PressableScale'

type Props = Omit<PressableProps, 'children' | 'style'> & {
  label: string
  variant?: 'primary' | 'secondary' | 'ghost' | 'dark'
  size?: 'regular' | 'small'
  busy?: boolean
  style?: StyleProp<ViewStyle>
}

export function Button({ label, variant = 'primary', size = 'regular', busy = false, disabled, style, ...props }: Props) {
  const inactive = Boolean(disabled || busy)
  const onDark = variant === 'primary' || variant === 'dark'
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityState={{ disabled: inactive, busy }}
      disabled={inactive}
      style={[styles.base, styles[variant], size === 'small' && styles.small, inactive && styles.inactive, style]}
      {...props}
    >
      {busy ? (
        <ActivityIndicator color={onDark ? colors.white : colors.crumbStrong} />
      ) : (
        <AppText style={[styles.label, size === 'small' && styles.labelSmall, onDark ? styles.labelOnAccent : styles.labelInk]}>{label}</AppText>
      )}
    </PressableScale>
  )
}

const styles = StyleSheet.create({
  base: { minHeight: 52, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 22 },
  primary: { backgroundColor: colors.crumbStrong },
  secondary: { backgroundColor: colors.sand },
  ghost: { backgroundColor: 'transparent' },
  dark: { backgroundColor: colors.ink, borderRadius: 999, minHeight: 56 },
  small: { minHeight: 34, borderRadius: 999, paddingHorizontal: 16 },
  inactive: { opacity: 0.55 },
  label: { fontFamily: fonts.bold, fontSize: text.md },
  labelSmall: { fontSize: text.sm },
  labelOnAccent: { color: colors.white },
  labelInk: { color: colors.ink },
})
