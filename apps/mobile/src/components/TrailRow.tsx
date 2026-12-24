/**
 * One trail in a list, as in the mobile mockups: a square map thumbnail of its stops
 * (TrailThumb; the category icon when there are no locations), an optional coloured line
 * above the title ("In progress"), the title, then neighborhood · cost · time · rating,
 * and an optional action on the right ("Resume"). Rows are split by hairlines.
 */
import { Pressable, StyleSheet, View } from 'react-native'
import type { Category, TrailRating } from '@breadcrumb/contracts'
import { formatCost, formatMinutes } from '@/lib/trailFormat'
import { ratingLabel } from '@/lib/verdict'
import { colors, fonts, text } from '@/theme/tokens'
import { AppText } from './AppText'
import { TrailThumb, type ThumbPlace } from './TrailThumb'

export type RowTrail = {
  id: string
  title: string
  category: Category | null
  neighborhood: string | null
  estimatedCost: number | null
  estimatedMinutes: number | null
  rating: TrailRating
  /** Stops' locations, for the map thumbnail (Explore's feed has them). */
  places?: ThumbPlace[]
}

/** "Back Bay · ~$8 · 4 hr · 6 of 7 would do it again" (or "★ 4.5" on older ratings). */
export function trailFacts(trail: RowTrail): string {
  const parts: string[] = []
  if (trail.neighborhood) parts.push(trail.neighborhood)
  if (trail.estimatedCost !== null) parts.push(formatCost(trail.estimatedCost))
  if (trail.estimatedMinutes !== null) parts.push(formatMinutes(trail.estimatedMinutes))
  const rating = ratingLabel(trail.rating)
  if (rating) parts.push(rating)
  return parts.join(' · ')
}

export function TrailRow({
  trail,
  onPress,
  eyebrow,
  eyebrowColor = colors.crumbStrong,
  action,
}: {
  trail: RowTrail
  onPress: () => void
  /** A short line above the title, e.g. "In progress". */
  eyebrow?: string
  eyebrowColor?: string
  /** Orange text on the right, e.g. "Resume". */
  action?: string
}) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
      <TrailThumb id={trail.id} category={trail.category} places={trail.places} />
      <View style={styles.body}>
        {eyebrow ? <AppText style={[styles.eyebrow, { color: eyebrowColor }]}>{eyebrow}</AppText> : null}
        <AppText style={styles.title} numberOfLines={2}>
          {trail.title}
        </AppText>
        <AppText style={styles.facts} numberOfLines={1}>
          {trailFacts(trail)}
        </AppText>
      </View>
      {action ? <AppText style={styles.action}>{action}</AppText> : null}
    </Pressable>
  )
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.lineStrong,
  },
  pressed: { opacity: 0.6 },
  body: { flex: 1, gap: 2 },
  eyebrow: { fontFamily: fonts.semibold, fontSize: text.sm },
  title: { fontFamily: fonts.bold, fontSize: text.lg, color: colors.ink, lineHeight: 22 },
  facts: { fontFamily: fonts.regular, fontSize: text.base, color: colors.muted },
  action: { fontFamily: fonts.bold, fontSize: text.md, color: colors.crumbStrong },
})
