/**
 * Saved's Places tab: the single places you saved, newest first, each with its kind and
 * area and a bookmark to remove it. "Add a place" searches Apple's places (the same
 * picker as Make). Tapping a place opens PlaceSheet. Used by the Saved screen.
 */
import { useState } from 'react'
import { Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native'
import { Bookmark, Search } from 'lucide-react-native'
import type { SavedPlace, SavePlaceBody } from '@breadcrumb/contracts'
import { AppText } from '@/components/AppText'
import { StateView } from '@/components/StateView'
import { kindLabel } from '@/features/make/placeKinds'
import { PlacePicker } from '@/features/make/PlacePicker'
import { colors, fonts } from '@/theme/tokens'
import { PlaceSheet } from './PlaceSheet'
import { savedStyles } from './savedStyles'
import type { useSavedPlaces } from './useSavedPlaces'

/** "Café · Back Bay", or the street when neither is known. */
const placeLine = (p: SavedPlace) =>
  [kindLabel(p.kind), p.neighborhood].filter(Boolean).join(' · ') || (p.address?.split(',')[0] ?? '') || (p.latitude === null ? 'Added by you' : '')

export function PlacesTab({ saved }: { saved: ReturnType<typeof useSavedPlaces> }) {
  const [picking, setPicking] = useState(false)
  const [open, setOpen] = useState<SavedPlace | null>(null)
  const [refreshing, setRefreshing] = useState(false)
  const { places, failed } = saved

  const add = (place: SavePlaceBody) => {
    // Picking one you already have leaves it saved.
    const spot = { name: place.name, latitude: place.latitude ?? null, longitude: place.longitude ?? null }
    if (!saved.find(spot)) void saved.toggle(place)
  }

  if (failed) {
    return (
      <StateView kind="message" title="Couldn’t load your places" body="Check your connection and try again." action={{ label: 'Try again', onPress: () => void saved.reload() }} />
    )
  }
  if (!places) return <StateView kind="loading" />

  return (
    <ScrollView
      contentContainerStyle={savedStyles.list}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={async () => {
            setRefreshing(true)
            await saved.reload()
            setRefreshing(false)
          }}
          tintColor={colors.muted}
        />
      }
    >
      <Pressable accessibilityRole="button" onPress={() => setPicking(true)} style={({ pressed }) => [styles.add, pressed && savedStyles.pressed]}>
        <Search size={18} strokeWidth={2} color={colors.ink2} />
        <AppText style={styles.addText}>Add a place</AppText>
      </Pressable>

      {places.length === 0 ? (
        <View style={savedStyles.empty}>
          <AppText style={savedStyles.emptyTitle}>No places saved yet</AppText>
          <AppText style={savedStyles.emptyBody}>Tap the bookmark next to any stop on an itinerary, or add a place you’ve been meaning to try.</AppText>
        </View>
      ) : (
        places.map((place) => <PlaceRow key={place.id} place={place} onPress={() => setOpen(place)} onRemove={() => void saved.toggle(bodyOf(place))} />)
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
    </ScrollView>
  )
}

/** The parts of a saved place that identify it to toggle(). */
const bodyOf = (p: SavedPlace): SavePlaceBody => ({ name: p.name, latitude: p.latitude, longitude: p.longitude })

/** One saved place. */
function PlaceRow({ place, onPress, onRemove }: { place: SavedPlace; onPress: () => void; onRemove: () => void }) {
  const line = placeLine(place)
  return (
    <View style={savedStyles.row}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={[place.name, line].filter(Boolean).join('. ')}
        onPress={onPress}
        style={({ pressed }) => [savedStyles.body, pressed && savedStyles.pressed]}
      >
        <AppText style={savedStyles.name}>{place.name}</AppText>
        {line ? <AppText style={savedStyles.line}>{line}</AppText> : null}
      </Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel={`Remove ${place.name} from saved`} hitSlop={6} onPress={onRemove} style={savedStyles.bookmark}>
        <Bookmark size={21} strokeWidth={2} color={colors.ink} fill={colors.ink} />
      </Pressable>
    </View>
  )
}

const styles = StyleSheet.create({
  add: { marginHorizontal: 20, marginTop: 16, marginBottom: 6, height: 48, borderRadius: 24, backgroundColor: colors.sand, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 18 },
  addText: { fontFamily: fonts.regular, fontSize: 17, color: colors.ink2 },
})
