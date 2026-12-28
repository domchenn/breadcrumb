/**
 * The bottom of an itinerary's page, "Who did this": the person who posted it (with
 * Follow), "6 of 7 would do it again" with a bar for each answer, "I did this" or "Rate
 * it", each person's answer and note, then everyone's photos (tap to open; add yours once
 * you've saved or finished it; long-press to delete or report). Older ratings show their
 * stars. Three reviews show first; long-press one to report it.
 */
import { useState } from 'react'
import { Pressable, StyleSheet, View } from 'react-native'
import { useRouter } from 'expo-router'
import { Star } from 'lucide-react-native'
import type { TrailDetail, TrailPhoto, TrailReview } from '@breadcrumb/contracts'
import { AppText } from '@/components/AppText'
import { Button } from '@/components/Button'
import { CrumbMark } from '@/components/Logo'
import { Avatar } from '@/components/PersonRow'
import { FollowButton } from '@/features/people/FollowButton'
import type { useFollowing } from '@/features/people/useFollowing'
import { PhotoStrip, type PhotoSource } from '@/components/PhotoStrip'
import { dayLabel, timeAgo } from '@/lib/trailFormat'
import { VERDICTS, verdictOf, wouldAgainCrumbs } from '@/lib/verdict'
import { colors, fonts, text } from '@/theme/tokens'
import { displayName } from './PhotoViewer'

const FIRST_REVIEWS = 3

function Stars({ value }: { value: number }) {
  const full = Math.round(value)
  return (
    <View style={styles.stars} accessibilityLabel={`${full} of 5 stars`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Star key={n} size={12} strokeWidth={2} color={n <= full ? colors.crumb : colors.line} fill={n <= full ? colors.crumb : colors.line} />
      ))}
    </View>
  )
}

export function TrailRatings({
  trail,
  userId,
  follows,
  did,
  photos,
  photoError,
  isMine,
  onViewPhoto,
  onAddPhoto,
  uploading,
  onDeletePhoto,
  onReportPhoto,
  onReportReview,
}: {
  trail: TrailDetail
  userId: string | null
  follows: ReturnType<typeof useFollowing>
  /** "I did this" / "Rate it" / "Edit your rating"; null on your own trail. */
  did: { label: string; busy: boolean; onPress: () => void } | null
  photos: TrailPhoto[]
  photoError: string | null
  isMine: (photo: TrailPhoto) => boolean
  onViewPhoto: (photo: TrailPhoto) => void
  /** Set when you may add a photo to the itinerary. */
  onAddPhoto?: (source: PhotoSource) => void
  uploading: boolean
  onDeletePhoto: (photo: TrailPhoto) => void
  onReportPhoto: (photo: TrailPhoto) => void
  onReportReview: (review: TrailReview) => void
}) {
  const router = useRouter()
  const creator = trail.creator
  const own = creator !== null && creator.id === userId
  const [all, setAll] = useState(false)
  const { count, verdictCount, wouldAgain, average } = trail.rating
  const reviews = all ? trail.reviews : trail.reviews.slice(0, FIRST_REVIEWS)
  const answered = trail.reviews.filter((r) => r.verdict)
  const bars = VERDICTS.map((v) => ({
    ...v,
    share: answered.length ? answered.filter((r) => r.verdict === v.value).length / answered.length : 0,
  }))

  return (
    <View style={styles.section}>
      <View style={styles.head}>
        <AppText style={styles.title}>Who did this</AppText>
        {count > 0 ? (
          <AppText style={styles.count}>
            {count} {count === 1 ? 'person' : 'people'} did this
          </AppText>
        ) : null}
      </View>

      {creator ? (
        <View style={styles.creator}>
          <Pressable accessibilityRole="link" onPress={() => router.push(`/person/${creator.id}`)} style={styles.creatorLink}>
            <Avatar person={creator} size={40} />
            <View style={styles.creatorText}>
              <AppText style={styles.reviewName} numberOfLines={1}>
                {own ? 'You' : displayName(creator)}
              </AppText>
              <AppText style={styles.creatorSub}>Posted this · {dayLabel(trail.createdAt)}</AppText>
            </View>
          </Pressable>
          {!own ? <FollowButton personId={creator.id} follows={follows} small /> : null}
        </View>
      ) : null}

      {verdictCount > 0 ? (
        <View style={styles.summary}>
          <View style={styles.big}>
            <CrumbMark size={40} filled={wouldAgainCrumbs(trail.rating)} />
            <AppText style={styles.bigValue}>
              {wouldAgain} of {verdictCount}
            </AppText>
            <AppText style={styles.bigLabel}>would do it again</AppText>
          </View>
          <View style={styles.bars}>
            {bars.map((bar) => (
              <View key={bar.value} style={styles.barRow}>
                <AppText style={styles.barLabel}>{bar.label}</AppText>
                <View style={styles.barTrack}>
                  <View style={[styles.barFill, { width: `${Math.round(bar.share * 100)}%` }]} />
                </View>
              </View>
            ))}
          </View>
        </View>
      ) : average !== null ? (
        <View style={styles.legacy}>
          <Stars value={average} />
          <AppText style={styles.legacyText}>{average.toFixed(1)} from earlier ratings</AppText>
        </View>
      ) : (
        <AppText style={styles.none}>Nobody’s rated this one yet. Done it? Say whether you’d do it again.</AppText>
      )}

      {did ? <Button variant="secondary" style={styles.did} label={did.label} busy={did.busy} onPress={did.onPress} /> : null}

      {reviews.length > 0 ? (
        <View style={styles.reviews}>
          {reviews.map((review) => (
            <ReviewItem key={review.id} review={review} mine={review.reviewer?.id === userId} onReport={() => onReportReview(review)} />
          ))}
        </View>
      ) : null}
      {!all && trail.reviews.length > FIRST_REVIEWS ? (
        <Button variant="secondary" style={styles.seeAll} label={`See all ${trail.reviews.length}`} onPress={() => setAll(true)} />
      ) : null}

      {photos.length > 0 || onAddPhoto ? (
        <View style={styles.photos}>
          <AppText style={styles.subTitle}>Photos</AppText>
          {photoError ? <AppText style={styles.error}>{photoError}</AppText> : null}
          <PhotoStrip photos={photos} isMine={isMine} onView={onViewPhoto} onAdd={onAddPhoto} uploading={uploading} onDelete={onDeletePhoto} onReport={onReportPhoto} />
        </View>
      ) : null}
    </View>
  )
}

function ReviewItem({ review, mine, onReport }: { review: TrailReview; mine: boolean; onReport: () => void }) {
  const router = useRouter()
  const person = review.reviewer
  const verdict = review.verdict ? verdictOf(review.verdict) : null
  return (
    <Pressable style={styles.review} onLongPress={mine ? undefined : onReport} accessibilityHint={mine ? undefined : 'Long-press to report or block'}>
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
            {verdict ? (
              <>
                <CrumbMark size={14} filled={verdict.crumbs} />
                <AppText style={styles.reviewVerdict}>{mine ? verdict.label : verdict.theirs}</AppText>
              </>
            ) : review.overall !== null ? (
              <Stars value={review.overall} />
            ) : null}
            <AppText style={styles.reviewDate}>{timeAgo(review.createdAt)}</AppText>
          </View>
        </View>
      </Pressable>
      {review.text ? <AppText style={styles.reviewText}>{review.text}</AppText> : null}
    </Pressable>
  )
}

const styles = StyleSheet.create({
  section: { marginTop: 36, paddingTop: 32, paddingHorizontal: 20, borderTopWidth: 8, borderTopColor: colors.paper, gap: 14 },
  head: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' },
  title: { fontFamily: fonts.extrabold, fontSize: 20, color: colors.ink, letterSpacing: -0.4 },
  count: { fontFamily: fonts.semibold, fontSize: 14, color: colors.ink2 },
  creator: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  creatorLink: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10 },
  creatorText: { flex: 1, minWidth: 0, gap: 1 },
  creatorSub: { fontFamily: fonts.regular, fontSize: text.sm, color: colors.muted },
  summary: { flexDirection: 'row', alignItems: 'center', gap: 20 },
  big: { alignItems: 'center', width: 110 },
  bigValue: { fontFamily: fonts.extrabold, fontSize: 28, lineHeight: 32, color: colors.ink, letterSpacing: -1, marginTop: 6 },
  bigLabel: { fontFamily: fonts.regular, fontSize: text.xs, color: colors.muted, textAlign: 'center' },
  bars: { flex: 1, gap: 8 },
  barRow: { gap: 4 },
  barLabel: { fontFamily: fonts.medium, fontSize: text.xs, color: colors.ink2 },
  barTrack: { height: 6, borderRadius: 3, backgroundColor: colors.sand, overflow: 'hidden' },
  barFill: { height: 6, borderRadius: 3, backgroundColor: colors.crumb },
  legacy: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  legacyText: { fontFamily: fonts.regular, fontSize: text.base, color: colors.ink2 },
  stars: { flexDirection: 'row', gap: 1 },
  none: { fontFamily: fonts.regular, fontSize: text.base, color: colors.muted },
  did: { minHeight: 48, borderRadius: 999 },
  photos: { paddingTop: 4 },
  subTitle: { fontFamily: fonts.bold, fontSize: text.base, color: colors.ink },
  error: { color: colors.crumbDeep, fontSize: text.sm, marginTop: 6 },
  reviews: { marginTop: 6 },
  review: { gap: 8, paddingVertical: 16, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.lineStrong },
  reviewWho: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  reviewNames: { gap: 2 },
  reviewName: { fontFamily: fonts.bold, fontSize: text.base, color: colors.ink },
  reviewMeta: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  reviewVerdict: { fontFamily: fonts.medium, fontSize: text.xs, color: colors.ink2 },
  reviewDate: { fontFamily: fonts.regular, fontSize: text.xs, color: colors.muted },
  reviewText: { fontFamily: fonts.regular, fontSize: text.base, lineHeight: 22, color: colors.ink },
  seeAll: { minHeight: 46, borderRadius: 999 },
})
