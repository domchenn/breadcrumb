/**
 * Make's "More options" (from the finish sheet), all optional: how you get to each stop
 * (walk by default; T, bus, bike, ferry or car), your photos of it, and the cost per
 * person (the stops' known costs added up until you type one). There's no description or
 * to-do to write (owner, 2026-12-28); an itinerary that already has them still shows those
 * fields, so you can change or clear them. Editing one of yours also offers Unpublish and
 * Delete here. A page sheet over Make; changes apply as you type. Used by src/app/make.tsx.
 */
import { Image, KeyboardAvoidingView, Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native'
import { ImagePlus, X } from 'lucide-react-native'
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
  initial,
  editing,
  busy,
  onClose,
  onDescription,
  onStop,
  onCost,
  onAddPhoto,
  onUnpublish,
  onDelete,
}: {
  open: boolean
  draft: TrailDraft
  /** The itinerary as it was opened: what it already had decides which old fields show. */
  initial: TrailDraft
  /** Editing one of your trails: 'published' adds Unpublish; any adds Delete. */
  editing: 'draft' | 'published' | 'archived' | null
  busy: boolean
  onClose: () => void
  onDescription: (description: string) => void
  onStop: (index: number, patch: Partial<StopDraft>) => void
  onCost: (cost: number | null) => void
  /** Opens the camera / library for a stop's photo (Make owns picking). */
  onAddPhoto: (index: number) => void
  onUnpublish: () => void
  onDelete: () => void
}) {
  const insets = useSafeAreaInsets()
  const hadCrumb = new Set(initial.stops.filter((s) => s.crumb).map((s) => s.key))
  const suggested = suggestedCost(draft.stops)

  return (
    <Modal visible={open} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <KeyboardAvoidingView behavior="padding" style={styles.flex}>
        <View style={styles.bar}>
          <AppText style={styles.title}>More options</AppText>
          <Pressable accessibilityRole="button" onPress={onClose} hitSlop={10}>
            <AppText style={styles.done}>Done</AppText>
          </Pressable>
        </View>
        <ScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 32 }]} keyboardShouldPersistTaps="handled">
          {initial.description ? (
            <TextField
              label="Description (optional)"
              value={draft.description}
              onChangeText={onDescription}
              placeholder="What makes it worth doing?"
              multiline
              maxLength={5000}
              style={styles.multiline}
            />
          ) : null}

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
            <AppText style={styles.groupTitle}>Your stops</AppText>
            <AppText style={styles.hint}>How you get to each one, and your photos.</AppText>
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
              <View style={styles.photos}>
                {stop.photos.map((photo) => (
                  <View key={photo.key}>
                    <Image source={{ uri: photo.uri }} style={styles.photo} accessibilityIgnoresInvertColors />
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel="Remove this photo"
                      hitSlop={6}
                      onPress={() => onStop(i, { photos: stop.photos.filter((p) => p.key !== photo.key) })}
                      style={styles.photoRemove}
                    >
                      <X size={12} strokeWidth={3} color={colors.white} />
                    </Pressable>
                  </View>
                ))}
                {stop.photos.length < 4 ? (
                  <Pressable accessibilityRole="button" accessibilityLabel={`Add a photo of ${stop.placeName}`} onPress={() => onAddPhoto(i)} style={styles.photoAdd}>
                    <ImagePlus size={20} strokeWidth={2} color={colors.ink2} />
                  </Pressable>
                ) : null}
              </View>
              {hadCrumb.has(stop.key) ? (
                <TextField
                  label="Something to do or see"
                  value={stop.crumb}
                  onChangeText={(crumb) => onStop(i, { crumb })}
                  placeholder="Try the cannoli"
                  maxLength={200}
                />
              ) : null}
            </View>
          ))}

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
  photos: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  photo: { width: 64, height: 64, borderRadius: 12, backgroundColor: colors.sand },
  photoRemove: {
    position: 'absolute',
    right: -6,
    top: -6,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: colors.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  photoAdd: {
    width: 64,
    height: 64,
    borderRadius: 12,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: colors.lineStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
})
