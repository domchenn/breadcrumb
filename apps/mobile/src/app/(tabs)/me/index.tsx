/**
 * You (first the prototype You board), on white. A bar with Share and Settings (your name
 * fades in there once you scroll past it); your photo with your name, @username, followers
 * and following (the lists open from the counts); your bio (or "Add a bio"); made · done ·
 * neighborhoods · crumbs under icons like Home's tiles (each opens its tab); Edit profile
 * and Share profile; Close Friends with their faces ("Only you can see this list"). Then
 * sticky Crumbs · Itineraries · Badges tabs with a sliding
 * underline; swipe sideways between them (/me?tab=itineraries opens that one, from Make
 * and Rate). Itineraries has your drafts, what you made and what you did. Signed out, it offers Log in. Not shown: the
 * board's home neighborhood (not stored), stops visited, and per-trail saves / "did this".
 */
import { useCallback, useEffect, useRef, useState, type ComponentRef } from 'react'
import { Animated as RNAnimated, Pressable, RefreshControl, ScrollView, Share, StyleSheet, useWindowDimensions, View } from 'react-native'
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Camera, ChevronRight, Footprints, Lock, MapPin, Route, Settings, Share as ShareIcon, type LucideIcon } from 'lucide-react-native'
import type { FinishedTrail, FollowCounts, ProfileTrail, PublicProfile, TrailCreator } from '@breadcrumb/contracts'
import { AppText } from '@/components/AppText'
import { HeaderSwap } from '@/components/HeaderSwap'
import { PressableScale } from '@/components/PressableScale'
import { Avatar } from '@/components/PersonRow'
import { StateView } from '@/components/StateView'
import { Badges } from '@/features/badges/Badges'
import { computeBadges } from '@/features/badges/computeBadges'
import { Crumbs, useMyPhotos } from '@/features/you/Crumbs'
import { YourItineraries } from '@/features/you/YourItineraries'
import { api } from '@/lib/api'
import { config } from '@/lib/config'
import { tapLight } from '@/lib/haptics'
import { useSession } from '@/lib/session'
import { colors, fonts, text } from '@/theme/tokens'

type Data = {
  profile: PublicProfile | null
  follows: FollowCounts
  made: ProfileTrail[]
  finished: FinishedTrail[]
  closeFriends: TrailCreator[]
  /** Ones you finished, with the day and your answer. */
  done: ProfileTrail[]
}

const TABS = ['Crumbs', 'Itineraries', 'Badges'] as const
const UNDERLINE = 44
/** Scrolled this far, the name has gone under the bar, so the bar shows it. */
const NAME_GONE = 110

export default function YouScreen() {
  const { session, loading } = useSession()
  const router = useRouter()
  if (loading) return <StateView kind="loading" />
  if (!session) {
    return (
      <StateView
        kind="message"
        title="Your Breadcrumb"
        body="Log in to see your crumbs, itineraries, friends and badges."
        action={{ label: 'Log in', onPress: () => router.push('/sign-in') }}
      />
    )
  }
  // Keyed by account, so nothing from a previous account shows.
  return <YouView key={session.user.id} userId={session.user.id} />
}

function YouView({ userId }: { userId: string }) {
  const { profile: mine } = useSession()
  const router = useRouter()
  const insets = useSafeAreaInsets()
  const { width } = useWindowDimensions()
  const photos = useMyPhotos(userId)
  const [data, setData] = useState<Data | null>(null)
  const [page, setPage] = useState(0)
  const [heights, setHeights] = useState<number[]>([0, 0, 0])
  const [collapsed, setCollapsed] = useState(false)
  const [refreshing, setRefreshing] = useState(false)
  const [pagerX] = useState(() => new RNAnimated.Value(0))
  const pager = useRef<ComponentRef<typeof ScrollView>>(null)

  const load = useCallback(async () => {
    if (!api) return
    const client = api
    try {
      const [profile, follows, made, finished, closeFriends, done] = await Promise.all([
        client.getProfile(userId),
        client.getFollowCounts(userId),
        client.getMadeTrails(userId),
        client.getFinishedTrails(),
        // The close friends list, as people (only friends can be on it).
        // A failure here only hides the faces.
        Promise.all([client.getFriends(), client.getCloseFriendIds()])
          .then(([friends, ids]) => friends.filter((f) => ids.includes(f.id)))
          .catch(() => [] as TrailCreator[]),
        client.getMyTrails('completed').catch(() => [] as ProfileTrail[]),
      ])
      setData({ profile, follows, made, finished, closeFriends, done })
    } catch {
      // keep what's shown
    }
  }, [userId])

  useFocusEffect(
    useCallback(() => {
      void load()
    }, [load]),
  )

  const name = mine?.displayName || mine?.username || 'You'
  const username = mine?.username ?? data?.profile?.username ?? null
  const bio = mine?.bio ?? data?.profile?.bio ?? null
  const published = (data?.made ?? []).filter((t) => t.trailStatus === 'published')
  const badges = data ? computeBadges(data.finished) : null

  const share = () => {
    if (!username) return
    const link = `${config.websiteUrl}/u/${username}`
    void Share.share({ message: `Follow me on Breadcrumb: ${link}`, url: link })
  }

  const goTo = (next: number) => {
    if (next !== page) tapLight()
    pager.current?.scrollTo({ x: next * width, animated: true })
    setPage(next)
  }

  // Make and Rate open this tab to show what was just made or done.
  const { tab } = useLocalSearchParams<{ tab?: string }>()
  useEffect(() => {
    if (tab !== 'itineraries') return
    const frame = requestAnimationFrame(() => {
      pager.current?.scrollTo({ x: width, animated: false })
      setPage(1)
      router.setParams({ tab: undefined })
    })
    return () => cancelAnimationFrame(frame)
  }, [tab, width, router])

  const underlineX = pagerX.interpolate({
    inputRange: [0, 2 * width],
    outputRange: [width / 6 - UNDERLINE / 2, (5 * width) / 6 - UNDERLINE / 2],
    extrapolate: 'clamp',
  })

  const pages = [
    photos === null ? <StateView key="c" kind="loading" /> : <Crumbs key="c" photos={photos} />,
    <View key="t" style={styles.trails}>
      {data ? <YourItineraries made={data.made} done={data.done} /> : null}
    </View>,
    <View key="b" style={styles.badges}>
      {data && photos ? <Badges finished={data.finished} photos={photos} published={published.length} /> : null}
    </View>,
  ]

  return (
    <View style={styles.screen}>
      <View style={[styles.bar, collapsed && styles.barLine, { paddingTop: insets.top }]}>
        <View style={styles.barRow}>
          <HeaderSwap
            collapsed={collapsed}
            // Two 44 pt buttons and 6 pt on the right; nothing on the left.
            balance={94}
            small={
              <AppText style={styles.barTitleText} numberOfLines={1}>
                {name}
              </AppText>
            }
          />
          <View style={styles.barButtons}>
            {username ? (
              <Pressable accessibilityRole="button" accessibilityLabel="Share profile" onPress={share} hitSlop={4} style={styles.barButton}>
                <ShareIcon size={22} strokeWidth={2.1} color={colors.ink} />
              </Pressable>
            ) : null}
            <Pressable accessibilityRole="button" accessibilityLabel="Settings" onPress={() => router.push('/me/settings')} hitSlop={4} style={styles.barButton}>
              <Settings size={22} strokeWidth={2.1} color={colors.ink} />
            </Pressable>
          </View>
        </View>
      </View>

      <ScrollView
        stickyHeaderIndices={[1]}
        scrollEventThrottle={32}
        onScroll={(e) => {
          const next = e.nativeEvent.contentOffset.y > NAME_GONE
          if (next !== collapsed) setCollapsed(next)
        }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={async () => {
              setRefreshing(true)
              await load()
              setRefreshing(false)
            }}
            tintColor={colors.muted}
          />
        }
      >
        <View style={styles.profile}>
          <View style={styles.who}>
            <Avatar person={{ username, display_name: mine?.displayName ?? null, avatar_url: data?.profile?.avatar_url ?? null }} size={84} />
            <View style={styles.names}>
              <AppText style={styles.name} numberOfLines={1} accessibilityRole="header">
                {name}
              </AppText>
              {username ? <AppText style={styles.handle}>@{username}</AppText> : null}
              <View style={styles.counts}>
                <Count value={data?.follows.followers} label={data?.follows.followers === 1 ? 'follower' : 'followers'} onPress={() => router.push(`/person/${userId}/followers`)} />
                <Count value={data?.follows.following} label="following" onPress={() => router.push(`/person/${userId}/following`)} />
              </View>
            </View>
          </View>
          {bio ? (
            <AppText style={styles.bio}>{bio}</AppText>
          ) : (
            <AppText style={styles.addBio} accessibilityRole="link" onPress={() => router.push('/onboarding')}>
              Add a bio
            </AppText>
          )}
          <View style={styles.stats}>
            <Stat icon={Route} value={data ? published.length : undefined} label="made" onPress={() => goTo(1)} />
            <Stat icon={Footprints} value={badges?.finished} label="done" onPress={() => goTo(1)} />
            <Stat icon={MapPin} value={badges?.neighborhoods.length} label={badges?.neighborhoods.length === 1 ? 'neighborhood' : 'neighborhoods'} onPress={() => goTo(2)} />
            <Stat icon={Camera} value={photos?.length} label={photos?.length === 1 ? 'crumb' : 'crumbs'} onPress={() => goTo(0)} />
          </View>
          <View style={styles.buttons}>
            <PressableScale accessibilityRole="button" onPress={() => router.push('/onboarding')} style={styles.button}>
              <AppText style={styles.buttonText}>Edit profile</AppText>
            </PressableScale>
            <PressableScale accessibilityRole="button" disabled={!username} onPress={share} style={[styles.button, !username && styles.disabled]}>
              <AppText style={styles.buttonText}>Share profile</AppText>
            </PressableScale>
          </View>

          <Pressable accessibilityRole="button" onPress={() => router.push('/me/close-friends')} style={({ pressed }) => [styles.close, pressed && styles.pressed]}>
            {data && data.closeFriends.length > 0 ? (
              <View style={styles.faces}>
                {data.closeFriends.slice(0, 3).map((p, i) => (
                  <View key={p.id} style={[styles.face, i > 0 && styles.faceOverlap]}>
                    <Avatar person={p} size={26} />
                  </View>
                ))}
              </View>
            ) : null}
            <View style={styles.closeBody}>
              <AppText style={styles.closeTitle}>Close Friends{data ? ` · ${data.closeFriends.length}` : ''}</AppText>
              <View style={styles.closeHint}>
                <Lock size={11} strokeWidth={2.2} color={colors.muted} />
                <AppText style={styles.closeHintText}>Only you can see this list</AppText>
              </View>
            </View>
            <ChevronRight size={18} strokeWidth={2.2} color={colors.lineStrong} />
          </Pressable>
        </View>

        {/* React Native replaces a sticky header's own style, so the row sits inside a plain wrapper. */}
        <View>
          <View style={styles.tabs} accessibilityRole="tablist">
            {TABS.map((label, i) => (
              <Pressable key={label} accessibilityRole="tab" accessibilityState={{ selected: page === i }} onPress={() => goTo(i)} style={styles.tab}>
                <AppText style={[styles.tabText, page === i && styles.tabTextOn]}>{label}</AppText>
              </Pressable>
            ))}
            <RNAnimated.View style={[styles.underline, { transform: [{ translateX: underlineX }] }]} />
          </View>
        </View>

        <RNAnimated.ScrollView
          ref={pager}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          scrollEventThrottle={16}
          onScroll={RNAnimated.event([{ nativeEvent: { contentOffset: { x: pagerX } } }], { useNativeDriver: true })}
          onMomentumScrollEnd={(e) => setPage(Math.round(e.nativeEvent.contentOffset.x / width))}
          // Only as tall as the page you're on, so short tabs don't scroll into blank space.
          style={heights[page] ? { height: heights[page] } : undefined}
          contentContainerStyle={styles.pagerContent}
        >
          {pages.map((content, i) => (
            <View
              key={TABS[i]}
              style={[{ width }, styles.page]}
              onLayout={(e) => {
                const h = e.nativeEvent.layout.height
                setHeights((prev) => (prev[i] === h ? prev : prev.map((v, j) => (j === i ? h : v))))
              }}
            >
              {content}
            </View>
          ))}
        </RNAnimated.ScrollView>
      </ScrollView>
    </View>
  )
}

function Count({ value, label, onPress }: { value: number | undefined; label: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`${value ?? 0} ${label}`} onPress={onPress} hitSlop={6}>
      <AppText style={styles.countLabel}>
        <AppText style={styles.countValue}>{value ?? '–'}</AppText> {label}
      </AppText>
    </Pressable>
  )
}

/** One of your numbers under Home's tile icon; tapping opens the tab it counts. */
function Stat({ icon: Icon, value, label, onPress }: { icon: LucideIcon; value: number | undefined; label: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`${value ?? 0} ${label}`} onPress={onPress} style={({ pressed }) => [styles.stat, pressed && styles.pressed]}>
      <View style={styles.statIcon}>
        <Icon size={21} strokeWidth={2} color={colors.crumb} />
      </View>
      <AppText style={styles.statValue}>{value ?? '–'}</AppText>
      <AppText style={styles.statLabel} numberOfLines={1} adjustsFontSizeToFit>
        {label}
      </AppText>
    </Pressable>
  )
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.white },
  bar: { backgroundColor: colors.white, zIndex: 2, borderBottomWidth: 1, borderBottomColor: 'transparent' },
  barLine: { borderBottomColor: colors.line },
  barRow: { height: 50, flexDirection: 'row', alignItems: 'center', paddingRight: 6 },
  barTitleText: { maxWidth: 200, fontFamily: fonts.bold, fontSize: text.lg, color: colors.ink },
  barButtons: { flexDirection: 'row' },
  barButton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  profile: { paddingHorizontal: 20, gap: 14 },
  who: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  names: { flex: 1, minWidth: 0, gap: 3 },
  name: { fontFamily: fonts.bold, fontSize: 26, letterSpacing: -0.8, color: colors.ink },
  handle: { fontFamily: fonts.regular, fontSize: 14, color: colors.muted },
  bio: { fontFamily: fonts.regular, fontSize: text.base, lineHeight: 22, color: colors.ink },
  addBio: { fontFamily: fonts.semibold, fontSize: text.base, color: colors.crumbStrong },
  counts: { flexDirection: 'row', gap: 16, marginTop: 5 },
  countLabel: { fontFamily: fonts.regular, fontSize: 14, color: colors.ink2 },
  countValue: { fontFamily: fonts.bold, fontSize: 14, color: colors.ink },
  buttons: { flexDirection: 'row', gap: 8 },
  button: { flex: 1, height: 38, borderRadius: 10, backgroundColor: colors.paper, alignItems: 'center', justifyContent: 'center' },
  buttonText: { fontFamily: fonts.bold, fontSize: 14, color: colors.ink },
  disabled: { opacity: 0.5 },
  pressed: { opacity: 0.7 },
  close: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, borderTopWidth: 1, borderTopColor: colors.line },
  faces: { flexDirection: 'row' },
  face: { borderRadius: 15, borderWidth: 2, borderColor: colors.white },
  faceOverlap: { marginLeft: -8 },
  closeBody: { flex: 1, gap: 2 },
  closeTitle: { fontFamily: fonts.bold, fontSize: text.base, color: colors.ink },
  closeHint: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  closeHintText: { fontFamily: fonts.regular, fontSize: text.xs, color: colors.muted },
  stats: { flexDirection: 'row', gap: 6, paddingTop: 6, paddingBottom: 4 },
  stat: { flex: 1, minWidth: 0, alignItems: 'center', gap: 2 },
  statIcon: { width: 48, height: 48, borderRadius: 24, marginBottom: 5, backgroundColor: colors.crumbTint, alignItems: 'center', justifyContent: 'center' },
  statValue: { fontFamily: fonts.bold, fontSize: 19, lineHeight: 23, color: colors.ink },
  statLabel: { fontFamily: fonts.regular, fontSize: text.xs, color: colors.muted },
  tabs: { flexDirection: 'row', marginTop: 8, backgroundColor: colors.white, borderBottomWidth: 1, borderBottomColor: colors.line },
  tab: { flex: 1, height: 46, alignItems: 'center', justifyContent: 'center' },
  tabText: { fontFamily: fonts.bold, fontSize: text.md, color: colors.muted },
  tabTextOn: { color: colors.ink },
  underline: { position: 'absolute', left: 0, bottom: -1, width: UNDERLINE, height: 3, borderRadius: 3, backgroundColor: colors.ink },
  pagerContent: { alignItems: 'flex-start' },
  page: { paddingBottom: 140 },
  trails: { paddingHorizontal: 20, paddingTop: 4 },
  badges: { paddingHorizontal: 16, paddingTop: 12 },
})
