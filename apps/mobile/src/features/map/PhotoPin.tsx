/**
 * A trail's pin on Explore's map (prototype Explore board): its first photo in a round
 * white frame with a small pointer under it (the category icon when it has no photos
 * yet), at the trail's first stop. The selected trail's frame turns orange and grows.
 * The marker redraws until its photo has loaded, then stops (for smooth panning).
 */
import { useState } from 'react'
import { Image, StyleSheet, View } from 'react-native'
import { Marker } from 'react-native-maps'
import type { FeedTrail } from '@breadcrumb/contracts'
import { CATEGORY_ICONS } from '@/components/TrailThumb'
import { useCardPhotos } from '@/features/explore/FeedCard'
import { colors } from '@/theme/tokens'

export function PhotoPin({
  trail,
  latitude,
  longitude,
  selected,
  onPress,
}: {
  trail: FeedTrail
  latitude: number
  longitude: number
  selected: boolean
  onPress: () => void
}) {
  const photo = useCardPhotos(trail.id)?.[0]?.url ?? trail.coverImageUrl
  return (
    // A new key when the look changes, so the native marker picks it up.
    <PinMarker
      key={`${trail.id}-${selected}-${photo ?? 'icon'}`}
      trail={trail}
      latitude={latitude}
      longitude={longitude}
      selected={selected}
      photo={photo}
      onPress={onPress}
    />
  )
}

function PinMarker({
  trail,
  latitude,
  longitude,
  selected,
  photo,
  onPress,
}: {
  trail: FeedTrail
  latitude: number
  longitude: number
  selected: boolean
  photo: string | null
  onPress: () => void
}) {
  const [loaded, setLoaded] = useState(false)
  const Icon = CATEGORY_ICONS[trail.category ?? 'other']
  const ring = selected ? colors.crumb : colors.white
  const size = selected ? 46 : 40
  return (
    <Marker
      coordinate={{ latitude, longitude }}
      anchor={{ x: 0.5, y: 1 }}
      tracksViewChanges={photo !== null && !loaded}
      onPress={onPress}
      accessibilityLabel={trail.title}
      zIndex={selected ? 5 : 2}
    >
      <View style={styles.wrap}>
        <View style={[styles.frame, { backgroundColor: ring }]}>
          {photo ? (
            <Image source={{ uri: photo }} onLoad={() => setLoaded(true)} style={[styles.photo, { width: size, height: size }]} accessibilityIgnoresInvertColors />
          ) : (
            <View style={[styles.photo, styles.icon, { width: size, height: size }]}>
              <Icon size={18} strokeWidth={2} color={colors.crumbStrong} />
            </View>
          )}
        </View>
        <View style={[styles.pointer, { borderTopColor: ring }]} />
      </View>
    </Marker>
  )
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', paddingHorizontal: 4, paddingTop: 2, paddingBottom: 4 },
  frame: {
    padding: 3,
    borderRadius: 999,
    shadowColor: colors.ink,
    shadowOpacity: 0.28,
    shadowRadius: 7,
    shadowOffset: { width: 0, height: 6 },
  },
  photo: { borderRadius: 999 },
  icon: { backgroundColor: colors.white, alignItems: 'center', justifyContent: 'center' },
  pointer: {
    width: 0,
    height: 0,
    marginTop: -2,
    borderLeftWidth: 7,
    borderRightWidth: 7,
    borderTopWidth: 9,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
  },
})
