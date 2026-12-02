/**
 * You (redesign, You · Prototype Functional): "You" with Share and Settings buttons; your
 * photo (or initial), name, @username and bio (or "Add a bio"); crumbs · followers ·
 * following (the lists open from the counts); Edit profile and Share profile (your
 * profile link on breadcrumb.boston); then Crumbs (your trail photos), Trails (what you
 * published; drafts stay in My Trails) and Badges. One off-white background, like the
 * other tabs. Signed out, it offers Log in. Not shown: the design's home neighborhood
 * and join date (not stored) and per-trail save / finish counts (not tracked yet).
 */
import { useCallback, useState } from 'react'
import { Image, Pressable, RefreshControl, ScrollView, Share, StyleSheet, View } from 'react-native'
import { useFocusEffect, useRouter } from 'expo-router'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Award, Camera, Footprints, Settings, Share as ShareIcon, type LucideIcon } from 'lucide-react-native'
import type { FollowCounts, ProfileTrail, PublicProfile } from '@breadcrumb/contracts'
import { AppText } from '@/components/AppText'
import { Avatar } from '@/components/PersonRow'
import { StateView } from '@/components/StateView'
import { TrailThumb } from '@/components/TrailThumb'
import { Badges } from '@/features/badges/Badges'
import { useCardPhotos } from '@/features/explore/FeedCard'
import { Crumbs, useMyPhotos } from '@/features/you/Crumbs'
import { api } from '@/lib/api'
import { config } from '@/lib/config'
import { tapLight } from '@/lib/haptics'
import { useSession } from '@/lib/session'
import { categoryLabel, formatCost, formatMinutes } from '@/lib/trailFormat'
import { colors, fonts, radius, text } from '@/theme/tokens'

type Tab = 'crumbs' | 'trails' | 'badges'
type Data = { profile: PublicProfile | null; follows: FollowCounts; made: ProfileTrail[] }

const TABS: { value: Tab; label: string; icon: LucideIcon }[] = [
  { value: 'crumbs', label: 'Crumbs', icon: Camera },
  { value: 'trails', label: 'Trails', icon: Footprints },
  { value: 'badges', label: 'Badges', icon: Award },
]

export default function YouScreen() {
  const { session, loading } = useSession()
  const router = useRouter()
  if (loading) return <StateView kind="loading" />
  if (!session) {
    return (
      <StateView
        kind="message"
        title="Your Breadcrumb"
        body="Log in to see your crumbs, trails, friends and badges."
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
  const photos = useMyPhotos(userId)
  const [data, setData] = useState<Data | null>(null)
  const [tab, setTab] = useState<Tab>('crumbs')
  const [refreshing, setRefreshing] = useState(false)

  const load = useCallback(async () => {
    if (!api) return
    try {
      const [profile, follows, made] = await Promise.all([api.getProfile(userId), api.getFollowCounts(userId), api.getMadeTrails(userId)])
      setData({ profile, follows, made })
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

  const share = () => {
    if (!username) return
    const link = `${config.websiteUrl}/u/${username}`
    void Share.share({ message: `Follow me on Breadcrumb: ${link}`, url: link })
  }

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={[styles.content, { paddingTop: insets.top + 8 }]}
      contentInsetAdjustmentBehavior="never"
      refreshControl={
        <RefreshControl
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
      <View style={styles.topRow}>
        <AppText style={styles.title} accessibilityRole="header">
          You
        </AppText>
        <View style={styles.topButtons}>
          {username ? (
            <Pressable accessibilityRole="button" accessibilityLabel="Share profile" onPress={share} style={styles.round}>
              <ShareIcon size={18} strokeWidth={2} color={colors.ink} />
            </Pressable>
          ) : null}
          <Pressable accessibilityRole="button" accessibilityLabel="Settings" onPress={() => router.push('/me/settings')} style={styles.round}>
            <Settings size={19} strokeWidth={2} color={colors.ink} />
          </Pressable>
        </View>
      </View>

      <View style={styles.profile}>
        <View style={styles.who}>
          <View style={styles.avatarRing}>
            <Avatar person={{ username, display_name: mine?.displayName ?? null, avatar_url: data?.profile?.avatar_url ?? null }} size={84} />
          </View>
          <View style={styles.names}>
            <AppText style={styles.name} numberOfLines={1}>
              {name}
            </AppText>
            {username ? <AppText style={styles.handle}>@{username}</AppText> : null}
          </View>
        </View>
        {bio ? (
          <AppText style={styles.bio}>{bio}</AppText>
        ) : (
          <AppText style={styles.addBio} accessibilityRole="link" onPress={() => router.push('/onboarding')}>
            Add a bio
          </AppText>
        )}
        <View style={styles.counts}>
          <Count value={photos?.length ?? null} label="crumbs" onPress={() => setTab('crumbs')} />
          <Count value={data?.follows.followers ?? null} label="followers" onPress={() => router.push(`/person/${userId}/followers`)} />
          <Count value={data?.follows.following ?? null} label="following" onPress={() => router.push(`/person/${userId}/following`)} />
        </View>
        <View style={styles.buttons}>
          <Pressable accessibilityRole="button" onPress={() => router.push('/onboarding')} style={({ pressed }) => [styles.button, pressed && styles.pressed]}>
            <AppText style={styles.buttonText}>Edit profile</AppText>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            disabled={!username}
            onPress={share}
            style={({ pressed }) => [styles.button, pressed && styles.pressed, !username && styles.disabled]}
          >
            <AppText style={styles.buttonText}>Share profile</AppText>
          </Pressable>
        </View>
      </View>

      <View style={styles.tabs} accessibilityRole="tablist">
        {TABS.map(({ value, label, icon: Icon }) => {
          const on = tab === value
          return (
            <Pressable
              key={value}
              accessibilityRole="tab"
              accessibilityState={{ selected: on }}
              onPress={() => {
                tapLight()
                setTab(value)
              }}
              style={[styles.tab, on && styles.tabOn]}
            >
              <Icon size={17} strokeWidth={2} color={on ? colors.ink : colors.muted} />
              <AppText style={[styles.tabText, on && styles.tabTextOn]}>{label}</AppText>
            </Pressable>
          )
        })}
      </View>

      <View style={styles.panel}>
        {tab === 'crumbs' ? (
          photos === null ? (
            <StateView kind="loading" />
          ) : (
            <Crumbs photos={photos} />
          )
        ) : tab === 'trails' ? (
          <View>
            {published.length === 0 && data ? <AppText style={styles.footnote}>You haven’t published a trail yet.</AppText> : null}
            {published.map((t) => (
              <PublishedRow key={t.id} trail={t} onPress={() => router.push(`/trail/${t.id}`)} />
            ))}
            <AppText style={styles.footnote}>
              Only trails you publish show here. Drafts stay in{' '}
              <AppText style={styles.footnoteLink} onPress={() => router.navigate('/saved')}>
                My Trails
              </AppText>
              .
            </AppText>
          </View>
        ) : (
          <Badges userId={userId} />
        )}
      </View>
    </ScrollView>
  )
}

function Count({ value, label, onPress }: { value: number | null; label: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`${value ?? 0} ${label}`} onPress={onPress} style={styles.count}>
      <AppText style={styles.countValue}>{value ?? '–'}</AppText>
      <AppText style={styles.countLabel}>{label}</AppText>
    </Pressable>
  )
}

function PublishedRow({ trail, onPress }: { trail: ProfileTrail; onPress: () => void }) {
  const photo = useCardPhotos(trail.id)?.[0]?.url
  const category = categoryLabel(trail.category, trail.customCategory)
  const facts = [
    trail.estimatedCost !== null ? formatCost(trail.estimatedCost) : null,
    trail.durationMinutes !== null ? formatMinutes(trail.durationMinutes) : null,
  ].filter(Boolean)
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={trail.title} onPress={onPress} style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
      {photo ? (
        <Image source={{ uri: photo }} accessibilityIgnoresInvertColors style={styles.rowPhoto} />
      ) : (
        <TrailThumb id={trail.id} category={trail.category} size={64} />
      )}
      <View style={styles.rowBody}>
        {category || trail.neighborhood ? (
          <AppText style={styles.rowMeta} numberOfLines={1}>
            {category ? <AppText style={styles.rowMetaStrong}>{category}</AppText> : null}
            {category && trail.neighborhood ? ' · ' : ''}
            {trail.neighborhood ?? ''}
          </AppText>
        ) : null}
        <AppText style={styles.rowTitle}>{trail.title}</AppText>
        {facts.length > 0 ? <AppText style={styles.rowFacts}>{facts.join(' · ')}</AppText> : null}
      </View>
    </Pressable>
  )
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.paper },
  content: { paddingBottom: 40 },
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingBottom: 10 },
  title: { fontFamily: fonts.extrabold, fontSize: text.xxl, color: colors.ink, letterSpacing: -1 },
  topButtons: { flexDirection: 'row', gap: 8 },
  round: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.line,
    alignItems: 'center',
    justifyContent: 'center',
  },
  profile: { paddingHorizontal: 16, paddingTop: 10, gap: 16 },
  who: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  avatarRing: { padding: 3, borderRadius: 999, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line },
  names: { flex: 1, gap: 4 },
  name: { fontFamily: fonts.extrabold, fontSize: 22, color: colors.ink, letterSpacing: -0.4 },
  handle: { fontFamily: fonts.regular, fontSize: 14, color: colors.ink2 },
  bio: { fontFamily: fonts.regular, fontSize: text.base, lineHeight: 22, color: colors.ink },
  addBio: { fontFamily: fonts.semibold, fontSize: text.base, color: colors.crumbStrong },
  counts: { flexDirection: 'row', marginTop: -2 },
  count: { flex: 1, alignItems: 'center', gap: 1 },
  countValue: { fontFamily: fonts.extrabold, fontSize: 19, color: colors.ink, letterSpacing: -0.4 },
  countLabel: { fontFamily: fonts.regular, fontSize: text.sm, color: colors.muted },
  buttons: { flexDirection: 'row', gap: 10 },
  button: {
    flex: 1,
    height: 40,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.lineStrong,
    backgroundColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonText: { fontFamily: fonts.semibold, fontSize: 14, color: colors.ink },
  pressed: { opacity: 0.7 },
  disabled: { opacity: 0.5 },
  tabs: { flexDirection: 'row', marginTop: 18, paddingHorizontal: 16, borderBottomWidth: 1, borderBottomColor: colors.line },
  tab: {
    flex: 1,
    height: 46,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
    marginBottom: -1,
  },
  tabOn: { borderBottomColor: colors.ink },
  tabText: { fontFamily: fonts.semibold, fontSize: 14, color: colors.muted },
  tabTextOn: { color: colors.ink },
  panel: { paddingHorizontal: 16, paddingTop: 16 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 16, borderBottomWidth: 1, borderBottomColor: colors.line },
  rowPhoto: { width: 64, height: 64, borderRadius: radius.small },
  rowBody: { flex: 1, gap: 4 },
  rowMeta: { fontFamily: fonts.regular, fontSize: text.xs, color: colors.muted },
  rowMetaStrong: { fontFamily: fonts.semibold, fontSize: text.xs, color: colors.muted },
  rowTitle: { fontFamily: fonts.bold, fontSize: text.md, color: colors.ink, letterSpacing: -0.2 },
  rowFacts: { fontFamily: fonts.semibold, fontSize: text.sm, color: colors.ink },
  footnote: { marginTop: 16, fontFamily: fonts.regular, fontSize: text.sm, lineHeight: 20, color: colors.muted },
  footnoteLink: { fontFamily: fonts.semibold, color: colors.ink },
})
