/**
 * A choice pill (filters, My Trails' kinds, Make's options): a soft sand fill with no
 * outline, dark ink with white text when on. Optional icon and count. It springs when
 * pressed; the screen keeps the state. `role` is "radio" inside a pick-one group,
 * "checkbox" for an on/off option, "button" otherwise.
 */
import { StyleSheet } from 'react-native'
import type { LucideIcon } from 'lucide-react-native'
import { colors, fonts } from '@/theme/tokens'
import { AppText } from './AppText'
import { PressableScale } from './PressableScale'

export function Chip({
  label,
  on,
  onPress,
  icon: Icon,
  count,
  role = 'button',
}: {
  label: string
  on: boolean
  onPress: () => void
  icon?: LucideIcon
  count?: number
  role?: 'button' | 'radio' | 'checkbox'
}) {
  return (
    <PressableScale
      accessibilityRole={role}
      accessibilityState={role === 'checkbox' ? { checked: on } : { selected: on }}
      accessibilityLabel={count === undefined ? label : `${label}, ${count}`}
      onPress={onPress}
      style={[styles.chip, on && styles.on]}
    >
      {Icon ? <Icon size={15} strokeWidth={2.2} color={on ? colors.white : colors.ink2} /> : null}
      <AppText style={[styles.label, on && styles.labelOn]}>{label}</AppText>
      {count !== undefined ? <AppText style={[styles.count, on && styles.countOn]}>{count}</AppText> : null}
    </PressableScale>
  )
}

const styles = StyleSheet.create({
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 36,
    paddingHorizontal: 14,
    borderRadius: 999,
    backgroundColor: colors.sand,
  },
  on: { backgroundColor: colors.ink },
  label: { fontFamily: fonts.semibold, fontSize: 14, color: colors.ink },
  labelOn: { color: colors.white },
  count: { fontFamily: fonts.medium, fontSize: 14, color: colors.muted },
  countOn: { color: colors.lineStrong },
})
