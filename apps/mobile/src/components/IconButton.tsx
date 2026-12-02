/**
 * The round icon button (.icon-btn), 44 pt. "float" (default) is white with a shadow, for
 * buttons over a map or photo (the trail page's back and bookmark); "soft" is a sand
 * circle for headers on the paper background. `badge` adds a small orange dot (e.g.
 * filters on). It springs when pressed. `label` is read by VoiceOver.
 */
import { StyleSheet, View } from 'react-native'
import type { LucideIcon } from 'lucide-react-native'
import { colors, floatShadow } from '@/theme/tokens'
import { PressableScale } from './PressableScale'

export function IconButton({
  icon: Icon,
  label,
  onPress,
  filled = false,
  disabled = false,
  tone = 'float',
  badge = false,
}: {
  icon: LucideIcon
  label: string
  onPress: () => void
  /** Fill the icon (a saved bookmark). */
  filled?: boolean
  disabled?: boolean
  tone?: 'float' | 'soft'
  badge?: boolean
}) {
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected: filled, disabled }}
      disabled={disabled}
      onPress={onPress}
      hitSlop={6}
      scaleTo={0.9}
      style={[styles.button, tone === 'float' ? styles.float : styles.soft, disabled && styles.disabled]}
    >
      <Icon size={20} strokeWidth={2} color={colors.ink} fill={filled ? colors.ink : 'none'} />
      {badge ? <View style={styles.badge} /> : null}
    </PressableScale>
  )
}

const styles = StyleSheet.create({
  button: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  float: { backgroundColor: colors.white, ...floatShadow },
  soft: { backgroundColor: colors.sand },
  disabled: { opacity: 0.5 },
  badge: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: colors.crumbStrong,
    borderWidth: 2,
    borderColor: colors.sand,
  },
})
