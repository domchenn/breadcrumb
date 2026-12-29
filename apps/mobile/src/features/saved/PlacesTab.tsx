/**
 * Saved's Places tab: the single places you saved, as a list (newest first, with kind,
 * area, which itineraries go there and a bookmark to remove it) or on a map of just those
 * places; the pill above the tab bar switches. "Add a place" searches Apple's places (the
 * same picker as Make). Tapping a place or its pin opens PlaceSheet. Used by Saved, which
 * holds `mapped` so it can stop swiping between tabs while the map shows.
 */
import { useState } from 'react'
import { Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native'
import { Bookmark, Search } from 'lucide-react-native'
import type { SavedPlace, SavePlaceBody } from '@breadcrumb/contracts'
import { AppText } from '@/components/AppText'
import { MapPill, TAB_BAR_TOP } from '@/components/MapPill'
import { StateView } from '@/components/StateView'
import { mappableStops, TrailMap } from '@/components/TrailMap'
import { kindLabel } from '@/features/make/placeKinds'
import { PlacePicker } from '@/features/make/PlacePicker'
import { useSession } from '@/lib/session'
import { colors, fonts } from '@/theme/tokens'
import { PlaceSheet } from './PlaceSheet'
import { savedStyles } from './savedStyles'
import { itinerariesLine, usePlaceItineraries } from './usePlaceItineraries'
import type { useSavedPlaces } from './useSavedPlaces'

/** "Café · Back Bay", or the street when neither is known. */
const placeLine = (p: SavedPlace) =>
  [kindLabel(p.kind), p.neighborhood].filter(Boolean).join(' · ') || (p.address?.split(',')[0] ?? '') || (p.latitude === null ? 'Added by you' : '')

/** Keeps pins clear of "Add a place" above and the List pill and tab bar below. */
const MAP_EDGE = { top: 130, right: 60, bottom: TAB_BAR_TOP + 90, left: 60 }

export function PlacesTab({ saved, mapped, onMapped }: { saved: ReturnType<typeof useSavedPlaces>; mapped: boolean; onMapped: (mapped: boolean) => void }) {
  const me = useSession().session?.user.id ?? null
  const [picking, setPicking] = useState(false)
  const [open, setOpen] = useState<SavedPlace | null>(null)
  const [refreshing, setRefreshing] = useState(false)
  const { places, failed } = saved
  const { itinerariesFor, reload: reloadItineraries } = usePlaceItineraries(places)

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

  const stops = places.map((p) => ({ id: p.id, placeName: p.name, latitude: p.latitude, longitude: p.longitude }))
  const unpinned = places.length - mappableStops(stops).length
  // Removing the last place on the map goes back to the list, which says how to add one.
  const onMap = mapped && places.length > 0
  const addButton = (
    <Pressable accessibilityRole="button" onPress={() => setPicking(true)} style={({ pressed }) => [styles.add, onMap && styles.addOnMap, pressed && (onMap ? styles.addOnMapPressed : savedStyles.pressed)]}>
      <Search size={18} strokeWidth={2} color={colors.ink2} />
      <AppText style={styles.addText}>Add a place</AppText>
    </Pressable>
  )

  return (
    <View style={styles.flex}>
      {onMap ? (
        <View style={styles.flex}>
          {unpinned === places.length ? (
            <View style={[savedStyles.empty, styles.noPins]}>
              <AppText style={savedStyles.emptyTitle}>Nothing to map yet</AppText>
              <AppText style={savedStyles.emptyBody}>The places you saved don’t have a location. Ones you pick from search do.</AppText>
            </View>
          ) : (
            <TrailMap stops={stops} numbered={false} showsUser edgePadding={MAP_EDGE} onPressStop={(id) => setOpen(places.find((p) => p.id === id) ?? null)} style={styles.flex} />
          )}
          <View style={styles.overMap} pointerEvents="box-none">
            {addButton}
            {unpinned > 0 && unpinned < places.length ? (
              <AppText style={styles.unpinned}>{unpinned === 1 ? '1 place has no location' : `${unpinned} places have no location`}</AppText>
            ) : null}
          </View>
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={savedStyles.list}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={async () => {
                setRefreshing(true)
                await Promise.all([saved.reload(), reloadItineraries()])
                setRefreshing(false)
              }}
              tintColor={colors.muted}
            />
          }
        >
          {addButton}
          {places.length === 0 ? (
            <View style={savedStyles.empty}>
              <AppText style={savedStyles.emptyTitle}>No places saved yet</AppText>
              <AppText style={savedStyles.emptyBody}>Tap the bookmark next to any stop on an itinerary, or add a place you’ve been meaning to try.</AppText>
            </View>
          ) : (
            places.map((place) => (
              <PlaceRow
                key={place.id}
                place={place}
                on={itinerariesLine(itinerariesFor(place), me)}
                onPress={() => setOpen(place)}
                onRemove={() => void saved.toggle(bodyOf(place))}
              />
            ))
          )}
        </ScrollView>
      )}
      <MapPill shows={onMap ? 'list' : 'map'} hidden={places.length === 0} onPress={() => onMapped(!onMap)} />

      <PlacePicker
        open={picking}
        title=""
        next={[]}
        onPick={(p) => add('latitude' in p ? { name: p.name, address: p.address, latitude: p.latitude, longitude: p.longitude, neighborhood: p.neighborhood, kind: p.kind ?? null } : { name: p.name })}
        onClose={() => setPicking(false)}
      />
      <PlaceSheet
        place={open}
        trails={open ? itinerariesFor(open) : []}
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
const bodyOf = (p: SavedPlace): SavePlaceBody => ({ name: p.name, latitude: p.latitude, longitude: p.longitude })

/** One saved place; `on` says which itineraries go there. */
function PlaceRow({ place, on, onPress, onRemove }: { place: SavedPlace; on: string | null; onPress: () => void; onRemove: () => void }) {
  const line = placeLine(place)
  return (
    <View style={savedStyles.row}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={[place.name, line, on].filter(Boolean).join('. ')}
        onPress={onPress}
        style={({ pressed }) => [savedStyles.body, pressed && savedStyles.pressed]}
      >
        <AppText style={savedStyles.name}>{place.name}</AppText>
        {line ? <AppText style={savedStyles.line}>{line}</AppText> : null}
        {on ? <AppText style={[savedStyles.line, styles.on]}>{on}</AppText> : null}
      </Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel={`Remove ${place.name} from saved`} hitSlop={6} onPress={onRemove} style={savedStyles.bookmark}>
        <Bookmark size={21} strokeWidth={2} color={colors.ink} fill={colors.ink} />
      </Pressable>
    </View>
  )
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  overMap: { position: 'absolute', top: 0, left: 0, right: 0 },
  addOnMap: { backgroundColor: colors.white, shadowColor: colors.ink, shadowOpacity: 0.14, shadowRadius: 10, shadowOffset: { width: 0, height: 3 } },
  addOnMapPressed: { backgroundColor: colors.sand },
  unpinned: { alignSelf: 'center', overflow: 'hidden', borderRadius: 12, paddingHorizontal: 12, paddingVertical: 4, backgroundColor: colors.white, fontFamily: fonts.medium, fontSize: 13, lineHeight: 17, color: colors.ink2 },
  noPins: { paddingTop: 120 },
  on: { fontFamily: fonts.medium, color: colors.crumbStrong },
  add: { marginHorizontal: 20, marginTop: 16, marginBottom: 6, height: 48, borderRadius: 24, backgroundColor: colors.sand, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 18 },
  addText: { fontFamily: fonts.regular, fontSize: 17, color: colors.ink2 },
})
