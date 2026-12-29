/**
 * One saved place: where it is on a map, its address, itineraries that go there (real
 * ones, from the feed, matched by lib/samePlace), Apple Maps / Google Maps, and Remove.
 * Opened from Saved's Places tab.
 */
import { useEffect, useState } from 'react'
import { Linking, Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native'
import { useRouter } from 'expo-router'
import { ChevronRight } from 'lucide-react-native'
import type { FeedTrail, SavedPlace } from '@breadcrumb/contracts'
import { AppText } from '@/components/AppText'
import { Button } from '@/components/Button'
import { TrailMap } from '@/components/TrailMap'
import { firstName } from '@/features/explore/HomePost'
import { kindLabel } from '@/features/make/placeKinds'
import { api } from '@/lib/api'
import { placeLink } from '@/lib/mapsLinks'
import { samePlace } from '@/lib/samePlace'
import { colors, display, fonts } from '@/theme/tokens'

/** "Tatte, Public Garden, then the ICA". */
const stopNames = (trail: FeedTrail) => trail.places.map((p, i, all) => (i === 0 ? '' : i === all.length - 1 ? ', then ' : ', ') + p.name).join('')

export function PlaceSheet({ place, onRemove, onClose }: { place: SavedPlace | null; onRemove: (place: SavedPlace) => void; onClose: () => void }) {
  return (
    <Modal visible={place !== null} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      {place ? <Sheet place={place} onRemove={onRemove} onClose={onClose} /> : null}
    </Modal>
  )
}

function Sheet({ place, onRemove, onClose }: { place: SavedPlace; onRemove: (place: SavedPlace) => void; onClose: () => void }) {
  const router = useRouter()
  const [trails, setTrails] = useState<FeedTrail[]>([])

  useEffect(() => {
    let cancelled = false
    api?.getTrails({}).then(
      (list) => !cancelled && setTrails(list.filter((t) => t.places.some((p) => samePlace(p, place)))),
      () => undefined,
    )
    return () => {
      cancelled = true
    }
  }, [place])

  const line = [kindLabel(place.kind), place.address || place.neighborhood].filter(Boolean).join(' · ')
  return (
    <View style={styles.screen}>
      <View style={styles.bar}>
        <AppText style={styles.title} accessibilityRole="header">
          {place.name}
        </AppText>
        <Pressable accessibilityRole="button" onPress={onClose} hitSlop={10}>
          <AppText style={styles.done}>Done</AppText>
        </Pressable>
      </View>
      <ScrollView contentContainerStyle={styles.content}>
        {line ? <AppText style={styles.line}>{line}</AppText> : null}
        {place.latitude !== null ? (
          <View style={styles.mapBox} pointerEvents="none">
            <TrailMap stops={[{ id: place.id, placeName: place.name, latitude: place.latitude, longitude: place.longitude }]} numbered={false} interactive={false} style={styles.map} />
          </View>
        ) : null}
        <View style={styles.buttons}>
          <View style={styles.flex}>
            <Button label="Apple Maps" variant="secondary" onPress={() => void Linking.openURL(placeLink('apple', place))} />
          </View>
          <View style={styles.flex}>
            <Button label="Google Maps" variant="secondary" onPress={() => void Linking.openURL(placeLink('google', place))} />
          </View>
        </View>

        {trails.length > 0 ? (
          <View style={styles.section}>
            <AppText style={styles.label} accessibilityRole="header">
              Itineraries that go here
            </AppText>
            {trails.slice(0, 5).map((t) => (
              <Pressable
                key={t.id}
                accessibilityRole="link"
                onPress={() => {
                  onClose()
                  router.push(`/trail/${t.id}`)
                }}
                style={({ pressed }) => [styles.trail, pressed && styles.pressed]}
              >
                <View style={styles.flex}>
                  {t.creator ? <AppText style={styles.who}>{firstName(t.creator)}</AppText> : null}
                  <AppText style={styles.names} numberOfLines={2}>
                    {stopNames(t)}
                  </AppText>
                </View>
                <ChevronRight size={18} strokeWidth={2.2} color={colors.muted} />
              </Pressable>
            ))}
          </View>
        ) : null}

        <Button label="Remove from saved" variant="ghost" onPress={() => onRemove(place)} />
      </ScrollView>
    </View>
  )
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.white },
  flex: { flex: 1, minWidth: 0 },
  pressed: { opacity: 0.6 },
  bar: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 16, paddingHorizontal: 20, paddingTop: 22, paddingBottom: 6 },
  title: { flex: 1, fontFamily: display.semibold, fontSize: 23, lineHeight: 28, letterSpacing: display.tracking(23), color: colors.ink },
  done: { fontFamily: fonts.semibold, fontSize: 17, lineHeight: 26, color: colors.ink },
  content: { paddingHorizontal: 20, paddingBottom: 40, gap: 18 },
  line: { fontFamily: fonts.regular, fontSize: 15, lineHeight: 20, color: colors.muted },
  mapBox: { borderRadius: 16, overflow: 'hidden' },
  map: { height: 200 },
  buttons: { flexDirection: 'row', gap: 10 },
  section: { paddingTop: 8 },
  label: { fontFamily: fonts.semibold, fontSize: 15, lineHeight: 20, color: colors.ink2 },
  trail: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 14, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.lineStrong },
  who: { fontFamily: fonts.regular, fontSize: 14, lineHeight: 19, color: colors.muted },
  names: { fontFamily: fonts.semibold, fontSize: 16, lineHeight: 21, color: colors.ink },
})
