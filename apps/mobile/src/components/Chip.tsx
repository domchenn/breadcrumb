/**
 * A choice pill (filters, My Trails' kinds, Make's options), as on the prototype boards:
 * white with a thin outline, dark ink with white text when on. An on/off option
 * ("checkbox") shows a tick when on. Optional icon and count. It springs when pressed;
 * the screen keeps the state. `role` is "radio" inside a pick-one group, "checkbox" for
 * an on/off option, "button" otherwise.
 */
import { StyleSheet } from 'react-native'
import { Check, type LucideIcon } from 'lucide-react-native'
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
      {role === 'checkbox' && on ? <Check size={14} strokeWidth={2.5} color={colors.white} /> : null}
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
    height: 34,
    paddingHorizontal: 13,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.lineStrong,
    backgroundColor: colors.white,
  },
  on: { backgroundColor: colors.ink, borderColor: colors.ink },
  label: { fontFamily: fonts.regular, fontSize: 14, color: colors.ink2 },
  labelOn: { fontFamily: fonts.semibold, color: colors.white },
  count: { fontFamily: fonts.medium, fontSize: 14, color: colors.muted },
  countOn: { color: colors.lineStrong },
})
