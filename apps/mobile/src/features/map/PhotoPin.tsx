/**
 * A trail's pin on the Map tab (redesign): its first photo in a round frame with a small
 * pointer under it (the category icon when it has no photos yet), at the trail's first
 * stop. The selected trail's frame turns dark; others fade while one is selected.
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
  dimmed,
  onPress,
}: {
  trail: FeedTrail
  latitude: number
  longitude: number
  selected: boolean
  dimmed: boolean
  onPress: () => void
}) {
  const photo = useCardPhotos(trail.id)?.[0]?.url ?? trail.coverImageUrl
  return (
    // A new key when the look changes, so the native marker picks it up.
    <PinMarker
      key={`${trail.id}-${selected}-${dimmed}-${photo ?? 'icon'}`}
      trail={trail}
      latitude={latitude}
      longitude={longitude}
      selected={selected}
      dimmed={dimmed}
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
  dimmed,
  photo,
  onPress,
}: {
  trail: FeedTrail
  latitude: number
  longitude: number
  selected: boolean
  dimmed: boolean
  photo: string | null
  onPress: () => void
}) {
  const [loaded, setLoaded] = useState(false)
  const Icon = CATEGORY_ICONS[trail.category ?? 'other']
  const ring = selected ? colors.ink : colors.white
  return (
    <Marker
      coordinate={{ latitude, longitude }}
      anchor={{ x: 0.5, y: 1 }}
      tracksViewChanges={photo !== null && !loaded}
      onPress={onPress}
      accessibilityLabel={trail.title}
      zIndex={selected ? 5 : 2}
      opacity={dimmed ? 0.45 : 1}
    >
      <View style={styles.wrap}>
        <View style={[styles.frame, { backgroundColor: ring }]}>
          {photo ? (
            <Image source={{ uri: photo }} onLoad={() => setLoaded(true)} style={styles.photo} accessibilityIgnoresInvertColors />
          ) : (
            <View style={[styles.photo, styles.icon]}>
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
  photo: { width: 40, height: 40, borderRadius: 20 },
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
