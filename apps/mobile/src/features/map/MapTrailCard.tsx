/**
 * A trail card in the swipeable row along the bottom of Explore's map (prototype Explore
 * board): its first photo (or the real map of its stops), the title, "★ 4.8 (24) · Back
 * Bay" ("New trail" before anyone rates it) and "by Priya Shah · 3 stops". Used by
 * features/map/ExploreMap.
 */
import { Image, StyleSheet, View } from 'react-native'
import { Star } from 'lucide-react-native'
import type { FeedTrail } from '@breadcrumb/contracts'
import { AppText } from '@/components/AppText'
import { PressableScale } from '@/components/PressableScale'
import { TrailThumb } from '@/components/TrailThumb'
import { useCardPhotos } from '@/features/explore/FeedCard'
import { stopCount } from '@/lib/trailFormat'
import { colors, fonts, text } from '@/theme/tokens'

export const CARD_WIDTH = 318
const IMAGE = 76

export function MapTrailCard({ trail, onPress }: { trail: FeedTrail; onPress: () => void }) {
  const photo = useCardPhotos(trail.id)?.[0]?.url ?? trail.coverImageUrl
  const creator = trail.creator?.display_name?.trim() || (trail.creator?.username ? `@${trail.creator.username}` : null)
  const byline = [creator ? `by ${creator}` : null, stopCount(trail.stopCount)].filter(Boolean).join(' · ')

  return (
    <PressableScale accessibilityRole="button" accessibilityLabel={trail.title} onPress={onPress} style={styles.card}>
      {photo ? (
        <Image source={{ uri: photo }} accessibilityIgnoresInvertColors style={styles.image} />
      ) : (
        <TrailThumb id={trail.id} category={trail.category} places={trail.places} size={IMAGE} />
      )}
      <View style={styles.body}>
        <AppText style={styles.title} numberOfLines={1}>
          {trail.title}
        </AppText>
        <View style={styles.line}>
          {trail.rating.average !== null ? (
            <>
              <Star size={13} color={colors.ink} fill={colors.ink} />
              <AppText style={styles.rating}>{trail.rating.average.toFixed(1)}</AppText>
              <AppText style={styles.muted}> ({trail.rating.count})</AppText>
            </>
          ) : (
            <AppText style={styles.meta}>New trail</AppText>
          )}
          {trail.neighborhood ? (
            <AppText style={styles.meta} numberOfLines={1}>
              {' · '}
              {trail.neighborhood}
            </AppText>
          ) : null}
        </View>
        <AppText style={styles.meta} numberOfLines={1}>
          {byline}
        </AppText>
      </View>
    </PressableScale>
  )
}

const styles = StyleSheet.create({
  card: {
    width: CARD_WIDTH,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    padding: 12,
    borderRadius: 20,
    backgroundColor: colors.white,
    shadowColor: colors.ink,
    shadowOpacity: 0.18,
    shadowRadius: 15,
    shadowOffset: { width: 0, height: 10 },
    elevation: 6,
  },
  image: { width: IMAGE, height: IMAGE, borderRadius: 12, backgroundColor: colors.sand },
  body: { flex: 1, minWidth: 0, gap: 4 },
  title: { fontFamily: fonts.bold, fontSize: text.lg, color: colors.ink, letterSpacing: -0.2 },
  line: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  rating: { fontFamily: fonts.bold, fontSize: text.sm, color: colors.ink },
  muted: { fontFamily: fonts.regular, fontSize: text.sm, color: colors.muted },
  meta: { flexShrink: 1, fontFamily: fonts.regular, fontSize: text.sm, color: colors.ink2 },
})
