/**
 * The itinerary page's stops in order (canvas board "Itinerary with map"): the number it
 * has on the map, its name, its street and how you get there from the stop before
 * (Apple's time, or "Take the T here"), the note, then everyone's photos of it, the
 * creator's first, with Add photo when you may add one. A stop that's also on an
 * itinerary you saved (`hit`) is orange. Used by TrailPage.
 */
import { StyleSheet, View } from 'react-native'
import type { TrailDetail, TrailPhoto, TrailStop } from '@breadcrumb/contracts'
import { AppText } from '@/components/AppText'
import { PhotoStrip, type PhotoSource } from '@/components/PhotoStrip'
import { legLabel, type TravelRoute } from '@/lib/travelRoutes'
import { colors, display, system } from '@/theme/tokens'
import type { ViewedPhoto } from './PhotoViewer'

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
  isMine,
  onAdd,
  onView,
  onDelete,
  onReport,
}: {
  trail: TrailDetail
  routes: Record<string, TravelRoute>
  photos: TrailPhoto[]
  hit: { stop: string; list: string } | null
  canAdd: boolean
  /** The stop a photo is uploading for, if any. */
  uploading: string | null
  isMine: (photo: TrailPhoto) => boolean
  onAdd: (stop: TrailStop, source: PhotoSource) => void
  onView: (viewed: ViewedPhoto) => void
  onDelete: (photo: TrailPhoto) => void
  onReport: (photo: TrailPhoto) => void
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
        return (
          <View key={stop.id} style={styles.stop}>
            <View style={styles.nameRow}>
              <View style={styles.dot}>
                <AppText style={styles.number}>{i + 1}</AppText>
              </View>
              <AppText style={[styles.name, isHit && styles.hit]}>{stop.placeName}</AppText>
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
            {ordered.length > 0 || canAdd ? (
              <PhotoStrip
                photos={ordered}
                isMine={isMine}
                onView={(photo) => onView({ photo, where: stop.placeName })}
                onAdd={canAdd ? (source) => onAdd(stop, source) : undefined}
                uploading={uploading === stop.id}
                onDelete={onDelete}
                onReport={onReport}
              />
            ) : null}
          </View>
        )
      })}
    </View>
  )
}

const styles = StyleSheet.create({
  list: { paddingHorizontal: 20 },
  stop: { paddingVertical: 18, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.lineStrong },
  nameRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 9 },
  dot: { width: 22, height: 22, borderRadius: 11, marginTop: 2, backgroundColor: colors.crumbStrong, alignItems: 'center', justifyContent: 'center' },
  number: { ...system.semibold, fontSize: 12, lineHeight: 15, color: colors.white },
  name: { flex: 1, fontFamily: display.semibold, fontSize: 22, lineHeight: 26, letterSpacing: display.tracking(22), color: colors.ink },
  hit: { color: colors.crumbStrong },
  line: { ...system.regular, fontSize: 14, lineHeight: 19, color: colors.muted, marginTop: 4 },
  note: { ...system.regular, fontSize: 16, lineHeight: 22, color: colors.ink, marginTop: 8 },
  onList: { ...system.regular, fontSize: 14, lineHeight: 19, color: colors.ink2, marginTop: 6 },
  strong: { ...system.semibold, color: colors.ink },
})
