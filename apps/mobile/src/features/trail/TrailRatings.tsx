/**
 * The trail page's Ratings section (Trail page prototype board): the average with stars
 * and a bar per star count (from the reviews' overall scores), "Photos from people who
 * went" (add yours once you've saved, started or finished it; long-press to delete or
 * report), then reviews with avatar, stars, when and the note. Three reviews show at
 * first; "See all N reviews" shows the rest. Long-press someone's review to report it.
 */
import { useState } from 'react'
import { Pressable, StyleSheet, View } from 'react-native'
import { useRouter } from 'expo-router'
import { Star } from 'lucide-react-native'
import type { TrailDetail, TrailPhoto, TrailReview } from '@breadcrumb/contracts'
import { AppText } from '@/components/AppText'
import { Button } from '@/components/Button'
import { Avatar } from '@/components/PersonRow'
import { PhotoStrip, type PhotoSource } from '@/components/PhotoStrip'
import { timeAgo } from '@/lib/trailFormat'
import { colors, fonts, text } from '@/theme/tokens'
import { displayName } from './PhotoViewer'

const FIRST_REVIEWS = 3

export function Stars({ value, size = 12 }: { value: number; size?: number }) {
  const full = Math.round(value)
  return (
    <View style={styles.stars} accessibilityLabel={`${full} of 5 stars`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Star key={n} size={size} strokeWidth={2} color={n <= full ? colors.crumb : colors.line} fill={n <= full ? colors.crumb : colors.line} />
      ))}
    </View>
  )
}

export function TrailRatings({
  trail,
  userId,
  photos,
  photoError,
  isMine,
  onAddPhoto,
  uploading,
  onDeletePhoto,
  onReportPhoto,
  onReportReview,
}: {
  trail: TrailDetail
  userId: string | null
  photos: TrailPhoto[]
  photoError: string | null
  isMine: (photo: TrailPhoto) => boolean
  /** Set when you may add a photo to the trail. */
  onAddPhoto?: (source: PhotoSource) => void
  uploading: boolean
  onDeletePhoto: (photo: TrailPhoto) => void
  onReportPhoto: (photo: TrailPhoto) => void
  onReportReview: (review: TrailReview) => void
}) {
  const [all, setAll] = useState(false)
  const { average, count } = trail.rating
  const reviews = all ? trail.reviews : trail.reviews.slice(0, FIRST_REVIEWS)
  const bars = [5, 4, 3, 2, 1].map((n) => ({
    n,
    share: trail.reviews.length ? trail.reviews.filter((r) => Math.round(r.overall) === n).length / trail.reviews.length : 0,
  }))
  const ratingsLabel = `${count} ${count === 1 ? 'rating' : 'ratings'}`

  return (
    <View style={styles.section}>
      <View style={styles.head}>
        <AppText style={styles.title}>Ratings</AppText>
        {count > 0 ? <AppText style={styles.count}>{ratingsLabel}</AppText> : null}
      </View>

      {average !== null ? (
        <View style={styles.summary}>
          <View style={styles.big}>
            <AppText style={styles.average}>{average.toFixed(1)}</AppText>
            <Stars value={average} size={13} />
          </View>
          <View style={styles.bars}>
            {bars.map((bar) => (
              <View key={bar.n} style={styles.barRow}>
                <AppText style={styles.barLabel}>{bar.n}</AppText>
                <View style={styles.barTrack}>
                  <View style={[styles.barFill, { width: `${Math.round(bar.share * 100)}%` }]} />
                </View>
              </View>
            ))}
          </View>
        </View>
      ) : (
        <AppText style={styles.none}>No ratings yet. Finish the trail to leave the first one.</AppText>
      )}

      {photos.length > 0 || onAddPhoto ? (
        <View style={styles.photos}>
          <AppText style={styles.subTitle}>Photos from people who went</AppText>
          {photoError ? <AppText style={styles.error}>{photoError}</AppText> : null}
          <PhotoStrip
            photos={photos}
            isMine={isMine}
            onAdd={onAddPhoto}
            uploading={uploading}
            onDelete={onDeletePhoto}
            onReport={onReportPhoto}
          />
        </View>
      ) : null}

      {reviews.length > 0 ? (
        <View style={styles.reviews}>
          {reviews.map((review) => (
            <ReviewItem key={review.id} review={review} mine={review.reviewer?.id === userId} onReport={() => onReportReview(review)} />
          ))}
        </View>
      ) : null}
      {!all && trail.reviews.length > FIRST_REVIEWS ? (
        <Button variant="secondary" style={styles.seeAll} label={`See all ${trail.reviews.length} reviews`} onPress={() => setAll(true)} />
      ) : null}
    </View>
  )
}

function ReviewItem({ review, mine, onReport }: { review: TrailReview; mine: boolean; onReport: () => void }) {
  const router = useRouter()
  const person = review.reviewer
  return (
    <Pressable
      style={styles.review}
      onLongPress={mine ? undefined : onReport}
      accessibilityHint={mine ? undefined : 'Long-press to report or block'}
    >
      <View style={styles.reviewHead}>
        <Pressable
          disabled={mine || !person}
          onPress={() => person && router.push(`/person/${person.id}`)}
          style={styles.reviewWho}
          accessibilityRole={mine || !person ? undefined : 'link'}
        >
          {person ? <Avatar person={person} size={32} /> : null}
          <View style={styles.reviewNames}>
            <AppText style={styles.reviewName}>{mine ? 'You' : displayName(person)}</AppText>
            <View style={styles.reviewMeta}>
              <Stars value={review.overall} />
              <AppText style={styles.reviewDate}>{timeAgo(review.createdAt)}</AppText>
            </View>
          </View>
        </Pressable>
      </View>
      {review.text ? <AppText style={styles.reviewText}>{review.text}</AppText> : null}
    </Pressable>
  )
}

const styles = StyleSheet.create({
  section: { marginTop: 36, paddingTop: 32, paddingHorizontal: 20, borderTopWidth: 8, borderTopColor: colors.paper, gap: 14 },
  head: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' },
  title: { fontFamily: fonts.extrabold, fontSize: 20, color: colors.ink, letterSpacing: -0.4 },
  count: { fontFamily: fonts.semibold, fontSize: 14, color: colors.ink2 },
  summary: { flexDirection: 'row', alignItems: 'center', gap: 20 },
  big: { alignItems: 'center', gap: 4 },
  average: { fontFamily: fonts.extrabold, fontSize: 44, lineHeight: 46, color: colors.ink, letterSpacing: -1.6 },
  stars: { flexDirection: 'row', gap: 1 },
  bars: { flex: 1, gap: 5 },
  barRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  barLabel: { width: 8, fontFamily: fonts.regular, fontSize: text.xs, color: colors.muted, textAlign: 'right' },
  barTrack: { flex: 1, height: 6, borderRadius: 3, backgroundColor: colors.sand, overflow: 'hidden' },
  barFill: { height: 6, borderRadius: 3, backgroundColor: colors.ink },
  none: { fontFamily: fonts.regular, fontSize: text.base, color: colors.muted },
  photos: { paddingTop: 4 },
  subTitle: { fontFamily: fonts.bold, fontSize: text.base, color: colors.ink },
  error: { color: colors.crumbDeep, fontSize: text.sm, marginTop: 6 },
  reviews: { marginTop: 6 },
  review: { gap: 8, paddingVertical: 16, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.lineStrong },
  reviewHead: { flexDirection: 'row', alignItems: 'center' },
  reviewWho: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  reviewNames: { gap: 2 },
  reviewName: { fontFamily: fonts.bold, fontSize: text.base, color: colors.ink },
  reviewMeta: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  reviewDate: { fontFamily: fonts.regular, fontSize: text.xs, color: colors.muted },
  reviewText: { fontFamily: fonts.regular, fontSize: text.base, lineHeight: 22, color: colors.ink },
  seeAll: { minHeight: 46, borderRadius: 999 },
})
