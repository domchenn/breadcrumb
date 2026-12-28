/**
 * A row of trail photos that scrolls sideways, optionally starting with an Add photo
 * tile (Take photo / Choose from library). Tapping one opens it. Long-pressing one of your own photos asks
 * to delete it; someone else's, to report it. Used on the trail page.
 */
import { ActionSheetIOS, ActivityIndicator, Alert, Image, Platform, Pressable, ScrollView, StyleSheet } from 'react-native'
import { Camera } from 'lucide-react-native'
import type { TrailPhoto } from '@breadcrumb/contracts'
import { colors, fonts, radius, text } from '@/theme/tokens'
import { AppText } from './AppText'

export type PhotoSource = 'camera' | 'library'

/** Asks Take photo or Choose from library (an action sheet), then calls `onPick`. */
export function choosePhotoSource(onPick: (source: PhotoSource) => void, title?: string) {
  const pick = (i: number) => {
    if (i === 0) onPick('camera')
    if (i === 1) onPick('library')
  }
  if (Platform.OS === 'ios') {
    ActionSheetIOS.showActionSheetWithOptions({ title, options: ['Take photo', 'Choose from library', 'Cancel'], cancelButtonIndex: 2 }, pick)
  } else {
    Alert.alert(title ?? 'Add a photo', undefined, [
      { text: 'Take photo', onPress: () => pick(0) },
      { text: 'Choose from library', onPress: () => pick(1) },
      { text: 'Cancel', style: 'cancel' },
    ])
  }
}

export function PhotoStrip({
  photos,
  isMine,
  onView,
  onAdd,
  uploading = false,
  onDelete,
  onReport,
}: {
  photos: TrailPhoto[]
  isMine: (photo: TrailPhoto) => boolean
  /** Tapping a photo opens it. */
  onView: (photo: TrailPhoto) => void
  /** Shows the Add photo tile when set. */
  onAdd?: (source: PhotoSource) => void
  uploading?: boolean
  onDelete: (photo: TrailPhoto) => void
  /** Long-pressing someone else's photo: report it or block them. */
  onReport?: (photo: TrailPhoto) => void
}) {
  function choose() {
    if (onAdd) choosePhotoSource(onAdd)
  }

  function confirmDelete(photo: TrailPhoto) {
    Alert.alert('Delete this photo?', 'It’s removed from the itinerary.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => onDelete(photo) },
    ])
  }

  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.bleed} contentContainerStyle={styles.row}>
      {onAdd ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Add a photo"
          disabled={uploading}
          onPress={choose}
          style={({ pressed }) => [styles.add, pressed && styles.pressed]}
        >
          {uploading ? <ActivityIndicator color={colors.crumbStrong} /> : <Camera size={24} strokeWidth={2} color={colors.crumbStrong} />}
          <AppText style={styles.addLabel}>{uploading ? 'Uploading' : 'Add photo'}</AppText>
        </Pressable>
      ) : null}
      {photos.map((photo) => {
        const mine = isMine(photo)
        return (
          <Pressable
            key={photo.id}
            accessibilityRole="imagebutton"
            onPress={() => onView(photo)}
            accessibilityLabel={photo.caption ?? 'Itinerary photo'}
            accessibilityHint={mine ? 'Long-press to delete' : onReport ? 'Long-press to report or block' : undefined}
            onLongPress={mine ? () => confirmDelete(photo) : onReport ? () => onReport(photo) : undefined}
          >
            <Image source={{ uri: photo.url }} style={styles.photo} />
          </Pressable>
        )
      })}
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  /** Runs to the screen's edges, past the page's 20 pt margins. */
  bleed: { marginHorizontal: -20 },
  row: { gap: 8, paddingTop: 12, paddingHorizontal: 20 },
  add: {
    width: 104,
    height: 150,
    borderRadius: radius.small,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: colors.lineStrong,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  pressed: { opacity: 0.6 },
  addLabel: { fontFamily: fonts.semibold, fontSize: text.xs, color: colors.crumbStrong },
  photo: { width: 120, height: 150, borderRadius: radius.small, backgroundColor: colors.sand },
})
