/**
 * The bottom of the itinerary page (canvas board "Itinerary with map"): "12 people did
 * this", then each person with their answer, crumbs, note and the photos they took, then
 * "I did this" (or Rate it). Older ratings show ★ and their score. Five people show
 * first. Long-press someone else's to report or block. Used by TrailPage.
 */
import { useState } from 'react'
import { Image, Pressable, StyleSheet, View } from 'react-native'
import { useRouter } from 'expo-router'
import type { TrailDetail, TrailPhoto, TrailReview } from '@breadcrumb/contracts'
import { AppText } from '@/components/AppText'
import { CrumbMark } from '@/components/Logo'
import { Avatar } from '@/components/PersonRow'
import { firstName } from '@/features/explore/HomePost'
import { verdictOf } from '@/lib/verdict'
import { colors, display, fonts } from '@/theme/tokens'
import type { ViewedPhotos } from './PhotoViewer'

const FIRST = 5

export function ItineraryPeople({
  trail,
  userId,
  photos,
  did,
  onView,
  onReport,
}: {
  trail: TrailDetail
  userId: string | null
  photos: TrailPhoto[]
  /** "I did this" / "Rate it" / "Edit your rating"; null on your own itinerary. */
  did: { label: string; busy: boolean; onPress: () => void } | null
  onView: (viewed: ViewedPhotos) => void
  onReport: (review: TrailReview) => void
}) {
  const [all, setAll] = useState(false)
  const count = trail.rating.count
  const shown = all ? trail.reviews : trail.reviews.slice(0, FIRST)
  return (
    <View style={styles.section}>
      <AppText style={styles.title} accessibilityRole="header">
        {count > 0 ? `${count} ${count === 1 ? 'person' : 'people'} did this` : 'Nobody’s done this one yet'}
      </AppText>
      {shown.map((review) => (
        <Person
          key={review.id}
          review={review}
          mine={userId !== null && review.reviewer?.id === userId}
          photos={photos.filter((p) => review.reviewer !== null && p.uploader?.id === review.reviewer.id)}
          onView={onView}
          onReport={() => onReport(review)}
        />
      ))}
      {!all && trail.reviews.length > FIRST ? (
        <Pressable accessibilityRole="button" onPress={() => setAll(true)} hitSlop={8} style={styles.more}>
          <AppText style={styles.moreText}>See all {trail.reviews.length}</AppText>
        </Pressable>
      ) : null}
      {did ? (
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ busy: did.busy }}
          disabled={did.busy}
          onPress={did.onPress}
          style={({ pressed }) => [styles.did, pressed && styles.pressed]}
        >
          <AppText style={styles.didText}>{did.label}</AppText>
        </Pressable>
      ) : null}
    </View>
  )
}

function Person({
  review,
  mine,
  photos,
  onView,
  onReport,
}: {
  review: TrailReview
  mine: boolean
  photos: TrailPhoto[]
  onView: (viewed: ViewedPhotos) => void
  onReport: () => void
}) {
  const router = useRouter()
  const person = review.reviewer
  const verdict = review.verdict ? verdictOf(review.verdict) : null
  const answer = verdict?.label ?? (review.overall !== null ? `★ ${review.overall.toFixed(1)}` : null)
  return (
    <Pressable onLongPress={mine ? undefined : onReport} accessibilityHint={mine ? undefined : 'Long-press to report or block'} style={styles.person}>
      <Pressable
        accessibilityRole="link"
        accessibilityLabel={person ? `${firstName(person)}’s profile` : undefined}
        disabled={mine || !person}
        onPress={() => person && router.push(`/person/${person.id}`)}
      >
        {person ? <Avatar person={person} size={40} /> : <View style={styles.noAvatar} />}
      </Pressable>
      <View style={styles.body}>
        <View style={styles.top}>
          <AppText style={styles.name}>
            {mine ? 'You' : person ? firstName(person) : 'Someone'}
            {answer ? <AppText style={styles.answer}>{`  ${answer}`}</AppText> : null}
          </AppText>
          {verdict ? <CrumbMark size={22} filled={verdict.crumbs} /> : null}
        </View>
        {review.text?.trim() ? <AppText style={styles.text}>{review.text.trim()}</AppText> : null}
        {photos.length > 0 ? (
          <View style={styles.photos}>
            {photos.slice(0, 4).map((photo, index) => (
              <Pressable key={photo.id} accessibilityRole="imagebutton" accessibilityLabel="Open their photo" onPress={() => onView({ photos, index })}>
                <Image source={{ uri: photo.url }} style={styles.photo} accessibilityIgnoresInvertColors />
              </Pressable>
            ))}
          </View>
        ) : null}
      </View>
    </Pressable>
  )
}

const styles = StyleSheet.create({
  section: { marginTop: 8, paddingTop: 26, paddingHorizontal: 20, borderTopWidth: 1, borderTopColor: colors.ink },
  title: { fontFamily: display.semibold, fontSize: 23, lineHeight: 28, letterSpacing: display.tracking(23), color: colors.ink, marginBottom: 4 },
  person: { flexDirection: 'row', gap: 12, paddingVertical: 15, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.lineStrong },
  noAvatar: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.line },
  body: { flex: 1, minWidth: 0 },
  top: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  name: { flex: 1, fontFamily: fonts.semibold, fontSize: 15, lineHeight: 20, color: colors.ink },
  answer: { fontFamily: fonts.regular, color: colors.ink2 },
  text: { fontFamily: fonts.regular, fontSize: 16, lineHeight: 22, color: colors.ink, marginTop: 4 },
  photos: { flexDirection: 'row', gap: 6, marginTop: 10 },
  photo: { width: 64, height: 64, borderRadius: 10, backgroundColor: colors.sand },
  more: { paddingVertical: 14 },
  moreText: { fontFamily: fonts.semibold, fontSize: 15, color: colors.ink },
  did: { marginTop: 18, marginBottom: 8, height: 50, borderRadius: 25, borderWidth: 1.5, borderColor: colors.ink, alignItems: 'center', justifyContent: 'center' },
  didText: { fontFamily: fonts.semibold, fontSize: 17, color: colors.ink },
  pressed: { opacity: 0.7 },
})
