/**
 * The rows of the Settings board: a small heading, then lines divided by hairlines, each
 * with a value, an arrow or a switch on the right. SettingRow without `onPress` is just
 * information. chooseOne() asks for one of a few options in an action sheet. Used by Settings.
 */
import type { ReactNode } from 'react'
import { ActionSheetIOS, ActivityIndicator, Alert, Platform, Pressable, StyleSheet, Switch, View } from 'react-native'
import { ChevronRight } from 'lucide-react-native'
import { AppText } from '@/components/AppText'
import { colors, fonts } from '@/theme/tokens'

export function SettingsSection({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <View>
      {title ? (
        <AppText style={styles.heading} accessibilityRole="header">
          {title}
        </AppText>
      ) : null}
      {children}
    </View>
  )
}

type RowProps = {
  label: string
  hint?: string
  value?: string
  /** An arrow, for rows that open something. */
  opens?: boolean
  danger?: boolean
  busy?: boolean
  onPress?: () => void
}

export function SettingRow({ label, hint, value, opens = false, danger = false, busy = false, onPress }: RowProps) {
  return (
    <Pressable
      accessible
      accessibilityRole={onPress ? 'button' : 'text'}
      accessibilityLabel={[label, value, hint].filter(Boolean).join('. ')}
      disabled={!onPress || busy}
      onPress={onPress}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
    >
      <Words label={label} hint={hint} danger={danger} />
      {value ? (
        <AppText style={styles.value} numberOfLines={1}>
          {value}
        </AppText>
      ) : null}
      {busy ? <ActivityIndicator color={colors.muted} /> : opens ? <ChevronRight size={18} strokeWidth={2.2} color={colors.lineStrong} /> : null}
    </Pressable>
  )
}

/** `value` is null while it loads. */
export function SettingSwitch({ label, hint, value, onChange }: { label: string; hint?: string; value: boolean | null; onChange: (value: boolean) => void }) {
  return (
    <View style={styles.row}>
      <Words label={label} hint={hint} />
      <Switch
        value={value ?? false}
        disabled={value === null}
        onValueChange={onChange}
        trackColor={{ true: colors.ink, false: colors.lineStrong }}
        accessibilityLabel={label}
        accessibilityHint={hint}
      />
    </View>
  )
}

function Words({ label, hint, danger = false }: { label: string; hint?: string; danger?: boolean }) {
  return (
    <View style={styles.words}>
      <AppText style={[styles.label, danger && styles.danger]}>{label}</AppText>
      {hint ? <AppText style={styles.hint}>{hint}</AppText> : null}
    </View>
  )
}

export function chooseOne<T extends string>(title: string, options: { value: T; label: string }[], onPick: (value: T) => void) {
  if (Platform.OS === 'ios') {
    ActionSheetIOS.showActionSheetWithOptions({ title, options: [...options.map((o) => o.label), 'Cancel'], cancelButtonIndex: options.length }, (i) => {
      const picked = options[i]
      if (picked) onPick(picked.value)
    })
  } else {
    Alert.alert(title, undefined, options.map((o) => ({ text: o.label, onPress: () => onPick(o.value) })), { cancelable: true })
  }
}

const styles = StyleSheet.create({
  heading: { paddingBottom: 10, fontFamily: fonts.semibold, fontSize: 15, lineHeight: 20, color: colors.ink2 },
  row: { minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.lineStrong },
  pressed: { opacity: 0.6 },
  words: { flexGrow: 1, flexShrink: 1, gap: 2 },
  label: { fontFamily: fonts.regular, fontSize: 17, lineHeight: 23, color: colors.ink },
  danger: { color: colors.crumbDeep },
  hint: { fontFamily: fonts.regular, fontSize: 14, lineHeight: 19, color: colors.muted },
  value: { flexShrink: 1, fontFamily: fonts.regular, fontSize: 17, lineHeight: 23, color: colors.muted },
})
