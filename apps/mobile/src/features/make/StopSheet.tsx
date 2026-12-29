/**
 * One stop while making an itinerary: its optional note (one line, "Get the hot
 * chocolate"), photos (tap one for StopPhotosSheet, passed as children so it opens over
 * this sheet), how you get there from the stop before, and Remove. Opened by tapping a
 * stop. Changes apply as you type. The note is the stop's crumb in the database. Used by src/app/make.tsx.
 */
import type { ReactNode } from 'react'
import { Image, KeyboardAvoidingView, Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native'
import { Camera } from 'lucide-react-native'
import { AppText } from '@/components/AppText'
import { Button } from '@/components/Button'
import { Chip } from '@/components/Chip'
import { TextField } from '@/components/TextField'
import { colors, display, fonts } from '@/theme/tokens'
import { TRAVEL_OPTIONS, type StopDraft } from './draft'

export function StopSheet({
  stop,
  previous,
  maxPhotos,
  onChange,
  onAddPhoto,
  onOpenPhotos,
  onRemove,
  onClose,
  children,
}: {
  /** null when closed. */
  stop: StopDraft | null
  /** The stop before it; null for the first. */
  previous: string | null
  maxPhotos: number
  onChange: (patch: Partial<StopDraft>) => void
  onAddPhoto: () => void
  onOpenPhotos: () => void
  onRemove: () => void
  onClose: () => void
  children: ReactNode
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
              returnKeyType="done"
              onSubmitEditing={onClose}
            />
            <View style={styles.group}>
              <AppText style={styles.label}>Photos (optional)</AppText>
              <View style={styles.photos}>
                {stop.photos.map((photo, i) => (
                  <Pressable key={photo.key} accessibilityRole="button" accessibilityLabel={`Photo ${i + 1} of ${stop.photos.length}. See and edit`} onPress={onOpenPhotos}>
                    <Image source={{ uri: photo.uri }} style={styles.photo} accessibilityIgnoresInvertColors />
                  </Pressable>
                ))}
                {stop.photos.length < maxPhotos ? (
                  <Pressable accessibilityRole="button" accessibilityLabel={`Add a photo of ${stop.placeName}`} onPress={onAddPhoto} style={[styles.photo, styles.addPhoto]}>
                    <Camera size={22} strokeWidth={1.9} color={colors.ink2} />
                  </Pressable>
                ) : null}
              </View>
            </View>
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
          {children}
        </KeyboardAvoidingView>
      ) : null}
    </Modal>
  )
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.white },
  bar: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 16, paddingHorizontal: 20, paddingTop: 22, paddingBottom: 6 },
  title: { flex: 1, fontFamily: display.semibold, fontSize: 23, lineHeight: 28, letterSpacing: display.tracking(23), color: colors.ink },
  done: { fontFamily: fonts.semibold, fontSize: 17, lineHeight: 26, color: colors.ink },
  content: { paddingHorizontal: 20, paddingTop: 8, paddingBottom: 32, gap: 20 },
  address: { fontFamily: fonts.regular, fontSize: 15, lineHeight: 20, color: colors.muted },
  group: { gap: 10 },
  label: { fontFamily: fonts.semibold, fontSize: 15, color: colors.ink },
  photos: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  photo: { width: 72, height: 72, borderRadius: 12, backgroundColor: colors.sand },
  addPhoto: { alignItems: 'center', justifyContent: 'center' },
  modes: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
})
