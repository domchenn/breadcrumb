/**
 * Trail page photo overlays (Trail page prototype board): PhotoViewer shows one photo on
 * a dark screen with who took it, where and their caption; StopPhotosSheet is the sheet
 * of every photo people posted at one stop, two to a row. Captions the app wrote itself
 * ("At <place>") are left out, since the place is already shown.
 */
import { Image, Modal, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { X } from 'lucide-react-native'
import type { TrailCreator, TrailPhoto } from '@breadcrumb/contracts'
import { AppText } from '@/components/AppText'
import { Avatar } from '@/components/PersonRow'
import { colors, fonts, radius, text } from '@/theme/tokens'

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

export function StopPhotosSheet({
  placeName,
  photos,
  onClose,
  onReport,
}: {
  /** The stop whose photos are open, or null when closed. */
  placeName: string | null
  photos: TrailPhoto[]
  onClose: () => void
  /** Long-press someone's photo to report it or block them. */
  onReport: (photo: TrailPhoto) => void
}) {
  const { width } = useWindowDimensions()
  const insets = useSafeAreaInsets()
  const tile = (width - 40 - 10) / 2
  return (
    <Modal visible={placeName !== null} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <View style={styles.sheet}>
        <View style={styles.handle} />
        <View style={styles.sheetHead}>
          <View style={styles.flex}>
            <AppText style={styles.sheetTitle}>{placeName}</AppText>
            <AppText style={styles.sheetSub}>
              {photos.length} {photos.length === 1 ? 'photo' : 'photos'} from people who went
            </AppText>
          </View>
          <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={onClose} hitSlop={8} style={styles.sheetClose}>
            <X size={18} strokeWidth={2.25} color={colors.ink} />
          </Pressable>
        </View>
        <ScrollView contentContainerStyle={[styles.grid, { paddingBottom: insets.bottom + 40 }]}>
          {photos.map((photo) => {
            const caption = photoCaption(photo, placeName)
            return (
              <Pressable
                key={photo.id}
                style={{ width: tile, gap: 7 }}
                onLongPress={() => onReport(photo)}
                accessibilityHint="Long-press to report or block"
              >
                <Image source={{ uri: photo.url }} style={[styles.tile, { width: tile, height: tile * 1.25 }]} accessibilityIgnoresInvertColors />
                <View style={styles.tileFoot}>
                  {photo.uploader ? <Avatar person={photo.uploader} size={20} /> : null}
                  <AppText style={styles.tileText}>
                    <AppText style={styles.tileName}>{displayName(photo.uploader)}</AppText>
                    {caption ? ` ${caption}` : ''}
                  </AppText>
                </View>
              </Pressable>
            )
          })}
        </ScrollView>
      </View>
    </Modal>
  )
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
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
  sheet: { flex: 1, backgroundColor: colors.white },
  handle: { alignSelf: 'center', width: 36, height: 5, borderRadius: 3, backgroundColor: colors.lineStrong, marginTop: 10 },
  sheetHead: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, paddingHorizontal: 20, paddingTop: 14, paddingBottom: 12 },
  sheetTitle: { fontFamily: fonts.extrabold, fontSize: 22, color: colors.ink, letterSpacing: -0.4 },
  sheetSub: { fontFamily: fonts.regular, fontSize: 14, color: colors.muted, marginTop: 2 },
  sheetClose: { width: 34, height: 34, borderRadius: 17, backgroundColor: colors.paper, alignItems: 'center', justifyContent: 'center' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 16, columnGap: 10, paddingHorizontal: 20, paddingTop: 6 },
  tile: { borderRadius: radius.md, backgroundColor: colors.sand },
  tileFoot: { flexDirection: 'row', alignItems: 'flex-start', gap: 7 },
  tileText: { flex: 1, fontFamily: fonts.regular, fontSize: text.sm, lineHeight: 18, color: colors.ink2 },
  tileName: { fontFamily: fonts.bold, fontSize: text.sm, color: colors.ink },
})
