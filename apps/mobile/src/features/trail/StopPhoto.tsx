/**
 * A stop's photo on the itinerary page: one small rounded square at the right, with how
 * many there are when there's more than one. Tap it to see them large (PhotoViewer).
 * When you may add photos, a small camera button sits on its corner; with no photos yet,
 * the square itself is Add photo. Renders nothing with no photos and no adding.
 * Used by ItineraryStops and TrailPage (photos not tied to a stop).
 */
import { ActivityIndicator, Image, Pressable, StyleSheet, View } from 'react-native'
import { Camera } from 'lucide-react-native'
import type { TrailPhoto } from '@breadcrumb/contracts'
import { AppText } from '@/components/AppText'
import { choosePhotoSource, type PhotoSource } from '@/components/choosePhotoSource'
import { colors, fonts } from '@/theme/tokens'

const SIZE = 88

export function StopPhoto({
  photos,
  place,
  onOpen,
  onAdd,
  uploading = false,
}: {
  photos: TrailPhoto[]
  place: string
  onOpen: () => void
  /** Set when you may add a photo here. */
  onAdd?: (source: PhotoSource) => void
  uploading?: boolean
}) {
  const first = photos[0]
  const add = onAdd ? () => choosePhotoSource(onAdd, place) : undefined
  if (!first) {
    if (!add) return null
    return (
      <Pressable accessibilityRole="button" accessibilityLabel={`Add a photo of ${place}`} disabled={uploading} onPress={add} style={({ pressed }) => [styles.empty, pressed && styles.pressed]}>
        {uploading ? <ActivityIndicator color={colors.crumbStrong} /> : <Camera size={21} strokeWidth={2} color={colors.crumbStrong} />}
        <AppText style={styles.emptyText}>{uploading ? 'Uploading' : 'Add photo'}</AppText>
      </Pressable>
    )
  }
  return (
    <View>
      <Pressable
        accessibilityRole="imagebutton"
        accessibilityLabel={photos.length > 1 ? `${photos.length} photos of ${place}` : `Photo of ${place}`}
        onPress={onOpen}
        style={({ pressed }) => pressed && styles.pressed}
      >
        <Image source={{ uri: first.url }} style={styles.photo} accessibilityIgnoresInvertColors />
        {photos.length > 1 ? (
          <View style={styles.count}>
            <AppText style={styles.countText}>{photos.length}</AppText>
          </View>
        ) : null}
      </Pressable>
      {add ? (
        <Pressable accessibilityRole="button" accessibilityLabel={`Add a photo of ${place}`} disabled={uploading} onPress={add} hitSlop={8} style={styles.add}>
          {uploading ? <ActivityIndicator size="small" color={colors.crumbStrong} /> : <Camera size={15} strokeWidth={2.2} color={colors.crumbStrong} />}
        </Pressable>
      ) : null}
    </View>
  )
}

const styles = StyleSheet.create({
  photo: { width: SIZE, height: SIZE, borderRadius: 14, backgroundColor: colors.sand },
  count: { position: 'absolute', left: 6, top: 6, minWidth: 20, height: 20, borderRadius: 10, paddingHorizontal: 6, backgroundColor: colors.ink, alignItems: 'center', justifyContent: 'center' },
  countText: { fontFamily: fonts.semibold, fontSize: 12, lineHeight: 15, color: colors.white },
  add: {
    position: 'absolute',
    right: -6,
    bottom: -6,
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.lineStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  empty: { width: SIZE, height: SIZE, borderRadius: 14, borderWidth: 1.5, borderStyle: 'dashed', borderColor: colors.lineStrong, alignItems: 'center', justifyContent: 'center', gap: 4 },
  emptyText: { fontFamily: fonts.semibold, fontSize: 12, lineHeight: 15, color: colors.crumbStrong },
  pressed: { opacity: 0.7 },
})
