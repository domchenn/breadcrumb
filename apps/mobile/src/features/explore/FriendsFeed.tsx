/**
 * Explore → Friends (redesign): a Find friends button, Active friends (the people you
 * follow who made or finished a trail lately, newest first; See all opens your
 * following list) and Recent from friends ("Priya finished North End Slice Crawl · 2h
 * ago" with the trail's photo). From GET /v1/me/friends-activity, which only records
 * made and finished, so the design's saved / rated / started / followed-you rows wait
 * for the API. Signed out it asks you to log in; following nobody, it offers Find friends.
 */
import { useCallback, useState, type ReactNode } from 'react'
import { Image, Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native'
import { useFocusEffect, useRouter } from 'expo-router'
import { UserPlus } from 'lucide-react-native'
import type { ActivityItem, FriendsActivity, TrailCard, TrailCreator } from '@breadcrumb/contracts'
import { AppText } from '@/components/AppText'
import { Avatar } from '@/components/PersonRow'
import { StateView } from '@/components/StateView'
import { TrailThumb } from '@/components/TrailThumb'
import { api } from '@/lib/api'
import { useSession } from '@/lib/session'
import { timeAgo } from '@/lib/trailFormat'
import { colors, fonts, text } from '@/theme/tokens'
import { useCardPhotos } from './FeedCard'

type State = { status: 'loading' } | { status: 'ready'; activity: FriendsActivity; following: number } | { status: 'error' }

/** Their first name, else @username. */
function shortName(person: TrailCreator): string {
  return person.display_name?.trim().split(/\s+/)[0] || (person.username ? `@${person.username}` : 'Someone')
}

const VERBS: Record<ActivityItem['kind'], string> = { made: 'made a new trail,', finished: 'finished' }

/** `onScrolled` says whether the list has scrolled past its top (Explore's header shrinks). */
export function FriendsFeed({
  onScrolled,
  topInset = 0,
  header,
}: {
  onScrolled?: (scrolled: boolean) => void
  /** Shown at the top of the list (Explore's category row). */
  header?: ReactNode
  /** Room for Explore's header, which floats over the list so cards scroll under it. */
  topInset?: number
}) {
  const router = useRouter()
  const { session, loading } = useSession()
  const userId = session?.user.id ?? null
  const [state, setState] = useState<State>({ status: 'loading' })
  const [refreshing, setRefreshing] = useState(false)

  const load = useCallback(async () => {
    if (!api || !userId) return
    try {
      const [activity, ids] = await Promise.all([api.getFriendsActivity(), api.getFollowingIds()])
      setState({ status: 'ready', activity, following: ids.length })
    } catch {
      setState({ status: 'error' })
    }
  }, [userId])

  useFocusEffect(
    useCallback(() => {
      void load()
    }, [load]),
  )

  if (loading) {
    return (
      <View style={[styles.flex, { paddingTop: topInset }]}>
        {header}
        <StateView kind="loading" />
      </View>
    )
  }
  if (!userId) {
    return (
      <View style={[styles.flex, { paddingTop: topInset }]}>
        <StateView
          kind="message"
          title="See what friends are up to"
          body="Log in to see the trails your friends make and finish."
          action={{ label: 'Log in', onPress: () => router.push('/sign-in') }}
        />
      </View>
    )
  }

  const trails = new Map<string, TrailCard>(state.status === 'ready' ? state.activity.trails.map((t) => [t.id, t]) : [])
  // Only items whose trail you can still see (the API leaves hidden trails' cards out).
  const items = state.status === 'ready' ? state.activity.items.filter((item) => trails.has(item.trailId)) : []
  const active: TrailCreator[] = []
  for (const item of items) if (!active.some((p) => p.id === item.person.id)) active.push(item.person)

  return (
    <ScrollView
      scrollEventThrottle={32}
      onScroll={(e) => onScrolled?.(e.nativeEvent.contentOffset.y > 24)}
      contentContainerStyle={[styles.content, { paddingTop: 14 + topInset }]}
      scrollIndicatorInsets={{ top: topInset }}
      refreshControl={
        <RefreshControl
          progressViewOffset={topInset}
          refreshing={refreshing}
          onRefresh={async () => {
            setRefreshing(true)
            await load()
            setRefreshing(false)
          }}
          tintColor={colors.crumbStrong}
        />
      }
    >
      {header}
      <View style={styles.side}>
        <Pressable
          accessibilityRole="button"
          onPress={() => router.push('/find-people')}
          style={({ pressed }) => [styles.find, pressed && styles.pressed]}
        >
          <UserPlus size={18} strokeWidth={2} color={colors.ink} />
          <AppText style={styles.findText}>Find friends</AppText>
        </Pressable>
      </View>

      {state.status === 'loading' ? (
        <View style={styles.loading}>
          <StateView kind="loading" />
        </View>
      ) : state.status === 'error' ? (
        <StateView
          kind="message"
          title="Couldn’t load your friends’ trails"
          body="Check your connection and try again."
          action={{ label: 'Try again', onPress: () => void load() }}
        />
      ) : items.length === 0 ? (
        <StateView
          kind="message"
          title={state.following === 0 ? 'Follow your friends' : 'Nothing new yet'}
          body={
            state.following === 0
              ? 'When you follow people, the trails they make and finish show up here.'
              : 'When your friends make or finish a trail, it shows up here.'
          }
        />
      ) : (
        <>
          <View style={styles.section}>
            <View style={[styles.side, styles.headingRow]}>
              <AppText style={styles.heading}>Active friends</AppText>
              <AppText style={styles.seeAll} accessibilityRole="link" onPress={() => router.push(`/person/${userId}/following`)}>
                See all
              </AppText>
            </View>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.activeRow}>
              {active.map((person) => (
                <Pressable
                  key={person.id}
                  accessibilityRole="button"
                  accessibilityLabel={`${shortName(person)}’s profile`}
                  onPress={() => router.push(`/person/${person.id}`)}
                  style={styles.activePerson}
                >
                  <View style={styles.ring}>
                    <Avatar person={person} size={56} />
                  </View>
                  <AppText style={styles.activeName} numberOfLines={1}>
                    {shortName(person)}
                  </AppText>
                </Pressable>
              ))}
            </ScrollView>
          </View>

          <View style={[styles.section, styles.side]}>
            <AppText style={styles.heading}>Recent from friends</AppText>
            {items.map((item) => (
              <ActivityRow key={`${item.kind}-${item.trailId}-${item.person.id}-${item.at}`} item={item} trail={trails.get(item.trailId)!} />
            ))}
          </View>
        </>
      )}
    </ScrollView>
  )
}

function ActivityRow({ item, trail }: { item: ActivityItem; trail: TrailCard }) {
  const router = useRouter()
  const photo = useCardPhotos(trail.id)?.[0]
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => router.push(`/trail/${trail.id}`)}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
    >
      <Pressable accessibilityRole="button" accessibilityLabel={`${shortName(item.person)}’s profile`} hitSlop={6} onPress={() => router.push(`/person/${item.person.id}`)}>
        <Avatar person={item.person} size={40} />
      </Pressable>
      <View style={styles.rowText}>
        <AppText style={styles.sentence}>
          <AppText style={styles.strong}>{shortName(item.person)}</AppText> {VERBS[item.kind]} <AppText style={styles.strong}>{trail.title}</AppText>
        </AppText>
        <AppText style={styles.when}>{timeAgo(item.at)}</AppText>
      </View>
      {photo ? (
        <Image source={{ uri: photo.url }} accessibilityIgnoresInvertColors style={styles.thumb} />
      ) : (
        <TrailThumb id={trail.id} category={trail.category} size={52} corner={8} />
      )}
    </Pressable>
  )
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { paddingBottom: 140 },
  side: { paddingHorizontal: 16 },
  find: {
    height: 44,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.lineStrong,
    backgroundColor: colors.white,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  findText: { fontFamily: fonts.bold, fontSize: text.base, color: colors.ink },
  pressed: { opacity: 0.7 },
  loading: { paddingTop: 40 },
  section: { marginTop: 22, gap: 12 },
  headingRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
  heading: { fontFamily: fonts.extrabold, fontSize: 19, color: colors.ink, letterSpacing: -0.4 },
  seeAll: { fontFamily: fonts.semibold, fontSize: 14, color: colors.ink2 },
  activeRow: { gap: 10, paddingHorizontal: 16, paddingTop: 6, paddingBottom: 4 },
  activePerson: { width: 72, alignItems: 'center', gap: 7 },
  ring: { padding: 2.5, borderRadius: 999, borderWidth: 1.5, borderColor: colors.lineStrong, backgroundColor: colors.white },
  activeName: { fontFamily: fonts.semibold, fontSize: text.sm, color: colors.ink, textAlign: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: colors.line },
  rowText: { flex: 1, gap: 3 },
  sentence: { fontFamily: fonts.regular, fontSize: 14, lineHeight: 20, color: colors.ink2 },
  strong: { fontFamily: fonts.semibold, color: colors.ink },
  when: { fontFamily: fonts.regular, fontSize: text.xs, color: colors.muted },
  thumb: { width: 52, height: 52, borderRadius: 8 },
})
