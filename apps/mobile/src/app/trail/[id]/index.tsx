/**
 * A trail's page (Trail page prototype board, "live in place"), full screen above the
 * tabs. Photos from the trail swipe across the top (else the real map), then the title,
 * rating, creator with Follow, cost · time · stops · walk, the route (map and stops, see
 * TrailStops) and Ratings. Start trail turns the same page live: the stops show what's
 * done and next, and a card at the bottom has the timer, Pause, Skip stop, Photo (checks
 * the next stop off) and Finish, which leads to "You did it" and rating (TrailFinished).
 * Done stops and the timer stay on this phone (useTrailRun). Reloads when shown again.
 */
import { useCallback, useEffect, useRef, useState, type ComponentRef, type ReactNode } from 'react'
import { ActivityIndicator, Alert, Animated, Image, Pressable, ScrollView, Share, StyleSheet, useWindowDimensions, View } from 'react-native'
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router'
import { StatusBar } from 'expo-status-bar'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Bookmark, ChevronLeft, MoreHorizontal, Pencil, Play, Share as ShareIcon, Star } from 'lucide-react-native'
import type { TrailDetail, TrailPhoto, TrailStop } from '@breadcrumb/contracts'
import { AppText } from '@/components/AppText'
import { Button } from '@/components/Button'
import { IconButton } from '@/components/IconButton'
import { Avatar } from '@/components/PersonRow'
import { choosePhotoSource } from '@/components/PhotoStrip'
import { StateView } from '@/components/StateView'
import { mappableStops, TrailMap } from '@/components/TrailMap'
import { FollowButton } from '@/features/people/FollowButton'
import { useFollowing } from '@/features/people/useFollowing'
import { showContentActions } from '@/features/reports/contentActions'
import { LiveBar } from '@/features/trail/LiveBar'
import { displayName, PhotoViewer, StopPhotosSheet, type ViewedPhoto } from '@/features/trail/PhotoViewer'
import { TrailFinished, type FinishedRun } from '@/features/trail/TrailFinished'
import { TrailRatings } from '@/features/trail/TrailRatings'
import { CrumbCheck, TrailStops } from '@/features/trail/TrailStops'
import { useTrailActions } from '@/features/trail/useTrailActions'
import { useTrailPhotos } from '@/features/trail/useTrailPhotos'
import { useTrailRun } from '@/features/trail/useTrailRun'
import { api } from '@/lib/api'
import { config } from '@/lib/config'
import { tapLight, tapSuccess } from '@/lib/haptics'
import { useSession } from '@/lib/session'
import { routedMode, useStopRoutes, type TravelRoute } from '@/lib/travelRoutes'
import { categoryLabel, formatCost, formatMinutes } from '@/lib/trailFormat'
import { colors, fonts, text } from '@/theme/tokens'

type State =
  | { status: 'loading' }
  | { status: 'ready'; trail: TrailDetail }
  | { status: 'missing' }
  | { status: 'error' }

async function fetchTrail(id: string): Promise<State> {
  if (!api) return { status: 'error' }
  try {
    const trail = await api.getTrail(id)
    return trail ? { status: 'ready', trail } : { status: 'missing' }
  } catch {
    return { status: 'error' }
  }
}

/** Height of the photo header. */
const HERO = 380
/** Most photos in the header. */
const HERO_PHOTOS = 6

export default function TrailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const [state, setState] = useState<{ id: string; value: State } | null>(null)

  // Reloaded whenever the page comes back into view, so a review you just posted shows up.
  useFocusEffect(
    useCallback(() => {
      let cancelled = false
      fetchTrail(id).then((value) => {
        if (cancelled) return
        // A failed refresh keeps the trail already on screen.
        setState((prev) => (prev?.id === id && prev.value.status === 'ready' && value.status === 'error' ? prev : { id, value }))
      })
      return () => {
        cancelled = true
      }
    }, [id]),
  )

  /** Loads the trail again now (after blocking someone, their review or photo goes). */
  const reload = () => void fetchTrail(id).then((value) => setState({ id, value }))

  const current = state?.id === id ? state.value : { status: 'loading' as const }
  if (current.status === 'ready') return <TrailPage trail={current.trail} onChanged={reload} />
  return (
    <Plain>
      {current.status === 'loading' ? (
        <StateView kind="loading" />
      ) : current.status === 'missing' ? (
        <StateView kind="message" title="Trail not found" body="It may have been removed, or it isn’t shared with you." />
      ) : (
        <StateView
          kind="message"
          title="Couldn’t load this trail"
          body="Check your connection and try again."
          action={{ label: 'Try again', onPress: reload }}
        />
      )}
    </Plain>
  )
}

/** Loading and error states, with a round back button. */
function Plain({ children }: { children: ReactNode }) {
  const insets = useSafeAreaInsets()
  const router = useRouter()
  return (
    <View style={styles.screen}>
      {children}
      <View style={[styles.topRow, { top: insets.top + 6 }]}>
        <IconButton icon={ChevronLeft} label="Back" onPress={() => router.back()} />
      </View>
    </View>
  )
}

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

function TrailPage({ trail, onChanged }: { trail: TrailDetail; onChanged: () => void }) {
  const insets = useSafeAreaInsets()
  const { width } = useWindowDimensions()
  const router = useRouter()
  const userId = useSession().session?.user.id ?? null
  const photos = useTrailPhotos(trail.id, userId)
  const actions = useTrailActions(trail.id)
  const follows = useFollowing()
  const routes = useStopRoutes(trail.stops)
  const live = actions.status === 'in_progress'
  const run = useTrailRun(trail, userId, live)
  const own = trail.creator?.id === userId

  const [finished, setFinished] = useState<FinishedRun | null>(null)
  const [viewed, setViewed] = useState<ViewedPhoto | null>(null)
  const [stopPhotos, setStopPhotos] = useState<TrailStop | null>(null)
  const [toast, setToast] = useState<{ image: string | null; title: string; sub: string } | null>(null)
  const [heroIndex, setHeroIndex] = useState(0)
  const [scrolled, setScrolled] = useState(false)
  const [madeCount, setMadeCount] = useState<number | null>(null)

  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null)
  const [scrollY] = useState(() => new Animated.Value(0))
  const routeY = useRef(0)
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

  useEffect(() => {
    if (!toast) return
    const timer = setTimeout(() => setToast(null), 2800)
    return () => clearTimeout(timer)
  }, [toast])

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
  const saved = actions.status === 'saved'
  const busy = actions.statusLoading || actions.busy !== null
  const canAddPhoto = actions.status === 'saved' || actions.status === 'in_progress' || actions.status === 'completed'

  const total = trail.stops.length
  const doneCount = trail.stops.filter((s) => s.id in run.done).length
  const left = trail.stops.filter((s) => !(s.id in run.done) && !run.skipped.includes(s.id)).length
  const nextStop = run.next >= 0 ? trail.stops[run.next]! : null
  const myPhotos = photos.photos.filter((p) => photos.isMine(p))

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

  // The bar at the top turns solid, with the title, once the header has scrolled away.
  const barFrom = headerHeight - insets.top - 110
  const barOpacity = scrollY.interpolate({ inputRange: [barFrom, barFrom + 60], outputRange: [0, 1], extrapolate: 'clamp' })

  async function start() {
    if (!(await actions.start())) return
    tapLight()
    run.begin()
    scrollRef.current?.scrollTo({ y: Math.max(0, routeY.current - insets.top - 70), animated: true })
  }

  function share() {
    const link = `${config.websiteUrl}/trails/${trail.id}`
    void Share.share({ message: `${trail.title} on Breadcrumb: ${link}`, url: link })
  }

  function checkOff(stop: TrailStop) {
    tapSuccess()
    run.checkOff(stop.id)
  }

  function photoAtNext() {
    if (!nextStop) return
    const stop = nextStop
    choosePhotoSource(async (source) => {
      const photo = await photos.add(stop, source)
      if (!photo) return
      const first = !(stop.id in run.done)
      run.checkOff(stop.id)
      tapSuccess()
      setToast({ image: photo.url, title: `Photo added to ${stop.placeName}`, sub: first ? 'Stop checked off' : 'Saved to this stop' })
    }, `Photo at ${stop.placeName}`)
  }

  async function finishNow() {
    const snapshot: FinishedRun = { done: run.done, skipped: run.skipped, elapsedMs: run.elapsed(), crumbsDone: run.ticked.size }
    if (await run.finish()) {
      tapSuccess()
      actions.markFinished()
      setFinished(snapshot)
    }
  }

  function finish() {
    if (left === 0) return void finishNow()
    Alert.alert(
      `Finish with ${doneCount} of ${total} ${total === 1 ? 'stop' : 'stops'}?`,
      'Stops you haven’t checked off show as skipped. You can still rate the trail.',
      [
        { text: 'Keep going', style: 'cancel' },
        { text: 'Finish anyway', onPress: () => void finishNow() },
      ],
    )
  }

  if (finished) {
    return (
      <>
        <StatusBar style="dark" />
        <TrailFinished
          trail={trail}
          run={finished}
          myPhotos={myPhotos}
          own={own}
          onView={setViewed}
          onDone={() => router.navigate('/saved')}
        />
        <PhotoViewer viewed={viewed} userId={userId} onClose={() => setViewed(null)} />
      </>
    )
  }

  const errorText = actions.error ?? run.error ?? (live ? photos.error : null)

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
        contentContainerStyle={{ paddingBottom: (live ? 220 : 130) + insets.bottom }}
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
          <TrailMap
            stops={trail.stops}
            routes={routes}
            current={live ? Math.max(0, run.next) : undefined}
            showsUser={live}
            style={{ height: headerHeight }}
          />
        ) : (
          <View style={{ height: headerHeight }} />
        )}

        <View style={styles.head}>
          <AppText style={styles.title}>{trail.title}</AppText>
          <View style={styles.ratingLine}>
            {trail.rating.average !== null ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Rated ${trail.rating.average.toFixed(1)} from ${trail.rating.count} ratings. Show ratings`}
                onPress={() => scrollRef.current?.scrollTo({ y: ratingsY.current - insets.top - 60, animated: true })}
                style={styles.ratingLink}
              >
                <Star size={14} strokeWidth={2} color={colors.ink} fill={colors.ink} />
                <AppText style={styles.ratingValue}>{trail.rating.average.toFixed(1)}</AppText>
                <AppText style={styles.ratingCount}>
                  {trail.rating.count} {trail.rating.count === 1 ? 'rating' : 'ratings'}
                </AppText>
              </Pressable>
            ) : (
              <AppText style={styles.tags}>No ratings yet</AppText>
            )}
            {tags.length ? <AppText style={styles.tags}> · {tags.join(' · ')}</AppText> : null}
          </View>

          {trail.creator ? (
            <View style={styles.creator}>
              <Pressable
                accessibilityRole="link"
                onPress={() => router.push(`/person/${trail.creator!.id}`)}
                style={styles.creatorLink}
              >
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

        <View style={styles.route} onLayout={(e) => (routeY.current = e.nativeEvent.layout.y)}>
          {live ? (
            <View style={styles.liveHead}>
              <AppText style={styles.liveTitle}>
                {left === 0
                  ? doneCount === total
                    ? `All ${total} ${total === 1 ? 'stop' : 'stops'} done`
                    : 'No stops left'
                  : left === 1
                    ? '1 stop to go'
                    : `${left} stops to go`}
              </AppText>
              <View style={styles.segments}>
                {trail.stops.map((s) => (
                  <View key={s.id} style={[styles.segment, s.id in run.done && styles.segmentDone]} />
                ))}
              </View>
              <AppText style={styles.liveCount}>
                <AppText style={styles.liveCountStrong}>{doneCount} done</AppText> · {left} left
              </AppText>
            </View>
          ) : (
            <AppText style={styles.sectionTitle}>The route</AppText>
          )}

          {headerKind === 'photos' && hasMap ? (
            <View style={styles.mapBox}>
              <TrailMap
                stops={trail.stops}
                routes={routes}
                current={live ? Math.max(0, run.next) : undefined}
                showsUser={live}
                style={styles.map}
                edgePadding={MAP_EDGE}
              />
            </View>
          ) : null}

          {total === 0 ? <AppText style={styles.empty}>This trail doesn’t have any stops yet.</AppText> : null}
          <TrailStops
            trail={trail}
            photos={photos.photos}
            userId={userId}
            routes={routes}
            onView={setViewed}
            onOpenPhotos={setStopPhotos}
            live={
              live
                ? {
                    done: run.done,
                    skipped: run.skipped,
                    next: run.next,
                    ticked: run.ticked,
                    onToggleCrumb: (id) => void run.toggleCrumb(id),
                    onCheckOff: checkOff,
                    onReopen: (stop) => run.reopen(stop.id),
                  }
                : null
            }
          />

          {trail.betweenStopCrumbs.length > 0 ? (
            <View style={styles.onTheWay}>
              <AppText style={styles.onTheWayTitle}>On the way</AppText>
              {trail.betweenStopCrumbs.map((crumb) =>
                live ? (
                  <CrumbCheck key={crumb.id} crumb={crumb} done={run.ticked.has(crumb.id)} onPress={() => void run.toggleCrumb(crumb.id)} />
                ) : (
                  <AppText key={crumb.id} style={styles.crumb}>
                    <AppText style={styles.crumbKind}>{crumb.type === 'see' ? 'See ' : 'Do '}</AppText>
                    {crumb.label}
                  </AppText>
                ),
              )}
            </View>
          ) : null}
        </View>

        <View onLayout={(e) => (ratingsY.current = e.nativeEvent.layout.y)}>
          <TrailRatings
            trail={trail}
            userId={userId}
            photos={photos.photos}
            photoError={live ? null : photos.error}
            isMine={photos.isMine}
            onAddPhoto={canAddPhoto && !live ? (source) => void photos.add(null, source) : undefined}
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
        <Animated.Text style={[styles.topTitle, { opacity: barOpacity }]} numberOfLines={1}>
          {trail.title}
        </Animated.Text>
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

      {toast ? (
        <View style={[styles.toast, { bottom: (live ? 190 : 100) + insets.bottom }]} accessibilityLiveRegion="polite" accessibilityRole="alert">
          {toast.image ? <Image source={{ uri: toast.image }} style={styles.toastImage} /> : null}
          <View style={styles.flex}>
            <AppText style={styles.toastTitle} numberOfLines={1}>
              {toast.title}
            </AppText>
            <AppText style={styles.toastSub}>{toast.sub}</AppText>
          </View>
        </View>
      ) : null}

      <View style={[styles.bottom, !live && styles.bottomSolid, { paddingBottom: Math.max(insets.bottom, 12) }]} pointerEvents="box-none">
        {errorText ? <AppText style={styles.error}>{errorText}</AppText> : null}
        {live ? (
          <LiveBar
            label={run.paused ? 'PAUSED' : nextStop ? `NEXT STOP · ${run.next + 1} OF ${total}` : 'ALL DONE'}
            name={nextStop ? nextStop.placeName : 'No stops left'}
            image={
              nextStop
                ? (photos.photos.find((p) => p.stopId === nextStop.id && p.uploader?.id === creatorId)?.url ??
                  photos.photos.find((p) => p.stopId === nextStop.id)?.url ??
                  null)
                : null
            }
            number={nextStop ? run.next + 1 : null}
            paused={run.paused}
            elapsed={run.elapsed}
            canSkip={nextStop !== null}
            ready={left === 0}
            uploading={photos.uploading !== null && photos.uploading !== 'trail'}
            finishing={run.finishing}
            onPause={() => {
              tapLight()
              run.togglePause()
            }}
            onSkip={() => {
              if (!nextStop) return
              tapLight()
              run.skip(nextStop.id)
            }}
            onPhoto={photoAtNext}
            onFinish={finish}
          />
        ) : (
          <View style={styles.buttons}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Share trail"
              onPress={share}
              style={({ pressed }) => [styles.share, pressed && styles.sharePressed]}
            >
              <ShareIcon size={21} strokeWidth={2} color={colors.ink} />
            </Pressable>
            {actions.canRate && !own ? (
              <Button variant="dark" style={styles.main} label="Rate this trail" onPress={() => router.push(`/trail/${trail.id}/rate`)} />
            ) : actions.status === 'completed' && !own ? (
              <Button variant="secondary" style={[styles.main, styles.pill]} label="Edit your review" onPress={() => router.push(`/trail/${trail.id}/rate`)} />
            ) : (
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ disabled: busy || actions.status === 'completed', busy: actions.busy === 'start' }}
                // A finished trail stays finished (the API can't restart it).
                disabled={busy || actions.status === 'completed' || total === 0}
                onPress={() => void start()}
                style={({ pressed }) => [
                  styles.main,
                  styles.start,
                  pressed && styles.startPressed,
                  (busy || actions.status === 'completed' || total === 0) && styles.off,
                ]}
              >
                {actions.busy === 'start' ? (
                  <ActivityIndicator color={colors.white} />
                ) : actions.status !== 'completed' ? (
                  <Play size={18} strokeWidth={2.5} color={colors.white} fill={colors.white} />
                ) : null}
                <AppText style={styles.startText}>{actions.status === 'completed' ? 'You finished this' : 'Start trail'}</AppText>
              </Pressable>
            )}
          </View>
        )}
      </View>

      <PhotoViewer viewed={viewed} userId={userId} onClose={() => setViewed(null)} />
      <StopPhotosSheet
        placeName={stopPhotos?.placeName ?? null}
        photos={
          stopPhotos
            ? photos.photos.filter((p) => p.stopId === stopPhotos.id && p.uploader?.id !== creatorId && !photos.isMine(p))
            : []
        }
        onClose={() => setStopPhotos(null)}
        onReport={reportPhoto}
      />
    </View>
  )
}

/** Room around the pins in the route's map. */
const MAP_EDGE = { top: 40, right: 40, bottom: 40, left: 40 }

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.white },
  flex: { flex: 1 },
  topRow: { position: 'absolute', left: 16, right: 16, flexDirection: 'row' },
  heroShade: { position: 'absolute', left: 0, right: 0, top: 0, height: 110, backgroundColor: 'rgba(17,15,13,0.18)' },
  dots: { position: 'absolute', left: 0, right: 0, bottom: 14, flexDirection: 'row', justifyContent: 'center', gap: 6 },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.5)' },
  dotOn: { backgroundColor: colors.white },
  head: { paddingHorizontal: 20, paddingTop: 20, gap: 14 },
  title: { fontFamily: fonts.extrabold, fontSize: text.xxl, lineHeight: 32, color: colors.ink, letterSpacing: -1 },
  ratingLine: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', marginTop: -6 },
  ratingLink: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  ratingValue: { fontFamily: fonts.bold, fontSize: text.base, color: colors.ink },
  ratingCount: { fontFamily: fonts.regular, fontSize: text.base, color: colors.muted, textDecorationLine: 'underline' },
  tags: { fontFamily: fonts.regular, fontSize: text.base, color: colors.ink2 },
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
  liveHead: { gap: 8 },
  liveTitle: { fontFamily: fonts.extrabold, fontSize: 26, color: colors.ink, letterSpacing: -0.8 },
  segments: { flexDirection: 'row', gap: 4 },
  segment: { flex: 1, height: 6, borderRadius: 3, backgroundColor: colors.line },
  segmentDone: { backgroundColor: colors.crumb },
  liveCount: { fontFamily: fonts.regular, fontSize: text.sm, color: colors.ink2 },
  liveCountStrong: { fontFamily: fonts.extrabold, fontSize: text.sm, color: colors.ink },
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
  topTitle: { flex: 1, textAlign: 'center', fontFamily: fonts.bold, fontSize: text.md, color: colors.ink },
  topRight: { flexDirection: 'row', gap: 8 },
  toast: {
    position: 'absolute',
    left: 20,
    right: 20,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    borderRadius: 16,
    backgroundColor: colors.ink,
  },
  toastImage: { width: 40, height: 40, borderRadius: 10 },
  toastTitle: { fontFamily: fonts.bold, fontSize: 14, color: colors.white },
  toastSub: { fontFamily: fonts.regular, fontSize: text.sm, color: colors.lineStrong },
  bottom: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: 12, paddingTop: 12, gap: 8 },
  bottomSolid: { backgroundColor: colors.white },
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
  main: { flex: 1 },
  pill: { borderRadius: 999, minHeight: 56 },
  start: {
    height: 56,
    borderRadius: 999,
    backgroundColor: colors.ink,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  startPressed: { backgroundColor: colors.ink2 },
  startText: { fontFamily: fonts.bold, fontSize: text.lg, color: colors.white },
  off: { opacity: 0.55 },
  error: { color: colors.crumbDeep, fontSize: text.sm, paddingHorizontal: 8 },
})
