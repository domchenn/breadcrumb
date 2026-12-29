/**
 * One itinerary card on Home (owner, 2026-12-24), in a two-per-row grid or a sideways row:
 * a picture first (the cover, else the creator's photo, else anyone's, else the route map
 * with a dot per stop) with a bookmark on it, then who and the day (or time and distance),
 * then the stops instead of a title ("Tatte → Public Garden +2 more"). A stop that's also
 * on an itinerary you saved is orange and always shown, with "On your saved itinerary …"
 * under it. Then who you follow did it, or "2 of 3 would do it again". Used by HomeFeed.
 */
import { Image, Pressable, StyleSheet, View } from 'react-native'
import { useRouter } from 'expo-router'
import { Bookmark } from 'lucide-react-native'
import type { FeedTrail, TrailCreator } from '@breadcrumb/contracts'
import { AppText } from '@/components/AppText'
import { CrumbMark } from '@/components/Logo'
import { Avatar } from '@/components/PersonRow'
import { TrailThumb } from '@/components/TrailThumb'
import { useCardPhotos } from '@/features/explore/FeedCard'
import type { SavedStatus } from '@/features/explore/trailData'
import { wouldAgainCrumbs, wouldAgainLabel } from '@/lib/verdict'
import { colors, display, fonts } from '@/theme/tokens'

/** A person's first name, as the boards write it ("Maya"). */
export function firstName(person: Pick<TrailCreator, 'display_name' | 'username'>): string {
  return person.display_name?.trim().split(/\s+/)[0] || person.username || 'Someone'
}

/** "Sam", "Sam and Gio", "Sam, Gio and Ava". */
export function joinNames(names: string[]): string {
  if (names.length <= 1) return names[0] ?? ''
  return `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`
}

export type PostOverlap = { stop: string; savedTitle: string }

/** Most stops named on a card before "+N more". */
const SHOWN_STOPS = 2

/** The stops to name: the first two, but the saved-trail stop always makes the cut. */
function shownStops(names: string[], hit: string | null): { names: string[]; more: number } {
  let shown = names.slice(0, SHOWN_STOPS)
  if (hit && names.includes(hit) && !shown.includes(hit)) shown = [...shown.slice(0, SHOWN_STOPS - 1), hit]
  return { names: shown, more: names.length - shown.length }
}

export function HomePost({
  trail,
  person,
  width,
  overlap,
  doneBy,
  when,
  follow,
  saved,
  onToggleSave,
}: {
  trail: FeedTrail
  person: TrailCreator
  /** The card's width (half the row). */
  width: number
  overlap: PostOverlap | null
  /** First names of people you follow who finished it. */
  doneBy: string[]
  /** The day line ("Saturday"), or the neighborhood for a local. */
  when: string | null
  /** Locals only: a Follow / Following link after `when`. */
  follow?: { on: boolean; busy: boolean; onPress: () => void }
  saved: SavedStatus | null
  onToggleSave: () => void
}) {
  const router = useRouter()
  const photos = useCardPhotos(trail.id)
  const who = firstName(person)
  const stops = shownStops(
    trail.places.map((p) => p.name),
    overlap?.stop ?? null,
  )
  const again = wouldAgainLabel(trail.rating)
  const picture =
    trail.coverImageUrl ?? photos?.find((p) => p.uploader?.id === person.id)?.url ?? photos?.[0]?.url ?? null
  const height = Math.round(width * 0.95)
  const open = () =>
    router.push(overlap ? { pathname: '/trail/[id]', params: { id: trail.id, hit: overlap.stop, list: overlap.savedTitle } } : `/trail/${trail.id}`)
  const saveLabel = saved === 'in_progress' ? 'Started, open it' : saved ? 'Saved' : 'Save itinerary'
  const label = [`${who}: ${trail.places.map((p) => p.name).join(', ')}`, when].filter(Boolean).join(', ')

  return (
    <View style={{ width }}>
      <Pressable accessibilityRole="link" accessibilityLabel={label} onPress={open} style={({ pressed }) => pressed && styles.pressed}>
        <View style={[styles.picture, { height }]}>
          {picture ? (
            <Image source={{ uri: picture }} style={styles.fill} accessibilityIgnoresInvertColors />
          ) : (
            <TrailThumb id={trail.id} category={trail.category} places={trail.places} width={width} height={height} corner={0} />
          )}
        </View>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={saveLabel}
        accessibilityState={{ selected: saved !== null }}
        onPress={onToggleSave}
        hitSlop={6}
        style={styles.save}
      >
        <Bookmark size={18} strokeWidth={2} color={colors.ink} fill={saved ? colors.ink : 'transparent'} />
      </Pressable>

      <View style={styles.byline}>
        <Pressable accessibilityRole="button" accessibilityLabel={`${who}’s profile`} onPress={() => router.push(`/person/${person.id}`)} hitSlop={6}>
          <Avatar person={person} size={22} />
        </Pressable>
        <AppText style={styles.who} numberOfLines={1}>
          <AppText style={styles.whoName}>{who}</AppText>
          {when ? ` · ${when}` : ''}
        </AppText>
        {follow ? (
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ selected: follow.on, busy: follow.busy }}
            accessibilityLabel={follow.on ? `Following ${who}` : `Follow ${who}`}
            disabled={follow.busy}
            onPress={follow.onPress}
            hitSlop={{ top: 12, bottom: 12, left: 6, right: 6 }}
          >
            <AppText style={styles.follow}>{follow.on ? 'Following' : 'Follow'}</AppText>
          </Pressable>
        ) : null}
      </View>

      <Pressable onPress={open} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
        <AppText style={styles.stops} numberOfLines={3}>
          {stops.names.length === 0
            ? trail.title
            : stops.names.map((name, i) => (
                <AppText key={`${i}-${name}`} style={[styles.stops, overlap?.stop === name && styles.hit]}>
                  {i > 0 ? ' → ' : ''}
                  {name}
                </AppText>
              ))}
          {stops.more > 0 ? <AppText style={styles.more}> +{stops.more} more</AppText> : null}
        </AppText>
      </Pressable>
      {overlap ? (
        <AppText style={styles.small} numberOfLines={1}>
          On your saved itinerary <AppText style={styles.strong}>{overlap.savedTitle}</AppText>
        </AppText>
      ) : null}
      {doneBy.length > 0 || again ? (
        <View style={styles.done}>
          <CrumbMark size={14} filled={wouldAgainCrumbs(trail.rating)} />
          <AppText style={styles.doneText} numberOfLines={2}>
            {doneBy.length > 0 ? `${joinNames(doneBy)} did this` : again}
          </AppText>
        </View>
      ) : null}
    </View>
  )
}

const styles = StyleSheet.create({
  pressed: { opacity: 0.8 },
  picture: { borderRadius: 14, overflow: 'hidden', backgroundColor: colors.sand },
  fill: { width: '100%', height: '100%' },
  save: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  byline: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 9 },
  who: { fontFamily: fonts.regular, flex: 1, fontSize: 13, lineHeight: 17, color: colors.muted },
  whoName: { fontFamily: fonts.semibold, color: colors.ink },
  follow: { fontFamily: fonts.semibold, fontSize: 13, lineHeight: 17, color: colors.ink, textDecorationLine: 'underline' },
  stops: { fontFamily: display.semibold, fontSize: 16, lineHeight: 20, letterSpacing: display.tracking(16), color: colors.ink, marginTop: 5 },
  hit: { color: colors.crumbStrong },
  more: { fontFamily: fonts.regular, fontSize: 14, color: colors.muted },
  small: { fontFamily: fonts.regular, fontSize: 12, lineHeight: 16, color: colors.ink2, marginTop: 4 },
  strong: { fontFamily: fonts.semibold, fontSize: 12, lineHeight: 16, color: colors.ink },
  done: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 6 },
  doneText: { fontFamily: fonts.regular, flex: 1, fontSize: 12, lineHeight: 16, color: colors.ink2 },
})
