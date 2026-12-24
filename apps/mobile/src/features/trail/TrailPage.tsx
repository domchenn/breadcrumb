/**
 * A trail's page (owner, 2026-12-24: the earlier Trail page layout, with no title and no
 * Start trail). Photos swipe across the top (else the route map), then "6 of 7 would do
 * it again" with the category and neighborhood, the creator with Follow, cost · time ·
 * stops · walk, the description, The route (map with stops 1…N, then TrailStops with each
 * leg's way of getting there) and Ratings with "I did this". Share and Open in Maps sit at
 * the bottom; Open in Maps uses each leg's mode (OpenInMapsSheet). Used by /trail/:id.
 */
import { useEffect, useRef, useState, type ComponentRef } from 'react'
import { Animated, Image, Pressable, ScrollView, Share, StyleSheet, useWindowDimensions, View } from 'react-native'
import { useRouter } from 'expo-router'
import { StatusBar } from 'expo-status-bar'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Bookmark, ChevronLeft, MoreHorizontal, Navigation, Pencil, Share as ShareIcon, Star } from 'lucide-react-native'
import type { TrailDetail, TrailPhoto, TrailStop } from '@breadcrumb/contracts'
import { AppText } from '@/components/AppText'
import { IconButton } from '@/components/IconButton'
import { CrumbMark } from '@/components/Logo'
import { Avatar } from '@/components/PersonRow'
import { mappableStops, TrailMap } from '@/components/TrailMap'
import { FollowButton } from '@/features/people/FollowButton'
import { useFollowing } from '@/features/people/useFollowing'
import { showContentActions } from '@/features/reports/contentActions'
import { api } from '@/lib/api'
import { config } from '@/lib/config'
import { tapLight, tapSuccess } from '@/lib/haptics'
import { useSession } from '@/lib/session'
import { routedMode, useStopRoutes, type TravelRoute } from '@/lib/travelRoutes'
import { categoryLabel, formatCost, formatMinutes } from '@/lib/trailFormat'
import { wouldAgainCrumbs, wouldAgainLabel } from '@/lib/verdict'
import { colors, fonts, text } from '@/theme/tokens'
import { OpenInMapsSheet } from './OpenInMapsSheet'
import { displayName, PhotoViewer, StopPhotosSheet, type ViewedPhoto } from './PhotoViewer'
import { TrailRatings } from './TrailRatings'
import { TrailStops } from './TrailStops'
import { useTrailActions } from './useTrailActions'
import { useTrailPhotos } from './useTrailPhotos'

/** Height of the photo header. */
const HERO = 380
/** Most photos in the header. */
const HERO_PHOTOS = 6
/** Room around the pins in the route's map. */
const MAP_EDGE = { top: 40, right: 40, bottom: 40, left: 40 }

/** Total walking distance in miles when every walked leg has an Apple route, else null. */
function walkMiles(trail: TrailDetail, routes: Record<string, TravelRoute>): string | null {
  const walked = trail.stops.filter((s, i) => i > 0 && routedMode(s.travelModeToStop) === 'walk')
  if (walked.length === 0 || walked.some((s) => !routes[s.id])) return null
  const meters = walked.reduce((sum, s) => sum + routes[s.id]!.meters, 0)
  const miles = meters / 1609.344
  return `${miles < 10 ? miles.toFixed(1) : Math.round(miles)} mi`
}

/** The header's photos: the cover, then the creator's, then everyone else's. */
function heroPhotos(trail: TrailDetail, photos: TrailPhoto[]): string[] {
  const creatorId = trail.creator?.id
  const ordered = [
    ...(trail.coverImageUrl ? [trail.coverImageUrl] : []),
    ...photos.filter((p) => p.uploader?.id === creatorId).map((p) => p.url),
    ...photos.filter((p) => p.uploader?.id !== creatorId).map((p) => p.url),
  ]
  return [...new Set(ordered)].slice(0, HERO_PHOTOS)
}

export function TrailPage({
  trail,
  hit,
  onChanged,
}: {
  trail: TrailDetail
  /** From Home or Search: a stop that's also on a trail you saved. */
  hit: { stop: string; list: string } | null
  onChanged: () => void
}) {
  const insets = useSafeAreaInsets()
  const { width } = useWindowDimensions()
  const router = useRouter()
  const userId = useSession().session?.user.id ?? null
  const photos = useTrailPhotos(trail.id, userId)
  const actions = useTrailActions(trail.id)
  const follows = useFollowing()
  const routes = useStopRoutes(trail.stops)
  const own = trail.creator?.id === userId

  const [viewed, setViewed] = useState<ViewedPhoto | null>(null)
  const [stopPhotos, setStopPhotos] = useState<TrailStop | null>(null)
  const [mapsOpen, setMapsOpen] = useState(false)
  const [finishing, setFinishing] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [heroIndex, setHeroIndex] = useState(0)
  const [scrolled, setScrolled] = useState(false)
  const [madeCount, setMadeCount] = useState<number | null>(null)

  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null)
  const [scrollY] = useState(() => new Animated.Value(0))
  const ratingsY = useRef(0)

  // "12 trails" under the creator's name.
  const creatorId = trail.creator?.id ?? null
  useEffect(() => {
    if (!api || !creatorId) return
    let cancelled = false
    api.getProfileStats(creatorId).then(
      (stats) => !cancelled && setMadeCount(stats.madeCount),
      () => undefined,
    )
    return () => {
      cancelled = true
    }
  }, [creatorId])

  /** Reporting needs an account: signed out, it opens Log in instead. */
  const signedInThen = (action: () => void) => (userId ? action() : router.push('/sign-in'))
  const reportPhoto = (photo: TrailPhoto) =>
    signedInThen(() =>
      showContentActions({
        target: 'photo',
        id: photo.id,
        person: photo.uploader,
        onBlocked: () => {
          onChanged()
          photos.reload()
        },
      }),
    )

  const hero = heroPhotos(trail, photos.photos)
  const hasMap = mappableStops(trail.stops).length > 0
  const headerKind = hero.length > 0 ? 'photos' : hasMap ? 'map' : 'none'
  const headerHeight = headerKind === 'photos' ? HERO : headerKind === 'map' ? insets.top + 250 : insets.top + 60
  const status = actions.status
  const saved = status === 'saved'
  const busy = actions.statusLoading || actions.busy !== null
  const canAddPhoto = status === 'saved' || status === 'in_progress' || status === 'completed'
  const total = trail.stops.length

  const facts = [
    trail.estimatedCost !== null ? { value: formatCost(trail.estimatedCost), label: 'Cost' } : null,
    trail.estimatedMinutes !== null ? { value: formatMinutes(trail.estimatedMinutes), label: 'Time' } : null,
    { value: String(total), label: total === 1 ? 'Stop' : 'Stops' },
    (() => {
      const miles = walkMiles(trail, routes)
      return miles ? { value: miles, label: 'Walk' } : null
    })(),
  ].filter((f) => f !== null)
  const tags = [categoryLabel(trail.category, trail.customCategory), trail.neighborhood].filter(Boolean)
  const again = wouldAgainLabel(trail.rating)

  // The bar at the top turns solid once the header has scrolled away.
  const barFrom = headerHeight - insets.top - 110
  const barOpacity = scrollY.interpolate({ inputRange: [barFrom, barFrom + 60], outputRange: [0, 1], extrapolate: 'clamp' })
  const toRatings = () => scrollRef.current?.scrollTo({ y: ratingsY.current - insets.top - 60, animated: true })

  function share() {
    const link = `${config.websiteUrl}/trails/${trail.id}`
    const names = trail.stops.map((s) => s.placeName).join(', ')
    void Share.share({ message: `${names} on Breadcrumb: ${link}`, url: link })
  }

  /** "I did this": finish the trail (starting it first if needed), then rate it. */
  async function didThis() {
    if (!api || !userId) return void router.push('/sign-in')
    if (status === 'completed') return void router.push(`/trail/${trail.id}/rate`)
    setFinishing(true)
    setError(null)
    try {
      if (status !== 'in_progress') await api.trailAction(trail.id, 'start')
      await api.trailAction(trail.id, 'finish')
      tapSuccess()
      actions.markFinished()
      router.push(`/trail/${trail.id}/rate`)
    } catch {
      setError('That didn’t go through. Check your connection and try again.')
    } finally {
      setFinishing(false)
    }
  }
  const didLabel = status === 'completed' ? (actions.canRate ? 'Rate it' : 'Edit your rating') : 'I did this'
  const errorText = error ?? actions.error

  return (
    <View style={styles.screen}>
      <StatusBar style={headerKind === 'photos' && !scrolled ? 'light' : 'dark'} />
      <Animated.ScrollView
        ref={scrollRef}
        scrollEventThrottle={16}
        onScroll={Animated.event([{ nativeEvent: { contentOffset: { y: scrollY } } }], {
          useNativeDriver: true,
          listener: (e: { nativeEvent: { contentOffset: { y: number } } }) => {
            const past = e.nativeEvent.contentOffset.y > barFrom + 30
            if (past !== scrolled) setScrolled(past)
          },
        })}
        contentContainerStyle={{ paddingBottom: 130 + insets.bottom }}
      >
        {headerKind === 'photos' ? (
          <View style={{ height: HERO }}>
            <ScrollView
              horizontal
              pagingEnabled
              showsHorizontalScrollIndicator={false}
              onMomentumScrollEnd={(e) => setHeroIndex(Math.round(e.nativeEvent.contentOffset.x / width))}
            >
              {hero.map((url) => (
                <Image key={url} source={{ uri: url }} style={{ width, height: HERO }} accessibilityIgnoresInvertColors />
              ))}
            </ScrollView>
            <View style={styles.heroShade} pointerEvents="none" />
            {hero.length > 1 ? (
              <View style={styles.dots} pointerEvents="none">
                {hero.map((url, i) => (
                  <View key={url} style={[styles.dot, i === heroIndex && styles.dotOn]} />
                ))}
              </View>
            ) : null}
          </View>
        ) : headerKind === 'map' ? (
          <TrailMap stops={trail.stops} routes={routes} style={{ height: headerHeight }} />
        ) : (
          <View style={{ height: headerHeight }} />
        )}

        <View style={styles.head}>
          <View style={styles.ratingLine}>
            {again ? (
              <Pressable accessibilityRole="button" accessibilityHint="Shows the ratings" onPress={toRatings} style={styles.ratingLink}>
                <CrumbMark size={18} filled={wouldAgainCrumbs(trail.rating)} />
                <AppText style={styles.ratingValue}>{again}</AppText>
              </Pressable>
            ) : trail.rating.verdictCount === 0 && trail.rating.average !== null ? (
              <Pressable accessibilityRole="button" accessibilityHint="Shows the ratings" onPress={toRatings} style={styles.ratingLink}>
                <Star size={14} strokeWidth={2} color={colors.ink} fill={colors.ink} />
                <AppText style={styles.ratingValue}>{trail.rating.average.toFixed(1)}</AppText>
              </Pressable>
            ) : (
              <AppText style={styles.tags}>{trail.rating.count > 0 ? `${trail.rating.count} did this` : 'No ratings yet'}</AppText>
            )}
            {tags.length ? <AppText style={styles.tags}> · {tags.join(' · ')}</AppText> : null}
          </View>
          {hit ? (
            <AppText style={styles.hit}>
              Includes <AppText style={styles.hitStop}>{hit.stop}</AppText>, on your saved trail{' '}
              <AppText style={styles.strong}>{hit.list}</AppText>
            </AppText>
          ) : null}

          {trail.creator ? (
            <View style={styles.creator}>
              <Pressable accessibilityRole="link" onPress={() => router.push(`/person/${trail.creator!.id}`)} style={styles.creatorLink}>
                <Avatar person={trail.creator} size={40} />
                <View style={styles.creatorText}>
                  <AppText style={styles.creatorName} numberOfLines={1}>
                    {own ? 'You' : displayName(trail.creator)}
                  </AppText>
                  {madeCount !== null ? (
                    <AppText style={styles.creatorSub}>
                      {madeCount} {madeCount === 1 ? 'trail' : 'trails'}
                    </AppText>
                  ) : trail.creator.username ? (
                    <AppText style={styles.creatorSub}>@{trail.creator.username}</AppText>
                  ) : null}
                </View>
              </Pressable>
              {!own ? <FollowButton personId={trail.creator.id} follows={follows} small /> : null}
            </View>
          ) : null}

          <View style={styles.facts}>
            {facts.map((f, i) => (
              <View key={f.label} style={[styles.fact, i > 0 && styles.factLine]}>
                <AppText style={styles.factValue}>{f.value}</AppText>
                <AppText style={styles.factLabel}>{f.label}</AppText>
              </View>
            ))}
          </View>

          {trail.description ? <AppText style={styles.description}>{trail.description}</AppText> : null}
        </View>

        <View style={styles.route}>
          <AppText style={styles.sectionTitle}>The route</AppText>
          {headerKind === 'photos' && hasMap ? (
            <View style={styles.mapBox}>
              <TrailMap stops={trail.stops} routes={routes} style={styles.map} edgePadding={MAP_EDGE} />
            </View>
          ) : null}

          {total === 0 ? <AppText style={styles.empty}>This trail doesn’t have any stops yet.</AppText> : null}
          <TrailStops
            trail={trail}
            photos={photos.photos}
            userId={userId}
            routes={routes}
            live={null}
            onView={setViewed}
            onOpenPhotos={setStopPhotos}
          />

          {trail.betweenStopCrumbs.length > 0 ? (
            <View style={styles.onTheWay}>
              <AppText style={styles.onTheWayTitle}>On the way</AppText>
              {trail.betweenStopCrumbs.map((crumb) => (
                <AppText key={crumb.id} style={styles.crumb}>
                  <AppText style={styles.crumbKind}>{crumb.type === 'see' ? 'See ' : 'Do '}</AppText>
                  {crumb.label}
                </AppText>
              ))}
            </View>
          ) : null}
        </View>

        <View onLayout={(e) => (ratingsY.current = e.nativeEvent.layout.y)}>
          <TrailRatings
            trail={trail}
            userId={userId}
            did={own ? null : { label: finishing ? 'One moment…' : didLabel, busy: finishing, onPress: () => void didThis() }}
            photos={photos.photos}
            photoError={photos.error}
            isMine={photos.isMine}
            onAddPhoto={canAddPhoto ? (source) => void photos.add(null, source) : undefined}
            uploading={photos.uploading === 'trail'}
            onDeletePhoto={(photo) => void photos.remove(photo)}
            onReportPhoto={reportPhoto}
            onReportReview={(review) =>
              signedInThen(() => showContentActions({ target: 'review', id: review.id, person: review.reviewer, onBlocked: onChanged }))
            }
          />
        </View>
      </Animated.ScrollView>

      <View style={[styles.topBar, { paddingTop: insets.top + 6 }]} pointerEvents="box-none">
        <Animated.View style={[styles.topBarFill, { opacity: barOpacity }]} pointerEvents="none" />
        <IconButton icon={ChevronLeft} label="Back" onPress={() => router.back()} />
        <View style={styles.flex} />
        <View style={styles.topRight}>
          {actions.canSave ? (
            <IconButton
              icon={Bookmark}
              label={saved ? 'Saved. Tap to unsave' : 'Save trail'}
              filled={saved}
              disabled={busy}
              onPress={() => {
                tapLight()
                void actions.toggleSave()
              }}
            />
          ) : null}
          {own ? <IconButton icon={Pencil} label="Edit trail" onPress={() => router.push(`/make?id=${trail.id}`)} /> : null}
          {!own ? (
            <IconButton
              icon={MoreHorizontal}
              label="More"
              onPress={() =>
                signedInThen(() =>
                  // Blocking the creator hides this trail, so leave the page.
                  showContentActions({ target: 'trail', id: trail.id, person: trail.creator, onBlocked: () => router.back() }),
                )
              }
            />
          ) : null}
        </View>
      </View>

      <View style={[styles.bottom, { paddingBottom: Math.max(insets.bottom, 12) }]}>
        {errorText ? <AppText style={styles.error}>{errorText}</AppText> : null}
        <View style={styles.buttons}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Share trail"
            onPress={share}
            style={({ pressed }) => [styles.share, pressed && styles.sharePressed]}
          >
            <ShareIcon size={21} strokeWidth={2} color={colors.ink} />
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ disabled: total === 0 }}
            disabled={total === 0}
            onPress={() => {
              tapLight()
              setMapsOpen(true)
            }}
            style={({ pressed }) => [styles.main, pressed && styles.mainPressed, total === 0 && styles.off]}
          >
            <Navigation size={18} strokeWidth={2.5} color={colors.white} fill={colors.white} />
            <AppText style={styles.mainText}>Open in Maps</AppText>
          </Pressable>
        </View>
      </View>

      <OpenInMapsSheet stops={trail.stops} open={mapsOpen} onClose={() => setMapsOpen(false)} />
      <PhotoViewer viewed={viewed} userId={userId} onClose={() => setViewed(null)} />
      <StopPhotosSheet
        placeName={stopPhotos?.placeName ?? null}
        photos={stopPhotos ? photos.photos.filter((p) => p.stopId === stopPhotos.id && p.uploader?.id !== creatorId && !photos.isMine(p)) : []}
        onClose={() => setStopPhotos(null)}
        onReport={reportPhoto}
      />
    </View>
  )
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.white },
  flex: { flex: 1 },
  heroShade: { position: 'absolute', left: 0, right: 0, top: 0, height: 110, backgroundColor: 'rgba(17,15,13,0.18)' },
  dots: { position: 'absolute', left: 0, right: 0, bottom: 14, flexDirection: 'row', justifyContent: 'center', gap: 6 },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.5)' },
  dotOn: { backgroundColor: colors.white },
  head: { paddingHorizontal: 20, paddingTop: 20, gap: 14 },
  ratingLine: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap' },
  ratingLink: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  ratingValue: { fontFamily: fonts.bold, fontSize: text.base, color: colors.ink },
  tags: { fontFamily: fonts.regular, fontSize: text.base, color: colors.ink2 },
  hit: { fontFamily: fonts.regular, fontSize: text.sm, lineHeight: 19, color: colors.ink2, marginTop: -4 },
  hitStop: { fontFamily: fonts.semibold, color: colors.crumbStrong },
  strong: { fontFamily: fonts.semibold, color: colors.ink },
  creator: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  creatorLink: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10 },
  creatorText: { flex: 1, minWidth: 0, gap: 1 },
  creatorName: { fontFamily: fonts.bold, fontSize: text.base, color: colors.ink },
  creatorSub: { fontFamily: fonts.regular, fontSize: text.sm, color: colors.muted },
  facts: {
    flexDirection: 'row',
    paddingVertical: 14,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderColor: colors.line,
  },
  fact: { flex: 1, alignItems: 'center', gap: 2 },
  factLine: { borderLeftWidth: StyleSheet.hairlineWidth, borderLeftColor: colors.line },
  factValue: { fontFamily: fonts.extrabold, fontSize: text.lg, color: colors.ink },
  factLabel: { fontFamily: fonts.regular, fontSize: text.xs, color: colors.muted },
  description: { fontFamily: fonts.regular, fontSize: text.base, lineHeight: 22, color: colors.ink },
  route: { paddingHorizontal: 20, paddingTop: 28, gap: 14 },
  sectionTitle: { fontFamily: fonts.extrabold, fontSize: 20, color: colors.ink, letterSpacing: -0.4 },
  mapBox: { borderRadius: 16, overflow: 'hidden' },
  map: { height: 200 },
  empty: { fontFamily: fonts.regular, fontSize: text.base, color: colors.muted },
  onTheWay: { gap: 4, paddingTop: 6 },
  onTheWayTitle: { fontFamily: fonts.bold, fontSize: text.base, color: colors.ink, marginBottom: 2 },
  crumb: { fontFamily: fonts.regular, fontSize: text.sm, color: colors.ink2, lineHeight: 19 },
  crumbKind: { fontFamily: fonts.semibold, fontSize: text.sm, color: colors.crumbStrong },
  topBar: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    paddingHorizontal: 12,
    paddingBottom: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  topBarFill: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: colors.white,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.line,
  },
  topRight: { flexDirection: 'row', gap: 8 },
  bottom: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: 12, paddingTop: 12, gap: 8, backgroundColor: colors.white },
  buttons: { flexDirection: 'row', gap: 10 },
  share: {
    width: 56,
    height: 56,
    borderRadius: 28,
    borderWidth: 1,
    borderColor: colors.lineStrong,
    backgroundColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sharePressed: { backgroundColor: colors.sand },
  main: {
    flex: 1,
    height: 56,
    borderRadius: 999,
    backgroundColor: colors.ink,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  mainPressed: { backgroundColor: colors.ink2 },
  mainText: { fontFamily: fonts.bold, fontSize: text.lg, color: colors.white },
  off: { opacity: 0.55 },
  error: { color: colors.crumbDeep, fontSize: text.sm, paddingHorizontal: 8 },
})
