/**
 * Make's options for the whole itinerary: who can see it, its category (picked from the
 * stops; Custom asks for a name) and the cost per person (the stops' known costs until you
 * type one). Post opens it only when it needs a category. An itinerary that already has a
 * description still shows that field, so it can be changed or cleared. Editing one of
 * yours also offers Unpublish and Delete. Used by src/app/make.tsx.
 */
import { KeyboardAvoidingView, Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native'
import type { Category, TrailVisibility } from '@breadcrumb/contracts'
import { AppText } from '@/components/AppText'
import { Button } from '@/components/Button'
import { Chip } from '@/components/Chip'
import { Segmented } from '@/components/Segmented'
import { TextField } from '@/components/TextField'
import { colors, display, fonts } from '@/theme/tokens'
import { CATEGORY_OPTIONS, MAX_CUSTOM_CATEGORY, suggestedCost, type TrailDraft } from './draft'

/** The database's visibilities (it has no "only you": that's a draft). */
export const VISIBILITY_CHOICES: { value: TrailVisibility; label: string }[] = [
  { value: 'public', label: 'Everyone' },
  { value: 'friends', label: 'Friends' },
  { value: 'close_friends', label: 'Close friends' },
]

export function OptionsSheet({
  open,
  draft,
  category,
  hadDescription,
  editing,
  busy,
  error,
  onChange,
  onUnpublish,
  onDelete,
  onClose,
}: {
  open: boolean
  draft: TrailDraft
  /** The category shown: yours, or the one guessed from your stops. */
  category: Category | null
  hadDescription: boolean
  /** Editing one of yours: 'published' adds Unpublish; any adds Delete. */
  editing: 'draft' | 'published' | 'archived' | null
  busy: boolean
  /** What Post still needs, e.g. "Pick a category first." */
  error: string | null
  onChange: (patch: Partial<TrailDraft>) => void
  onUnpublish: () => void
  onDelete: () => void
  onClose: () => void
}) {
  const suggested = suggestedCost(draft.stops)
  return (
    <Modal visible={open} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <KeyboardAvoidingView behavior="padding" style={styles.flex}>
        <View style={styles.bar}>
          <AppText style={styles.title} accessibilityRole="header">
            Options
          </AppText>
          <Pressable accessibilityRole="button" onPress={onClose} hitSlop={10}>
            <AppText style={styles.done}>Done</AppText>
          </Pressable>
        </View>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          {error ? (
            <AppText style={styles.error} accessibilityRole="alert">
              {error}
            </AppText>
          ) : null}
          <View style={styles.group}>
            <AppText style={styles.label}>Who can see it</AppText>
            <Segmented options={VISIBILITY_CHOICES} value={draft.visibility} onChange={(visibility) => onChange({ visibility })} />
          </View>
          <View style={styles.group}>
            <AppText style={styles.label}>Category</AppText>
            <View style={styles.chips} accessibilityRole="radiogroup">
              {CATEGORY_OPTIONS.map((c) => (
                <Chip key={c.value} role="radio" label={c.label} on={category === c.value} onPress={() => onChange({ category: c.value })} />
              ))}
            </View>
            {category === 'other' ? (
              <TextField
                label="Your category"
                value={draft.customCategory}
                onChangeText={(customCategory) => onChange({ customCategory })}
                maxLength={MAX_CUSTOM_CATEGORY}
                placeholder="Bookshops"
              />
            ) : null}
          </View>
          <TextField
            label="Cost per person (optional)"
            value={draft.cost === null ? '' : String(draft.cost)}
            onChangeText={(value) => {
              const digits = value.replace(/[^0-9]/g, '')
              onChange({ cost: digits === '' ? null : Math.min(10_000, Number(digits)) })
            }}
            placeholder={suggested !== null ? `$${suggested} from your stops` : '$0'}
            keyboardType="number-pad"
          />
          {hadDescription ? (
            <TextField
              label="Description (optional)"
              value={draft.description}
              onChangeText={(description) => onChange({ description })}
              multiline
              maxLength={5000}
              style={styles.multiline}
            />
          ) : null}
          {editing ? (
            <View style={styles.danger}>
              {editing === 'published' ? <Button label="Unpublish (back to draft)" variant="secondary" disabled={busy} onPress={onUnpublish} /> : null}
              <Button label="Delete itinerary" variant="ghost" disabled={busy} onPress={onDelete} />
            </View>
          ) : null}
        </ScrollView>
      </KeyboardAvoidingView>
    </Modal>
  )
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.white },
  bar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingTop: 22, paddingBottom: 12 },
  title: { fontFamily: display.semibold, fontSize: 23, lineHeight: 28, letterSpacing: display.tracking(23), color: colors.ink },
  done: { fontFamily: fonts.semibold, fontSize: 17, color: colors.ink },
  content: { paddingHorizontal: 20, paddingTop: 8, paddingBottom: 32, gap: 24 },
  group: { gap: 10 },
  label: { fontFamily: fonts.semibold, fontSize: 15, color: colors.ink },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  multiline: { minHeight: 90, textAlignVertical: 'top', paddingTop: 12 },
  danger: { gap: 8 },
  error: { fontFamily: fonts.semibold, fontSize: 15, lineHeight: 20, color: colors.crumbDeep },
})
