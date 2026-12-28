/**
 * The itinerary page's photo overlay: PhotoViewer shows photos one at a time on a dark
 * screen (swipe between them) with who took each, where and their caption, and Delete on
 * your own or Report on someone else's. Captions the app wrote itself ("At <place>") are
 * left out, since the place is already shown.
 */
import { useState } from 'react'
import { Alert, FlatList, Image, Modal, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { MoreHorizontal, Trash2, X } from 'lucide-react-native'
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

export type ViewedPhotos = {
  photos: TrailPhoto[]
  /** The one to open on. */
  index: number
}

export function PhotoViewer({
  viewed,
  userId,
  placeOf,
  onClose,
  onDelete,
  onReport,
}: {
  viewed: ViewedPhotos | null
  userId: string | null
  /** The stop a photo was taken at, shown under the name. */
  placeOf: (photo: TrailPhoto) => string | null
  onClose: () => void
  /** Your own photo (asked first). */
  onDelete: (photo: TrailPhoto) => void
  onReport: (photo: TrailPhoto) => void
}) {
  return (
    <Modal visible={viewed !== null} transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      {viewed ? <Pages viewed={viewed} userId={userId} placeOf={placeOf} onClose={onClose} onDelete={onDelete} onReport={onReport} /> : null}
    </Modal>
  )
}

function Pages({ viewed, userId, placeOf, onClose, onDelete, onReport }: Omit<Parameters<typeof PhotoViewer>[0], 'viewed'> & { viewed: ViewedPhotos }) {
  const insets = useSafeAreaInsets()
  const { width } = useWindowDimensions()
  const [index, setIndex] = useState(viewed.index)
  const photo = viewed.photos[index]
  if (!photo) return null
  const mine = userId !== null && photo.uploader?.id === userId
  const place = placeOf(photo)
  const caption = photoCaption(photo, place)

  const confirmDelete = () =>
    Alert.alert('Delete this photo?', 'It’s removed from the itinerary.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => {
          onClose()
          onDelete(photo)
        },
      },
    ])

  return (
    <View style={styles.dark}>
      <FlatList
        horizontal
        pagingEnabled
        style={styles.pager}
        data={viewed.photos}
        keyExtractor={(p) => p.id}
        initialScrollIndex={viewed.index}
        getItemLayout={(_, i) => ({ length: width, offset: width * i, index: i })}
        showsHorizontalScrollIndicator={false}
        onMomentumScrollEnd={(e) => setIndex(Math.round(e.nativeEvent.contentOffset.x / width))}
        renderItem={({ item }) => (
          <View style={[styles.page, { width }]}>
            <Image source={{ uri: item.url }} style={styles.big} resizeMode="cover" accessibilityLabel={item.caption ?? 'Photo'} accessibilityIgnoresInvertColors />
          </View>
        )}
      />
      <View style={styles.info}>
        <View style={styles.who}>
          {photo.uploader ? <Avatar person={photo.uploader} size={32} /> : null}
          <View style={styles.whoText}>
            <AppText style={styles.name}>{uploaderName(photo, userId)}</AppText>
            {place ? <AppText style={styles.where}>{place}</AppText> : null}
          </View>
          {viewed.photos.length > 1 ? (
            <AppText style={styles.where}>
              {index + 1} of {viewed.photos.length}
            </AppText>
          ) : null}
        </View>
        {caption ? <AppText style={styles.note}>{caption}</AppText> : null}
      </View>
      <View style={[styles.top, { top: insets.top + 12 }]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={mine ? 'Delete this photo' : 'Report or block'}
          onPress={mine ? confirmDelete : () => onReport(photo)}
          hitSlop={6}
          style={styles.round}
        >
          {mine ? <Trash2 size={18} strokeWidth={2.25} color={colors.white} /> : <MoreHorizontal size={20} strokeWidth={2.25} color={colors.white} />}
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={onClose} hitSlop={6} style={styles.round}>
          <X size={20} strokeWidth={2.25} color={colors.white} />
        </Pressable>
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  dark: { flex: 1, backgroundColor: colors.ink, justifyContent: 'center' },
  pager: { flexGrow: 0 },
  page: { paddingHorizontal: 16 },
  big: { width: '100%', aspectRatio: 3 / 4, borderRadius: 16, backgroundColor: colors.ink2 },
  info: { paddingHorizontal: 16 },
  top: { position: 'absolute', right: 16, flexDirection: 'row', gap: 10 },
  round: { width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(255,255,255,0.16)', alignItems: 'center', justifyContent: 'center' },
  who: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 16 },
  whoText: { flex: 1, gap: 2 },
  name: { fontFamily: fonts.bold, fontSize: text.base, color: colors.white },
  where: { fontFamily: fonts.regular, fontSize: text.sm, color: colors.lineStrong },
  note: { fontFamily: fonts.regular, fontSize: text.base, lineHeight: 22, color: colors.white, marginTop: 12 },
})
