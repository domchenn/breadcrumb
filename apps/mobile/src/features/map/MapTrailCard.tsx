/**
 * A trail on the Map tab's sheet (redesign): its first photo (or the real map of its
 * stops), category · neighborhood, title, "~$8 · 2 hr · ★ 4.8" and a bookmark. `card`
 * is the 300 pt card in the swipeable row (a dark border when it's the selected pin);
 * `row` is a line in the pulled-up list. Shared by app/(tabs)/map.
 */
import { Image, Pressable, StyleSheet, View } from 'react-native'
import { Bookmark, Star } from 'lucide-react-native'
import type { FeedTrail } from '@breadcrumb/contracts'
import { AppText } from '@/components/AppText'
import { TrailThumb } from '@/components/TrailThumb'
import { useCardPhotos } from '@/features/explore/FeedCard'
import { categoryLabel, formatCost, formatMinutes } from '@/lib/trailFormat'
import { colors, fonts, radius, text } from '@/theme/tokens'

export const CARD_WIDTH = 300

export function MapTrailCard({
  trail,
  variant,
  selected = false,
  saved,
  onPress,
  onToggleSave,
}: {
  trail: FeedTrail
  variant: 'card' | 'row'
  selected?: boolean
  saved: boolean
  onPress: () => void
  onToggleSave: () => void
}) {
  const photo = useCardPhotos(trail.id)?.[0]?.url ?? trail.coverImageUrl
  const size = variant === 'card' ? 84 : 72
  const category = categoryLabel(trail.category, trail.customCategory)
  const facts = [
    trail.estimatedCost !== null ? formatCost(trail.estimatedCost) : null,
    trail.estimatedMinutes !== null ? formatMinutes(trail.estimatedMinutes) : null,
  ].filter(Boolean)
  const rating = trail.rating.average !== null ? trail.rating.average.toFixed(1) : null

  return (
    <View style={variant === 'card' ? [styles.card, selected && styles.cardOn] : styles.row}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={trail.title}
        onPress={onPress}
        style={({ pressed }) => [styles.main, variant === 'card' ? styles.mainCard : styles.mainRow, pressed && styles.pressed]}
      >
        {photo ? (
          <Image source={{ uri: photo }} accessibilityIgnoresInvertColors style={{ width: size, height: size, borderRadius: radius.small }} />
        ) : (
          <TrailThumb id={trail.id} category={trail.category} places={trail.places} size={size} />
        )}
        <View style={styles.body}>
          {category || trail.neighborhood ? (
            <AppText style={styles.meta} numberOfLines={1}>
              {category ? <AppText style={styles.metaStrong}>{category}</AppText> : null}
              {category && trail.neighborhood ? ' · ' : ''}
              {trail.neighborhood ?? ''}
            </AppText>
          ) : null}
          <AppText style={styles.title} numberOfLines={variant === 'card' ? 1 : 2}>
            {trail.title}
          </AppText>
          {facts.length > 0 || rating ? (
            <View style={styles.facts}>
              <AppText style={styles.factText}>{facts.join(' · ')}</AppText>
              {rating ? (
                <View style={styles.rating} accessibilityLabel={`Rated ${rating} out of 5`}>
                  {facts.length > 0 ? <AppText style={styles.factText}> · </AppText> : null}
                  <Star size={13} color={colors.ink} fill={colors.ink} />
                  <AppText style={styles.factText}>{rating}</AppText>
                </View>
              ) : null}
            </View>
          ) : null}
        </View>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={saved ? 'Remove from saved' : 'Save trail'}
        accessibilityState={{ selected: saved }}
        hitSlop={4}
        onPress={onToggleSave}
        style={variant === 'card' ? styles.saveCard : styles.saveRow}
      >
        <Bookmark size={20} strokeWidth={2} color={colors.ink} fill={saved ? colors.ink : 'none'} />
      </Pressable>
    </View>
  )
}

const styles = StyleSheet.create({
  card: {
    width: CARD_WIDTH,
    borderRadius: radius.md,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.line,
  },
  cardOn: { borderWidth: 2, borderColor: colors.ink },
  row: { flexDirection: 'row', alignItems: 'center', gap: 4, borderBottomWidth: 1, borderBottomColor: colors.line },
  main: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  mainCard: { padding: 16, paddingRight: 44 },
  mainRow: { flex: 1, paddingVertical: 18 },
  pressed: { opacity: 0.7 },
  body: { flex: 1, gap: 9 },
  meta: { fontFamily: fonts.regular, fontSize: text.xs, color: colors.muted },
  metaStrong: { fontFamily: fonts.semibold, fontSize: text.xs, color: colors.muted },
  title: { fontFamily: fonts.bold, fontSize: text.md, color: colors.ink, letterSpacing: -0.2 },
  facts: { flexDirection: 'row', alignItems: 'center' },
  factText: { fontFamily: fonts.semibold, fontSize: text.sm, color: colors.ink },
  rating: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  saveCard: { position: 'absolute', top: 8, right: 8, width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  saveRow: { width: 40, height: 40, marginRight: -8, alignItems: 'center', justifyContent: 'center' },
})
