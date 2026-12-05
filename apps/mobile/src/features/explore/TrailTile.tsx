/**
 * A trail tile on Explore's home (Explore K3 design): its thumbnail (the creator's
 * pick, else first photo, else the real map of its stops) with rounded corners, the
 * title (two lines), then the creator's avatar, the time and how far it is ("0.8 mi
 * away", only when your location is already allowed; else the neighborhood). An optional
 * orange line above the title ("Maya's trail"). Two across in a grid, or in a sideways
 * row (`width`). Tapping opens the trail.
 */
import { Pressable, StyleSheet, View } from 'react-native'
import { useRouter } from 'expo-router'
import type { FeedTrail, TrailCreator } from '@breadcrumb/contracts'
import { AppText } from '@/components/AppText'
import { Avatar } from '@/components/PersonRow'
import { TrailPhoto } from '@/features/welcome/Intro'
import { formatMinutes } from '@/lib/trailFormat'
import { colors, fonts, text } from '@/theme/tokens'

export function TrailTile({
  trail,
  width,
  miles,
  by,
}: {
  trail: FeedTrail
  width: number
  /** Miles from you to its first stop, when known. */
  miles: number | null
  /** Shown above the title in orange, with their avatar ("Maya's trail"). */
  by?: { person: TrailCreator; label: string }
}) {
  const router = useRouter()
  const height = Math.round(width * 0.88)
  const meta = [
    trail.estimatedMinutes ? formatMinutes(trail.estimatedMinutes) : null,
    miles !== null ? `${miles < 0.1 ? 'under 0.1' : miles.toFixed(1)} mi away` : trail.neighborhood,
  ]
    .filter(Boolean)
    .join(' · ')

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={[trail.title, meta].filter(Boolean).join(', ')}
      onPress={() => router.push(`/trail/${trail.id}`)}
      style={({ pressed }) => [{ width }, pressed && styles.pressed]}
    >
      <TrailPhoto trail={trail} width={width} height={height} corner={18} />
      {by ? (
        <View style={styles.by}>
          <Avatar person={by.person} size={20} />
          <AppText style={styles.byText} numberOfLines={1}>
            {by.label}
          </AppText>
        </View>
      ) : null}
      <AppText style={[styles.title, !by && styles.titleGap]} numberOfLines={2}>
        {trail.title}
      </AppText>
      {meta || trail.creator ? (
        <View style={styles.meta}>
          {trail.creator ? <Avatar person={trail.creator} size={22} /> : null}
          <AppText style={styles.metaText} numberOfLines={1}>
            {meta}
          </AppText>
        </View>
      ) : null}
    </Pressable>
  )
}

const styles = StyleSheet.create({
  pressed: { opacity: 0.75 },
  by: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 10 },
  byText: { flexShrink: 1, fontFamily: fonts.bold, fontSize: text.sm, color: colors.crumbStrong },
  title: { marginTop: 4, fontFamily: fonts.bold, fontSize: text.md, lineHeight: 21, letterSpacing: -0.2, color: colors.ink },
  titleGap: { marginTop: 10 },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 6 },
  metaText: { flexShrink: 1, fontFamily: fonts.regular, fontSize: text.sm, color: colors.ink2 },
})
