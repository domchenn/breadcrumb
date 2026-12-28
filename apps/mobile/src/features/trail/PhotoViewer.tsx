/**
 * The itinerary page's photo overlay: PhotoViewer shows one photo on a dark screen with
 * who took it, where and their caption. Captions the app wrote itself
 * ("At <place>") are left out, since the place is already shown.
 */
import { Image, Modal, Pressable, StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { X } from 'lucide-react-native'
import type { TrailCreator, TrailPhoto } from '@breadcrumb/contracts'
import { AppText } from '@/components/AppText'
import { Avatar } from '@/components/PersonRow'
import { colors, fonts, text } from '@/theme/tokens'

/** The photo's caption, unless it's the app's own "At <place>". */
export function photoCaption(photo: TrailPhoto, placeName?: string | null): string | null {
  const caption = photo.caption?.trim() || null
  if (!caption) return null
  if (placeName && caption === `At ${placeName}`) return null
  return caption
}

/** "Priya Shah", else "@priya", else "Someone". */
export function displayName(person: Pick<TrailCreator, 'username' | 'display_name'> | null): string {
  return person?.display_name?.trim() || (person?.username ? `@${person.username}` : 'Someone')
}

/** Who took a photo, or "You". */
export function uploaderName(photo: TrailPhoto, userId: string | null): string {
  if (userId && photo.uploader?.id === userId) return 'You'
  return displayName(photo.uploader)
}

export type ViewedPhoto = {
  photo: TrailPhoto
  /** Under the name, e.g. "Stop 1 · Tatte" or "Done · 9:20". */
  where: string | null
  /** Larger text under the photo (e.g. the creator's tip for the stop). */
  note?: string | null
}

export function PhotoViewer({ viewed, userId, onClose }: { viewed: ViewedPhoto | null; userId: string | null; onClose: () => void }) {
  const insets = useSafeAreaInsets()
  const photo = viewed?.photo
  const note = viewed?.note ?? (photo ? photoCaption(photo) : null)
  return (
    <Modal visible={viewed !== null} transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <View style={styles.dark}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Close"
          onPress={onClose}
          hitSlop={8}
          style={[styles.close, { top: insets.top + 12 }]}
        >
          <X size={20} strokeWidth={2.25} color={colors.white} />
        </Pressable>
        {photo ? (
          <>
            <Image source={{ uri: photo.url }} style={styles.big} resizeMode="cover" accessibilityIgnoresInvertColors />
            <View style={styles.who}>
              {photo.uploader ? <Avatar person={photo.uploader} size={32} /> : null}
              <View style={styles.whoText}>
                <AppText style={styles.name}>{uploaderName(photo, userId)}</AppText>
                {viewed?.where ? <AppText style={styles.where}>{viewed.where}</AppText> : null}
              </View>
            </View>
            {note ? <AppText style={styles.note}>{note}</AppText> : null}
          </>
        ) : null}
      </View>
    </Modal>
  )
}

const styles = StyleSheet.create({
  dark: { flex: 1, backgroundColor: colors.ink, justifyContent: 'center', paddingHorizontal: 16 },
  close: {
    position: 'absolute',
    right: 16,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  big: { width: '100%', aspectRatio: 3 / 4, borderRadius: 16, backgroundColor: colors.ink2 },
  who: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 16 },
  whoText: { gap: 2 },
  name: { fontFamily: fonts.bold, fontSize: text.base, color: colors.white },
  where: { fontFamily: fonts.regular, fontSize: text.sm, color: colors.lineStrong },
  note: { fontFamily: fonts.regular, fontSize: text.base, lineHeight: 22, color: colors.white, marginTop: 12 },
})
