/**
 * One row of Explore's "New from people you follow" list: a rounded square thumbnail
 * (photo, else the real map of its stops), an optional orange line when one of its stops
 * is also on a trail you saved ("Includes JP Licks, on your saved trail A slow Sunday"),
 * the title, the creator's avatar · name · how long ago they made it · stops, the stops
 * in order (the matching one in orange) and a bookmark. Used by ExploreHome.
 */
import { Fragment } from 'react'
import { Pressable, StyleSheet, View } from 'react-native'
import { useRouter } from 'expo-router'
import { Bookmark } from 'lucide-react-native'
import type { FeedTrail, TrailCreator } from '@breadcrumb/contracts'
import { AppText } from '@/components/AppText'
import { Avatar } from '@/components/PersonRow'
import { TrailPhoto } from '@/features/welcome/Intro'
import { shortAgo, stopCount } from '@/lib/trailFormat'
import { colors, fonts, text } from '@/theme/tokens'
import type { SavedStatus } from './trailData'

const THUMB = 70

export function FollowedTrailRow({
  trail,
  person,
  at,
  overlap,
  saved,
  onToggleSave,
}: {
  trail: FeedTrail
  /** Who made it. */
  person: TrailCreator
  /** When they made it. */
  at: string
  /** A stop it shares with a trail you saved, and that trail's title. */
  overlap: { stop: string; savedTitle: string } | null
  /** null when signed out (the bookmark then asks you to log in). */
  saved: SavedStatus | null
  onToggleSave: () => void
}) {
  const router = useRouter()
  const name = person.display_name?.trim().split(/\s+/)[0] || (person.username ? `@${person.username}` : 'Someone')
  const meta = ` · ${shortAgo(at)} · ${stopCount(trail.places.length)}`

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${trail.title}, by ${name}${meta}`}
      onPress={() => router.push(`/trail/${trail.id}`)}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
    >
      <TrailPhoto trail={trail} width={THUMB} height={THUMB} corner={16} />
      <View style={styles.body}>
        {overlap ? (
          <View style={styles.because}>
            <Bookmark size={15} strokeWidth={2.2} color={colors.crumbStrong} style={styles.becauseIcon} />
            <AppText style={styles.becauseText} numberOfLines={2}>
              Includes {overlap.stop}, on your saved trail <AppText style={styles.becauseBold}>{overlap.savedTitle}</AppText>
            </AppText>
          </View>
        ) : null}
        <AppText style={styles.title} numberOfLines={1}>
          {trail.title}
        </AppText>
        <View style={styles.meta}>
          <Avatar person={person} size={20} />
          <AppText style={styles.metaText} numberOfLines={1}>
            <AppText style={styles.metaName}>{name}</AppText>
            {meta}
          </AppText>
        </View>
        {trail.places.length > 0 ? (
          <AppText style={styles.path} numberOfLines={1}>
            {trail.places.map((p, i) => (
              <Fragment key={i}>
                {i > 0 ? ' → ' : ''}
                <AppText style={overlap && p.name === overlap.stop ? styles.pathMatch : undefined}>{p.name}</AppText>
              </Fragment>
            ))}
          </AppText>
        ) : null}
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={saved ? 'Saved' : 'Save trail'}
        accessibilityState={{ selected: saved !== null }}
        onPress={onToggleSave}
        hitSlop={10}
        style={styles.save}
      >
        <Bookmark size={24} strokeWidth={2} color={saved ? colors.crumbStrong : colors.muted} fill={saved ? colors.crumbStrong : 'none'} />
      </Pressable>
    </Pressable>
  )
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 16, paddingVertical: 10 },
  pressed: { opacity: 0.75 },
  body: { flex: 1, minWidth: 0, gap: 4 },
  because: { flexDirection: 'row', alignItems: 'flex-start', gap: 4 },
  becauseIcon: { marginTop: 2 },
  becauseText: { flex: 1, fontFamily: fonts.semibold, fontSize: text.sm, lineHeight: 17, color: colors.crumbStrong },
  becauseBold: { fontFamily: fonts.extrabold },
  title: { fontFamily: fonts.bold, fontSize: text.lg, letterSpacing: -0.3, color: colors.ink },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  metaText: { flexShrink: 1, fontFamily: fonts.regular, fontSize: text.base, color: colors.ink2 },
  metaName: { fontFamily: fonts.semibold, color: colors.ink },
  path: { fontFamily: fonts.regular, fontSize: text.sm, color: colors.muted },
  pathMatch: { fontFamily: fonts.semibold, color: colors.crumbStrong },
  save: { alignSelf: 'center', paddingLeft: 4 },
})
