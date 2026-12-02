/**
 * Make a trail's "Add details" (prototype Make board, from the finish sheet): the
 * optional description, a crumb idea for each stop, how you get to each stop (walk by
 * default; T, bus, bike, ferry or car), and the cost per person (the stops' known costs
 * added up until you type one). Editing one of your trails also offers Unpublish and
 * Delete here. A page sheet over Make; changes apply as you type. Used by src/app/make.tsx.
 */
import { KeyboardAvoidingView, Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import type { TravelMode } from '@breadcrumb/contracts'
import { AppText } from '@/components/AppText'
import { Button } from '@/components/Button'
import { Chip } from '@/components/Chip'
import { TextField } from '@/components/TextField'
import { TRAVEL_OPTIONS, suggestedCost, type StopDraft, type TrailDraft } from '@/features/make/draft'
import { colors, fonts, text } from '@/theme/tokens'

export function DetailsSheet({
  open,
  draft,
  editing,
  busy,
  onClose,
  onDescription,
  onStop,
  onCost,
  onUnpublish,
  onDelete,
}: {
  open: boolean
  draft: TrailDraft
  /** Editing one of your trails: 'published' adds Unpublish; any adds Delete. */
  editing: 'draft' | 'published' | 'archived' | null
  busy: boolean
  onClose: () => void
  onDescription: (description: string) => void
  onStop: (index: number, patch: Partial<StopDraft>) => void
  onCost: (cost: number | null) => void
  onUnpublish: () => void
  onDelete: () => void
}) {
  const insets = useSafeAreaInsets()
  const suggested = suggestedCost(draft.stops)

  return (
    <Modal visible={open} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <KeyboardAvoidingView behavior="padding" style={styles.flex}>
        <View style={styles.bar}>
          <AppText style={styles.title}>Details</AppText>
          <Pressable accessibilityRole="button" onPress={onClose} hitSlop={10}>
            <AppText style={styles.done}>Done</AppText>
          </Pressable>
        </View>
        <ScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 32 }]} keyboardShouldPersistTaps="handled">
          <TextField
            label="Description (optional)"
            value={draft.description}
            onChangeText={onDescription}
            placeholder="What makes it worth doing?"
            multiline
            maxLength={5000}
            style={styles.multiline}
          />

          <TextField
            label="Cost per person (optional)"
            value={draft.cost === null ? '' : String(draft.cost)}
            onChangeText={(value) => {
              const digits = value.replace(/[^0-9]/g, '')
              onCost(digits === '' ? null : Math.min(10_000, Number(digits)))
            }}
            placeholder={suggested !== null ? `$${suggested} from your stops` : '$0'}
            keyboardType="number-pad"
            hint="In dollars, about what one person spends."
          />

          <View style={styles.group}>
            <AppText style={styles.groupTitle}>Crumb ideas</AppText>
            <AppText style={styles.hint}>Something to do or try at each stop. Optional.</AppText>
          </View>
          {draft.stops.map((stop, i) => (
            <View key={stop.key} style={styles.stop}>
              <AppText style={styles.stopName} numberOfLines={1}>
                {i + 1}. {stop.placeName}
              </AppText>
              {i > 0 ? (
                <View style={styles.modes} accessibilityLabel={`How you get to ${stop.placeName}`}>
                  {TRAVEL_OPTIONS.map((t) => (
                    <Chip
                      key={t.value}
                      label={t.label}
                      on={stop.travelMode === t.value}
                      onPress={() => onStop(i, { travelMode: t.value as TravelMode })}
                    />
                  ))}
                </View>
              ) : null}
              <TextField
                label="Crumb"
                value={stop.crumb}
                onChangeText={(crumb) => onStop(i, { crumb })}
                placeholder="Try the cannoli"
                maxLength={200}
              />
            </View>
          ))}

          {editing ? (
            <View style={styles.danger}>
              {editing === 'published' ? <Button label="Unpublish (back to draft)" variant="secondary" disabled={busy} onPress={onUnpublish} /> : null}
              <Button label="Delete trail" variant="ghost" disabled={busy} onPress={onDelete} />
            </View>
          ) : null}
        </ScrollView>
      </KeyboardAvoidingView>
    </Modal>
  )
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.white },
  bar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingTop: 18, paddingBottom: 10 },
  title: { fontFamily: fonts.extrabold, fontSize: 19, color: colors.ink },
  done: { fontFamily: fonts.bold, fontSize: text.md, color: colors.ink },
  content: { paddingHorizontal: 20, paddingTop: 8, gap: 18 },
  multiline: { minHeight: 90, textAlignVertical: 'top', paddingTop: 12 },
  group: { gap: 2 },
  groupTitle: { fontFamily: fonts.bold, fontSize: text.base, color: colors.ink },
  hint: { fontFamily: fonts.regular, fontSize: text.sm, color: colors.muted },
  stop: { gap: 10, paddingBottom: 16, borderBottomWidth: 1, borderBottomColor: colors.line },
  stopName: { fontFamily: fonts.bold, fontSize: text.md, color: colors.ink },
  modes: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  danger: { gap: 8, marginTop: 8 },
})
