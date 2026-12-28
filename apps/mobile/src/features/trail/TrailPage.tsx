/**
 * An itinerary's page (owner, 2026-12-28). Who posted it, with Follow, comes first.
 * There's no title to write: the heading is made
 * from its length and neighborhood ("A couple of hours around Back Bay", outingLabel), with
 * the facts in one line. Then the map with stops 1…N, the same stops as a numbered list
 * (TrailStops), and at the bottom how the people who did it rated it and everyone's photos
 * (TrailRatings). Share and Open in Maps stay at the bottom of the screen. Used by /trail/:id.
 */
import { useState } from 'react'
import { Pressable, ScrollView, Share, StyleSheet, View } from 'react-native'
import { useRouter } from 'expo-router'
import { StatusBar } from 'expo-status-bar'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Bookmark, ChevronLeft, MoreHorizontal, Navigation, Pencil, Share as ShareIcon } from 'lucide-react-native'
import type { TrailDetail, TrailPhoto, TrailStop } from '@breadcrumb/contracts'
import { AppText } from '@/components/AppText'
import { IconButton } from '@/components/IconButton'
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
import { categoryLabel, dayLabel, formatCost, formatMinutes, outingLabel, stopCount } from '@/lib/trailFormat'
import { colors, fonts, text } from '@/theme/tokens'
import { OpenInMapsSheet } from './OpenInMapsSheet'
import { displayName, PhotoViewer, StopPhotosSheet, type ViewedPhoto } from './PhotoViewer'
import { TrailRatings } from './TrailRatings'
import { TrailStops } from './TrailStops'
import { useTrailActions } from './useTrailActions'
import { useTrailPhotos } from './useTrailPhotos'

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

export function TrailPage({
  trail,
  hit,
  onChanged,
}: {
  trail: TrailDetail
  /** From Home or Search: a stop that's also on an itinerary you saved. */
  hit: { stop: string; list: string } | null
  onChanged: () => void
}) {
  const insets = useSafeAreaInsets()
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

  const hasMap = mappableStops(trail.stops).length > 0
  const stopName = (id: string | null) => trail.stops.find((s) => s.id === id)?.placeName ?? null
  const status = actions.status
  const saved = status === 'saved'
  const busy = actions.statusLoading || actions.busy !== null
  const canAddPhoto = status === 'saved' || status === 'in_progress' || status === 'completed'
  const total = trail.stops.length

  const miles = walkMiles(trail, routes)
  const facts = [
    categoryLabel(trail.category, trail.customCategory),
    stopCount(total),
    trail.estimatedMinutes !== null ? formatMinutes(trail.estimatedMinutes) : null,
    trail.estimatedCost !== null ? formatCost(trail.estimatedCost) : null,
    miles ? `${miles} walk` : null,
  ].filter((f) => f !== null)

  /** Height of the top bar (back, save, more); the page starts under it. */
  const barHeight = insets.top + 6 + 44 + 8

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
      <StatusBar style="dark" />
      <ScrollView style={{ marginTop: barHeight }} contentContainerStyle={{ paddingBottom: 130 + insets.bottom }}>
        <View style={styles.head}>
          {trail.creator ? (
            <View style={styles.creator}>
              <Pressable accessibilityRole="link" onPress={() => router.push(`/person/${trail.creator!.id}`)} style={styles.creatorLink}>
                <Avatar person={trail.creator} size={40} />
                <View style={styles.creatorText}>
                  <AppText style={styles.creatorName} numberOfLines={1}>
                    {own ? 'You' : displayName(trail.creator)}
                  </AppText>
                  <AppText style={styles.creatorSub}>{dayLabel(trail.createdAt)}</AppText>
                </View>
              </Pressable>
              {!own ? <FollowButton personId={trail.creator.id} follows={follows} small /> : null}
            </View>
          ) : null}
          <AppText style={styles.heading} accessibilityRole="header">
            {outingLabel(trail.estimatedMinutes, trail.neighborhood, total)}
          </AppText>
          <AppText style={styles.facts}>{facts.join(' · ')}</AppText>
          {hit ? (
            <AppText style={styles.hit}>
              Includes <AppText style={styles.hitStop}>{hit.stop}</AppText>, on your saved itinerary{' '}
              <AppText style={styles.strong}>{hit.list}</AppText>
            </AppText>
          ) : null}

          {trail.description ? <AppText style={styles.description}>{trail.description}</AppText> : null}
        </View>

        <View style={styles.route}>
          {hasMap ? (
            <View style={styles.mapBox}>
              <TrailMap stops={trail.stops} routes={routes} style={styles.map} edgePadding={MAP_EDGE} />
            </View>
          ) : null}

          {total === 0 ? <AppText style={styles.empty}>This itinerary doesn’t have any stops yet.</AppText> : null}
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

        <View>
          <TrailRatings
            trail={trail}
            userId={userId}
            did={own ? null : { label: finishing ? 'One moment…' : didLabel, busy: finishing, onPress: () => void didThis() }}
            photos={photos.photos}
            photoError={photos.error}
            isMine={photos.isMine}
            onViewPhoto={(photo) => setViewed({ photo, where: stopName(photo.stopId) })}
            onAddPhoto={canAddPhoto ? (source) => void photos.add(null, source) : undefined}
            uploading={photos.uploading === 'trail'}
            onDeletePhoto={(photo) => void photos.remove(photo)}
            onReportPhoto={reportPhoto}
            onReportReview={(review) =>
              signedInThen(() => showContentActions({ target: 'review', id: review.id, person: review.reviewer, onBlocked: onChanged }))
            }
          />
        </View>
      </ScrollView>

      <View style={[styles.topBar, { paddingTop: insets.top + 6 }]}>
        <IconButton icon={ChevronLeft} label="Back" onPress={() => router.back()} />
        <View style={styles.flex} />
        <View style={styles.topRight}>
          {actions.canSave ? (
            <IconButton
              icon={Bookmark}
              label={saved ? 'Saved. Tap to unsave' : 'Save itinerary'}
              filled={saved}
              disabled={busy}
              onPress={() => {
                tapLight()
                void actions.toggleSave()
              }}
            />
          ) : null}
          {own ? <IconButton icon={Pencil} label="Edit itinerary" onPress={() => router.push(`/make?id=${trail.id}`)} /> : null}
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
            accessibilityLabel="Share itinerary"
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
        photos={stopPhotos ? photos.photos.filter((p) => p.stopId === stopPhotos.id && p.uploader?.id !== trail.creator?.id && !photos.isMine(p)) : []}
        onClose={() => setStopPhotos(null)}
        onReport={reportPhoto}
      />
    </View>
  )
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.white },
  flex: { flex: 1 },
  head: { paddingHorizontal: 20, paddingTop: 16, gap: 8 },
  creator: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 8 },
  creatorLink: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10 },
  creatorText: { flex: 1, minWidth: 0, gap: 1 },
  creatorName: { fontFamily: fonts.bold, fontSize: text.base, color: colors.ink },
  creatorSub: { fontFamily: fonts.regular, fontSize: text.sm, color: colors.muted },
  heading: { fontFamily: fonts.extrabold, fontSize: 28, lineHeight: 33, letterSpacing: -0.8, color: colors.ink },
  facts: { fontFamily: fonts.regular, fontSize: text.base, lineHeight: 21, color: colors.ink2 },
  hit: { fontFamily: fonts.regular, fontSize: text.sm, lineHeight: 19, color: colors.ink2 },
  hitStop: { fontFamily: fonts.semibold, color: colors.crumbStrong },
  strong: { fontFamily: fonts.semibold, color: colors.ink },
  description: { fontFamily: fonts.regular, fontSize: text.base, lineHeight: 22, color: colors.ink },
  route: { paddingHorizontal: 20, paddingTop: 18, gap: 14 },
  mapBox: { borderRadius: 16, overflow: 'hidden' },
  map: { height: 260 },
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
