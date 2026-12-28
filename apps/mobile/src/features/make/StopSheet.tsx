/**
 * One stop while making an itinerary: its optional note (one line, "Get the hot
 * chocolate"), how you get there from the stop before, and Remove. Opened by tapping a
 * stop, or Add note (which starts typing). Changes apply as you type. The note is the
 * stop's crumb in the database. Used by src/app/make.tsx.
 */
import { KeyboardAvoidingView, Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native'
import { AppText } from '@/components/AppText'
import { Button } from '@/components/Button'
import { Chip } from '@/components/Chip'
import { TextField } from '@/components/TextField'
import { colors, display, system } from '@/theme/tokens'
import { TRAVEL_OPTIONS, type StopDraft } from './draft'

export function StopSheet({
  stop,
  previous,
  typing,
  onChange,
  onRemove,
  onClose,
}: {
  /** null when closed. */
  stop: StopDraft | null
  /** The stop before it; null for the first. */
  previous: string | null
  /** Opened from Add note: start typing straight away. */
  typing: boolean
  onChange: (patch: Partial<StopDraft>) => void
  onRemove: () => void
  onClose: () => void
}) {
  return (
    <Modal visible={stop !== null} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      {stop ? (
        <KeyboardAvoidingView behavior="padding" style={styles.flex}>
          <View style={styles.bar}>
            <AppText style={styles.title} numberOfLines={2} accessibilityRole="header">
              {stop.placeName}
            </AppText>
            <Pressable accessibilityRole="button" onPress={onClose} hitSlop={10}>
              <AppText style={styles.done}>Done</AppText>
            </Pressable>
          </View>
          <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
            {stop.address ? <AppText style={styles.address}>{stop.address}</AppText> : null}
            <TextField
              label="Note (optional)"
              value={stop.crumb}
              onChangeText={(crumb) => onChange({ crumb })}
              placeholder="Get the hot chocolate"
              maxLength={200}
              autoFocus={typing}
              returnKeyType="done"
              onSubmitEditing={onClose}
            />
            {previous ? (
              <View style={styles.group}>
                <AppText style={styles.label}>Getting here from {previous}</AppText>
                <View style={styles.modes} accessibilityRole="radiogroup">
                  {TRAVEL_OPTIONS.map((t) => (
                    <Chip key={t.value} role="radio" label={t.label} on={stop.travelMode === t.value} onPress={() => onChange({ travelMode: t.value })} />
                  ))}
                </View>
              </View>
            ) : null}
            <Button label="Remove this stop" variant="ghost" onPress={onRemove} />
          </ScrollView>
        </KeyboardAvoidingView>
      ) : null}
    </Modal>
  )
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.white },
  bar: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 16, paddingHorizontal: 20, paddingTop: 22, paddingBottom: 6 },
  title: { flex: 1, fontFamily: display.semibold, fontSize: 25, lineHeight: 28, letterSpacing: display.tracking(25), color: colors.ink },
  done: { ...system.semibold, fontSize: 17, lineHeight: 26, color: colors.ink },
  content: { paddingHorizontal: 20, paddingBottom: 32, gap: 20 },
  address: { ...system.regular, fontSize: 15, lineHeight: 20, color: colors.muted },
  group: { gap: 10 },
  label: { ...system.semibold, fontSize: 15, color: colors.ink },
  modes: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
})
