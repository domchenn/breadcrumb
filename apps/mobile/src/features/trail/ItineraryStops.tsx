/**
 * The itinerary page's stops in order (canvas board "Itinerary with map"): the number it
 * has on the map, its name, its street and how you get there from the stop before
 * (Apple's time, or "Take the T here"), and the note, with a small square photo
 * at the right (StopPhoto; the creator's first, tap to see everyone's). A stop that's also on an
 * itinerary you saved (`hit`) is orange. The bookmark by a stop's name saves just that
 * place (Saved → Places). Used by TrailPage.
 */
import { Pressable, StyleSheet, View } from 'react-native'
import { Bookmark } from 'lucide-react-native'
import type { TrailDetail, TrailPhoto, TrailStop } from '@breadcrumb/contracts'
import { AppText } from '@/components/AppText'
import type { PhotoSource } from '@/components/choosePhotoSource'
import { legLabel, type TravelRoute } from '@/lib/travelRoutes'
import { colors, display, fonts } from '@/theme/tokens'
import type { ViewedPhotos } from './PhotoViewer'
import { StopPhoto } from './StopPhoto'

/** "70 Charles St, Boston, MA 02114" → "Charles St": the street, as the board's "Charles Street". */
function streetOf(address: string | null): string | null {
  const first = address?.split(',')[0]?.trim()
  return first ? first.replace(/^\d+(-\d+)?[a-z]?\s+/i, '') : null
}

/** What the creator wrote about a stop: their note, then any things to do or see. */
function notesOf(stop: TrailStop): string[] {
  const note = stop.notes?.trim() || stop.plannedActivity?.trim() || stop.description?.trim()
  return [...new Set([note, ...stop.crumbs.map((c) => c.label.trim())].filter((n): n is string => Boolean(n)))]
}

export function ItineraryStops({
  trail,
  routes,
  photos,
  hit,
  canAdd,
  uploading,
  isSaved,
  onToggleSave,
  onAdd,
  onView,
}: {
  trail: TrailDetail
  routes: Record<string, TravelRoute>
  photos: TrailPhoto[]
  hit: { stop: string; list: string } | null
  canAdd: boolean
  /** The stop a photo is uploading for, if any. */
  uploading: string | null
  isSaved: (stop: TrailStop) => boolean
  onToggleSave: (stop: TrailStop) => void
  onAdd: (stop: TrailStop, source: PhotoSource) => void
  onView: (viewed: ViewedPhotos) => void
}) {
  const creatorId = trail.creator?.id
  return (
    <View style={styles.list} accessibilityRole="list">
      {trail.stops.map((stop, i) => {
        const here = photos.filter((p) => p.stopId === stop.id)
        const ordered = [...here.filter((p) => p.uploader?.id === creatorId), ...here.filter((p) => p.uploader?.id !== creatorId)]
        const leg = i > 0 ? legLabel(stop.travelModeToStop, routes[stop.id]) : null
        const line = [streetOf(stop.address), leg].filter(Boolean).join(' · ')
        const notes = notesOf(stop)
        const isHit = hit?.stop === stop.placeName
        const saved = isSaved(stop)
        return (
          <View key={stop.id} style={styles.stop}>
            <View style={styles.body}>
              <View style={styles.nameRow}>
                <View style={styles.dot}>
                  <AppText style={styles.number}>{i + 1}</AppText>
                </View>
                <AppText style={[styles.name, isHit && styles.hit]}>{stop.placeName}</AppText>
                <Pressable
                  accessibilityRole="button"
                  accessibilityState={{ selected: saved }}
                  accessibilityLabel={saved ? `Remove ${stop.placeName} from saved places` : `Save ${stop.placeName} to your places`}
                  onPress={() => onToggleSave(stop)}
                  hitSlop={{ top: 10, bottom: 12, left: 12, right: 10 }}
                  style={styles.save}
                >
                  <Bookmark size={20} strokeWidth={1.9} color={saved ? colors.ink : colors.muted} fill={saved ? colors.ink : 'transparent'} />
                </Pressable>
              </View>
              {line ? <AppText style={styles.line}>{line}</AppText> : null}
              {notes.map((note) => (
                <AppText key={note} style={styles.note}>
                  {note}
                </AppText>
              ))}
              {isHit ? (
                <AppText style={styles.onList}>
                  On your saved itinerary <AppText style={styles.strong}>{hit.list}</AppText>
                </AppText>
              ) : null}
            </View>
            <StopPhoto
              photos={ordered}
              place={stop.placeName}
              onOpen={() => onView({ photos: ordered, index: 0 })}
              onAdd={canAdd ? (source) => onAdd(stop, source) : undefined}
              uploading={uploading === stop.id}
            />
          </View>
        )
      })}
    </View>
  )
}

const styles = StyleSheet.create({
  list: { paddingHorizontal: 20 },
  stop: { flexDirection: 'row', gap: 14, paddingVertical: 18, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.lineStrong },
  body: { flex: 1, minWidth: 0 },
  nameRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 9 },
  dot: { width: 22, height: 22, borderRadius: 11, marginTop: 2, backgroundColor: colors.crumbStrong, alignItems: 'center', justifyContent: 'center' },
  number: { fontFamily: fonts.semibold, fontSize: 12, lineHeight: 15, color: colors.white },
  name: { flex: 1, fontFamily: display.semibold, fontSize: 20, lineHeight: 26, letterSpacing: display.tracking(20), color: colors.ink },
  save: { marginTop: 3 },
  hit: { color: colors.crumbStrong },
  line: { fontFamily: fonts.regular, fontSize: 14, lineHeight: 19, color: colors.muted, marginTop: 4 },
  note: { fontFamily: fonts.regular, fontSize: 16, lineHeight: 22, color: colors.ink, marginTop: 8 },
  onList: { fontFamily: fonts.regular, fontSize: 14, lineHeight: 19, color: colors.ink2, marginTop: 6 },
  strong: { fontFamily: fonts.semibold, color: colors.ink },
})
