/**
 * Saved's Places tab: the single places you saved, newest first, each with its kind and
 * area and a bookmark to remove it. "Add a place" searches Apple's places (the same
 * picker as Make). Tapping a place opens PlaceSheet. Used by the Saved screen.
 */
import { useState } from 'react'
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native'
import { Bookmark, Search } from 'lucide-react-native'
import type { SavedPlace, SavePlaceBody } from '@breadcrumb/contracts'
import { AppText } from '@/components/AppText'
import { Button } from '@/components/Button'
import { kindLabel } from '@/features/make/placeKinds'
import { PlacePicker } from '@/features/make/PlacePicker'
import { colors, display, system } from '@/theme/tokens'
import { PlaceSheet } from './PlaceSheet'
import type { useSavedPlaces } from './useSavedPlaces'

/** "Café · Back Bay", or the street when neither is known. */
export const placeLine = (p: SavedPlace) =>
  [kindLabel(p.kind), p.neighborhood].filter(Boolean).join(' · ') || (p.address?.split(',')[0] ?? '') || (p.latitude === null ? 'Added by you' : '')

export function PlacesTab({ saved }: { saved: ReturnType<typeof useSavedPlaces> }) {
  const [picking, setPicking] = useState(false)
  const [open, setOpen] = useState<SavedPlace | null>(null)
  const { places, failed } = saved

  const add = (place: SavePlaceBody) => {
    // Picking one you already have leaves it saved.
    const spot = { name: place.name, latitude: place.latitude ?? null, longitude: place.longitude ?? null }
    if (!saved.find(spot)) void saved.toggle(place)
  }

  if (failed) {
    return (
      <View style={styles.message}>
        <AppText style={styles.messageTitle}>Couldn’t load your places</AppText>
        <AppText style={styles.messageBody}>Check your connection and try again.</AppText>
        <Button label="Try again" variant="secondary" onPress={() => void saved.reload()} />
      </View>
    )
  }
  if (!places) return <ActivityIndicator color={colors.crumbStrong} style={styles.message} />

  return (
    <View>
      <Pressable accessibilityRole="button" onPress={() => setPicking(true)} style={({ pressed }) => [styles.add, pressed && styles.pressed]}>
        <Search size={18} strokeWidth={2} color={colors.ink2} />
        <AppText style={styles.addText}>Add a place</AppText>
      </Pressable>

      {places.length === 0 ? (
        <View style={styles.message}>
          <AppText style={styles.messageTitle}>No places saved yet</AppText>
          <AppText style={styles.messageBody}>Tap the bookmark next to any stop on an itinerary, or add a place you’ve been meaning to try.</AppText>
        </View>
      ) : (
        places.map((place) => <PlaceSavedRow key={place.id} place={place} onPress={() => setOpen(place)} onRemove={() => void saved.toggle(bodyOf(place))} />)
      )}

      <PlacePicker
        open={picking}
        title=""
        next={[]}
        onPick={(p) => add('latitude' in p ? { name: p.name, address: p.address, latitude: p.latitude, longitude: p.longitude, neighborhood: p.neighborhood, kind: p.kind ?? null } : { name: p.name })}
        onClose={() => setPicking(false)}
      />
      <PlaceSheet
        place={open}
        onRemove={(place) => {
          setOpen(null)
          void saved.toggle(bodyOf(place))
        }}
        onClose={() => setOpen(null)}
      />
    </View>
  )
}

/** The parts of a saved place that identify it to toggle(). */
export const bodyOf = (p: SavedPlace): SavePlaceBody => ({ name: p.name, latitude: p.latitude, longitude: p.longitude })

/** One saved place. Also shown in Saved's search results. */
export function PlaceSavedRow({ place, onPress, onRemove }: { place: SavedPlace; onPress: () => void; onRemove: () => void }) {
  const line = placeLine(place)
  return (
    <View style={styles.row}>
      <Pressable accessibilityRole="button" accessibilityLabel={[place.name, line].filter(Boolean).join('. ')} onPress={onPress} style={({ pressed }) => [styles.rowMain, pressed && styles.pressed]}>
        <AppText style={styles.name} numberOfLines={1}>
          {place.name}
        </AppText>
        {line ? (
          <AppText style={styles.line} numberOfLines={1}>
            {line}
          </AppText>
        ) : null}
      </Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel={`Remove ${place.name} from saved`} hitSlop={4} onPress={onRemove} style={styles.bookmark}>
        <Bookmark size={21} strokeWidth={2} color={colors.ink} fill={colors.ink} />
      </Pressable>
    </View>
  )
}

const styles = StyleSheet.create({
  pressed: { opacity: 0.6 },
  add: { marginTop: 16, marginBottom: 6, height: 48, borderRadius: 24, backgroundColor: colors.sand, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 18 },
  addText: { ...system.regular, fontSize: 17, color: colors.ink2 },
  row: { minHeight: 74, flexDirection: 'row', alignItems: 'center', gap: 14, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.lineStrong },
  rowMain: { flex: 1, minWidth: 0, paddingVertical: 14, gap: 2 },
  name: { fontFamily: display.semibold, fontSize: 20, lineHeight: 25, letterSpacing: display.tracking(20), color: colors.ink },
  line: { ...system.regular, fontSize: 15, lineHeight: 20, color: colors.muted },
  bookmark: { width: 40, height: 44, marginRight: -8, alignItems: 'center', justifyContent: 'center' },
  message: { paddingVertical: 48, paddingHorizontal: 20, alignItems: 'center', gap: 8 },
  messageTitle: { fontFamily: display.semibold, fontSize: 20, lineHeight: 25, letterSpacing: display.tracking(20), color: colors.ink, textAlign: 'center' },
  messageBody: { ...system.regular, fontSize: 15, lineHeight: 21, color: colors.ink2, textAlign: 'center', maxWidth: 290 },
})
