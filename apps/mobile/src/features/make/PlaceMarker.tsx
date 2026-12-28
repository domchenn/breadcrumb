/**
 * A stop on Make a trail's map (prototype Make board): a white circle with its stop
 * number in an orange ring (a small white + when `number` is null; Make no longer shows
 * those, owner 2026-12-02). The place's
 * name sits under it. Tapping toggles it. The caller keys it by name and number so the
 * native marker redraws when it changes. Used by src/app/make.tsx.
 */
import { StyleSheet, View } from 'react-native'
import { Marker } from 'react-native-maps'
import { Plus } from 'lucide-react-native'
import { AppText } from '@/components/AppText'
import { colors, fonts } from '@/theme/tokens'

const BOX = { width: 140, height: 52 }
/** The dot's middle sits on the place: it's 17 pt from the top of the 52 pt box. */
const CENTER_OFFSET = { x: 0, y: BOX.height / 2 - 17 }

export function PlaceMarker({
  name,
  latitude,
  longitude,
  number,
  onPress,
}: {
  name: string
  latitude: number
  longitude: number
  /** The stop number once added; null shows the +. */
  number: number | null
  onPress: () => void
}) {
  return (
    <Marker
      coordinate={{ latitude, longitude }}
      centerOffset={CENTER_OFFSET}
      tracksViewChanges={false}
      onPress={onPress}
      accessibilityLabel={number !== null ? `Remove ${name}` : `Add ${name}`}
      zIndex={number !== null ? 5 : 2}
    >
      {/* Not collapsable: flattened away, the marker would sit off its place (see TrailMap). */}
      <View collapsable={false} style={styles.box}>
        <View style={styles.dotArea}>
          {number !== null ? (
            <View style={styles.added}>
              <AppText style={styles.number}>{number}</AppText>
            </View>
          ) : (
            <View style={styles.add}>
              <Plus size={12} strokeWidth={3} color={colors.ink} />
            </View>
          )}
        </View>
        <AppText style={styles.label} numberOfLines={1}>
          {name}
        </AppText>
      </View>
    </Marker>
  )
}

const styles = StyleSheet.create({
  box: { ...BOX, alignItems: 'center' },
  dotArea: { width: 34, height: 34, alignItems: 'center', justifyContent: 'center' },
  added: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: colors.white,
    borderWidth: 3,
    borderColor: colors.crumb,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: colors.ink,
    shadowOpacity: 0.25,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 4 },
  },
  number: { fontFamily: fonts.extrabold, fontSize: 14, color: colors.ink },
  add: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: colors.ink,
    shadowOpacity: 0.22,
    shadowRadius: 5,
    shadowOffset: { width: 0, height: 3 },
  },
  label: {
    marginTop: 1,
    fontFamily: fonts.bold,
    fontSize: 11,
    color: colors.ink2,
    textShadowColor: colors.sand,
    textShadowRadius: 3,
    textShadowOffset: { width: 0, height: 0 },
  },
})
