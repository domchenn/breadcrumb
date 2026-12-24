/**
 * One post on Home (the App board "Home"): the person's photo, "Maya went to Tatte, the
 * Public Garden, then Trident Booksellers" (a stop that's also on a trail you saved in
 * orange, with "Includes …, on your saved trail …" under it), which people you follow did
 * it, the day, a bookmark and, when the trail has three or more photos, three of them
 * edge to edge. Used by HomeFeed for posts from people you follow and from locals (those
 * get a Follow link next to the neighborhood instead of the day).
 */
import { Fragment } from 'react'
import { Image, Pressable, StyleSheet, View } from 'react-native'
import { useRouter } from 'expo-router'
import { Bookmark } from 'lucide-react-native'
import type { FeedTrail, TrailCreator } from '@breadcrumb/contracts'
import { AppText } from '@/components/AppText'
import { CrumbMark } from '@/components/Logo'
import { Avatar } from '@/components/PersonRow'
import { useCardPhotos } from '@/features/explore/FeedCard'
import type { SavedStatus } from '@/features/explore/trailData'
import { wouldAgainCrumbs, wouldAgainLabel } from '@/lib/verdict'
import { colors, display, system } from '@/theme/tokens'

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

export function HomePost({
  trail,
  person,
  overlap,
  doneBy,
  when,
  follow,
  saved,
  onToggleSave,
}: {
  trail: FeedTrail
  person: TrailCreator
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
  const names = trail.places.map((p) => p.name)
  /** Everyone's answer, not just the people you follow: "6 of 7 would do it again". */
  const again = wouldAgainLabel(trail.rating)
  const open = () =>
    router.push(overlap ? { pathname: '/trail/[id]', params: { id: trail.id, hit: overlap.stop, list: overlap.savedTitle } } : `/trail/${trail.id}`)
  const saveLabel = saved === 'in_progress' ? 'Started, open it' : saved ? 'Saved' : 'Save itinerary'

  return (
    <View style={styles.post}>
      <View style={styles.row}>
        <Pressable accessibilityRole="button" accessibilityLabel={`${who}’s profile`} onPress={() => router.push(`/person/${person.id}`)} style={styles.avatar}>
          <Avatar person={person} size={40} />
        </Pressable>
        <View style={styles.body}>
          <Pressable accessibilityRole="link" onPress={open} style={({ pressed }) => pressed && styles.pressed}>
            <AppText style={styles.title}>
              {who} went to{' '}
              {names.length === 0
                ? trail.title
                : names.map((name, i) => (
                    <Fragment key={`${i}-${name}`}>
                      {i === 0 ? '' : i === names.length - 1 ? ', then ' : ', '}
                      <AppText style={[styles.title, overlap?.stop === name && styles.hit]}>{name}</AppText>
                    </Fragment>
                  ))}
            </AppText>
          </Pressable>
          {overlap ? (
            <AppText style={[styles.small, styles.wide]}>
              Includes {overlap.stop}, on your saved trail <AppText style={styles.strong}>{overlap.savedTitle}</AppText>
            </AppText>
          ) : null}
          {doneBy.length > 0 ? (
            <View style={[styles.done, styles.wide]}>
              <CrumbMark size={18} filled={wouldAgainCrumbs(trail.rating)} />
              <AppText style={[styles.small, styles.doneText]}>
                {joinNames(doneBy)} did this.{again ? ` ${again}.` : ''}
              </AppText>
            </View>
          ) : null}
          {when || follow ? (
            <View style={styles.whenRow}>
              {when ? <AppText style={styles.when}>{when}</AppText> : null}
              {follow ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityState={{ selected: follow.on, busy: follow.busy }}
                  accessibilityLabel={follow.on ? `Following ${who}` : `Follow ${who}`}
                  disabled={follow.busy}
                  onPress={follow.onPress}
                  hitSlop={{ top: 13, bottom: 13 }}
                  style={when ? styles.followGap : null}
                >
                  <AppText style={styles.follow}>{follow.on ? 'Following' : 'Follow'}</AppText>
                </Pressable>
              ) : null}
            </View>
          ) : null}
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel={saveLabel} accessibilityState={{ selected: saved !== null }} onPress={onToggleSave} style={styles.save}>
          <Bookmark size={22} strokeWidth={1.9} color={colors.ink} fill={saved ? colors.ink : 'transparent'} />
        </Pressable>
      </View>
      {photos && photos.length >= 3 ? (
        <Pressable accessibilityRole="link" accessibilityLabel={`Photos from ${trail.title}`} onPress={open} style={styles.photos}>
          {photos.slice(0, 3).map((p) => (
            <Image key={p.id} source={{ uri: p.url }} accessibilityIgnoresInvertColors style={styles.photo} />
          ))}
        </Pressable>
      ) : (
        <View style={styles.end} />
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  post: { paddingTop: 16, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.line },
  row: { flexDirection: 'row', gap: 12, paddingHorizontal: 20 },
  avatar: { borderRadius: 20, alignSelf: 'flex-start' },
  body: { flex: 1, minWidth: 0 },
  pressed: { opacity: 0.7 },
  title: { fontFamily: display.semibold, fontSize: 21, lineHeight: 24, letterSpacing: display.tracking(21), color: colors.ink },
  hit: { color: colors.crumbStrong },
  /** The board lets these lines run under the bookmark (margin-right -38). */
  wide: { marginRight: -38 },
  small: { ...system.regular, fontSize: 13, lineHeight: 17, color: colors.ink2, marginTop: 7 },
  strong: { ...system.semibold, color: colors.ink },
  done: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 7 },
  doneText: { flex: 1, marginTop: 0 },
  whenRow: { flexDirection: 'row', alignItems: 'center', marginTop: 6 },
  when: { ...system.regular, fontSize: 14, lineHeight: 19, color: colors.muted },
  followGap: { marginLeft: 12 },
  follow: { ...system.semibold, fontSize: 14, lineHeight: 19, color: colors.ink, textDecorationLine: 'underline' },
  save: { width: 44, height: 44, marginTop: -10, marginRight: -11, marginLeft: -6, alignItems: 'center', justifyContent: 'center' },
  photos: { flexDirection: 'row', gap: 2, marginTop: 14 },
  photo: { flex: 1, height: 128, backgroundColor: colors.sand },
  end: { height: 17 },
})
