/**
 * An itinerary's page, like the canvas board "Itinerary with map" (owner, 2026-12-28): the
 * map runs to the top of the screen (tap it for a full-screen one you can move) with Back,
 * Share and More over it. Then who posted it and Follow in one row, a heading made from its length and
 * neighborhood (outingSentence; nobody writes a title), how many would do it again, and
 * a small line with the day at the left and time, cost and getting around at the right (ItineraryFacts). Then the stops with their photos (ItineraryStops) and
 * who did it (ItineraryPeople), with Remix between them on someone else's, and whose it
 * started from when it's a remix itself (RemixRows). Open in Maps and Save stay at the bottom. Used by /trail/:id.
 */
import { useState } from 'react'
import { Modal, Pressable, ScrollView, Share, StyleSheet, View } from 'react-native'
import { useRouter } from 'expo-router'
import { StatusBar } from 'expo-status-bar'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { ChevronLeft, MoreHorizontal, Pencil, Share as ShareIcon, X, type LucideIcon } from 'lucide-react-native'
import type { TrailDetail, TrailPhoto } from '@breadcrumb/contracts'
import { AppText } from '@/components/AppText'
import { CrumbMark } from '@/components/Logo'
import { Avatar } from '@/components/PersonRow'
import { mappableStops, TrailMap } from '@/components/TrailMap'
import { firstName } from '@/features/explore/HomePost'
import { FollowButton } from '@/features/people/FollowButton'
import { useFollowing } from '@/features/people/useFollowing'
import { showContentActions } from '@/features/reports/contentActions'
import { useSavedPlaces } from '@/features/saved/useSavedPlaces'
import { api } from '@/lib/api'
import { config } from '@/lib/config'
import { tapLight, tapSuccess } from '@/lib/haptics'
import { useSession } from '@/lib/session'
import { dayLabel, outingLabel, outingSentence } from '@/lib/trailFormat'
import { useStopRoutes } from '@/lib/travelRoutes'
import { wouldAgainCrumbs, wouldAgainLabel } from '@/lib/verdict'
import { colors, display, floatShadow, fonts } from '@/theme/tokens'
import { ItineraryFacts } from './ItineraryFacts'
import { ItineraryPeople } from './ItineraryPeople'
import { ItineraryStops } from './ItineraryStops'
import { OpenInMapsSheet } from './OpenInMapsSheet'
import { displayName, PhotoViewer, type ViewedPhotos } from './PhotoViewer'
import { RemixCredit, RemixRow } from './RemixRows'
import { StopPhoto } from './StopPhoto'
import { useTrailActions } from './useTrailActions'
import { useTrailPhotos } from './useTrailPhotos'

const MAP_HEIGHT = 372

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
  const photos = useTrailPhotos(trail.id)
  const actions = useTrailActions(trail.id)
  const follows = useFollowing()
  const routes = useStopRoutes(trail.stops)

  const savedPlaces = useSavedPlaces()
  const [viewed, setViewed] = useState<ViewedPhotos | null>(null)
  const [mapsOpen, setMapsOpen] = useState(false)
  const [bigMap, setBigMap] = useState(false)
  const [finishing, setFinishing] = useState(false)
  const [error, setError] = useState<string | null>(null)

  /** Scrolled past the map: the status bar and buttons get a white backing (no line, owner). */
  const [pastMap, setPastMap] = useState(false)

  const creator = trail.creator
  const own = creator !== null && creator.id === userId
  const status = actions.status
  const total = trail.stops.length
  const hasMap = mappableStops(trail.stops).length > 0
  const backing = insets.top + 6 + 44 + 8
  const headerEnd = hasMap ? MAP_HEIGHT - backing : 0
  const stopName = (id: string | null) => trail.stops.find((s) => s.id === id)?.placeName ?? null
  // The API's rule: the creator, or anyone who saved, started or finished it.
  const canAddPhoto = own || status === 'saved' || status === 'in_progress' || status === 'completed'
  /** Photos added to the itinerary as a whole rather than at a stop. */
  const loose = photos.photos.filter((p) => stopName(p.stopId) === null)

  const heading = creator
    ? outingSentence(own ? 'You' : firstName(creator), trail.estimatedMinutes, trail.neighborhood, total)
    : outingLabel(trail.estimatedMinutes, trail.neighborhood, total)
  const again = wouldAgainLabel(trail.rating)
  const count = trail.rating.count
  const social = again ?? (count > 0 ? `${count} ${count === 1 ? 'person' : 'people'} did this` : null)

  /** Reporting needs an account: signed out, it opens Log in instead. */
  const signedInThen = (action: () => void) => (userId ? action() : router.push('/sign-in'))
  const reportPhoto = (photo: TrailPhoto) =>
    signedInThen(() =>
      showContentActions({
        target: 'photo',
        id: photo.id,
        person: photo.uploader,
        onBlocked: () => {
          setViewed(null)
          onChanged()
          photos.reload()
        },
      }),
    )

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
  const saveLabel = status === 'in_progress' ? 'Started' : status === 'completed' ? 'Done' : status === 'saved' ? 'Saved' : 'Save'
  const errorText = error ?? actions.error ?? photos.error

  return (
    <View style={styles.screen}>
      <StatusBar style="dark" />
      <ScrollView
        bounces={false}
        scrollEventThrottle={32}
        onScroll={(e) => setPastMap(e.nativeEvent.contentOffset.y > headerEnd)}
        contentContainerStyle={{ paddingBottom: 116 + insets.bottom }}>
        {hasMap ? (
          <Pressable accessibilityRole="button" accessibilityLabel="Open the map full screen" onPress={() => setBigMap(true)}>
            <View pointerEvents="none">
              <TrailMap
                stops={trail.stops}
                routes={routes}
                interactive={false}
                style={styles.map}
                // MapKit adds the status bar's height itself.
                edgePadding={{ top: 108, right: 70, bottom: 80, left: 70 }}
              />
            </View>
          </Pressable>
        ) : (
          <View style={{ height: insets.top + 60 }} />
        )}

        <View style={styles.head}>
          <View style={styles.who}>
            {creator ? (
              <Pressable accessibilityRole="link" accessibilityLabel={`${own ? 'Your' : `${firstName(creator)}’s`} profile`} onPress={() => router.push(own ? '/me' : `/person/${creator.id}`)}>
                <Avatar person={creator} size={44} />
              </Pressable>
            ) : null}
            <AppText style={styles.username} numberOfLines={1}>
              {creator ? (creator.username ? `@${creator.username}` : displayName(creator)) : ''}
            </AppText>
            {creator && !own ? <FollowButton personId={creator.id} follows={follows} small /> : null}
          </View>
          <AppText style={styles.heading} accessibilityRole="header">
            {heading}
          </AppText>
          {trail.remixedFrom ? <RemixCredit source={trail.remixedFrom} userId={userId} /> : null}
          {social ? (
            <View style={styles.socialRow}>
              <CrumbMark size={20} filled={wouldAgainCrumbs(trail.rating)} />
              <AppText style={styles.social}>{social}</AppText>
            </View>
          ) : null}
          <View style={styles.factsRow}>
            <AppText style={styles.day}>{dayLabel(trail.createdAt)}</AppText>
            <ItineraryFacts trail={trail} routes={routes} />
          </View>
        </View>
        {trail.description ? <AppText style={styles.description}>{trail.description}</AppText> : null}

        {total === 0 ? <AppText style={styles.empty}>This itinerary doesn’t have any stops yet.</AppText> : null}
        <ItineraryStops
          trail={trail}
          routes={routes}
          photos={photos.photos}
          hit={hit}
          canAdd={canAddPhoto}
          uploading={photos.uploading}
          isSaved={(stop) => savedPlaces.find({ name: stop.placeName, latitude: stop.latitude, longitude: stop.longitude }) !== null}
          onToggleSave={(stop) => void savedPlaces.toggle({ name: stop.placeName, address: stop.address, latitude: stop.latitude, longitude: stop.longitude })}
          onAdd={(stop, source) => void photos.add(stop, source)}
          onView={setViewed}
        />

        {trail.betweenStopCrumbs.length > 0 ? (
          <View style={styles.extra}>
            <AppText style={styles.extraTitle}>On the way</AppText>
            {trail.betweenStopCrumbs.map((crumb) => (
              <AppText key={crumb.id} style={styles.extraText}>
                {crumb.label}
              </AppText>
            ))}
          </View>
        ) : null}

        {loose.length > 0 ? (
          <View style={[styles.extra, styles.extraRow]}>
            <AppText style={[styles.extraTitle, styles.flex]}>More photos</AppText>
            <StopPhoto photos={loose} place="this itinerary" onOpen={() => setViewed({ photos: loose, index: 0 })} />
          </View>
        ) : null}

        {!own && trail.status === 'published' && total > 0 ? (
          <RemixRow
            onPress={() => {
              tapLight()
              signedInThen(() => router.push(`/make?remix=${trail.id}`))
            }}
          />
        ) : null}

        <ItineraryPeople
          trail={trail}
          userId={userId}
          photos={photos.photos}
          did={own ? null : { label: finishing ? 'One moment…' : didLabel, busy: finishing, onPress: () => void didThis() }}
          onView={setViewed}
          onReport={(review) =>
            signedInThen(() => showContentActions({ target: 'review', id: review.id, person: review.reviewer, onBlocked: onChanged }))
          }
        />
      </ScrollView>

      {pastMap ? <View style={[styles.backing, { height: backing }]} /> : null}
      <View style={[styles.topBar, { top: insets.top + 6 }]} pointerEvents="box-none">
        <FloatButton icon={ChevronLeft} label="Back" onPress={() => router.back()} />
        <View style={styles.flex} pointerEvents="none" />
        <FloatButton icon={ShareIcon} label="Share itinerary" onPress={share} />
        {own ? (
          <FloatButton icon={Pencil} label="Edit itinerary" onPress={() => router.push(`/make?id=${trail.id}`)} />
        ) : (
          <FloatButton
            icon={MoreHorizontal}
            label="More"
            onPress={() =>
              signedInThen(() =>
                // Blocking the creator hides this itinerary, so leave the page.
                showContentActions({ target: 'trail', id: trail.id, person: creator, onBlocked: () => router.back() }),
              )
            }
          />
        )}
      </View>

      <View style={[styles.bar, { paddingBottom: Math.max(insets.bottom, 12) }]}>
        {errorText ? <AppText style={styles.error}>{errorText}</AppText> : null}
        <View style={styles.buttons}>
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ disabled: total === 0 }}
            disabled={total === 0}
            onPress={() => {
              tapLight()
              setMapsOpen(true)
            }}
            style={({ pressed }) => [styles.maps, (pressed || total === 0) && styles.pressed]}
          >
            <AppText style={styles.mapsText}>Open in Maps</AppText>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ selected: status === 'saved', disabled: !actions.canSave }}
            disabled={!actions.canSave || actions.statusLoading || actions.busy !== null}
            onPress={() => {
              tapLight()
              void actions.toggleSave()
            }}
            style={({ pressed }) => [styles.save, pressed && styles.pressed]}
          >
            <AppText style={styles.saveText}>{saveLabel}</AppText>
          </Pressable>
        </View>
      </View>

      <Modal visible={bigMap} animationType="slide" onRequestClose={() => setBigMap(false)}>
        <TrailMap stops={trail.stops} routes={routes} showsUser style={styles.flex} edgePadding={{ top: 100, right: 70, bottom: 90, left: 70 }} />
        <View style={[styles.topBar, { top: insets.top + 6 }]} pointerEvents="box-none">
          <FloatButton icon={X} label="Close the map" onPress={() => setBigMap(false)} />
        </View>
      </Modal>
      <OpenInMapsSheet stops={trail.stops} open={mapsOpen} onClose={() => setMapsOpen(false)} />
      <PhotoViewer
        viewed={viewed}
        userId={userId}
        placeOf={(photo) => stopName(photo.stopId)}
        onClose={() => setViewed(null)}
        onDelete={(photo) => void photos.remove(photo)}
        onReport={reportPhoto}
      />
    </View>
  )
}

/** The board's rounded-square button floating over the map. */
function FloatButton({ icon: Icon, label, onPress }: { icon: LucideIcon; label: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={({ pressed }) => [styles.float, pressed && styles.floatPressed]}>
      <Icon size={21} strokeWidth={2} color={colors.ink} />
    </Pressable>
  )
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.white },
  flex: { flex: 1 },
  map: { height: MAP_HEIGHT },
  head: { paddingHorizontal: 20, paddingTop: 16, paddingBottom: 18 },
  who: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 12 },
  heading: { fontFamily: display.semibold, fontSize: 23, lineHeight: 28, letterSpacing: display.tracking(23), color: colors.ink },
  username: { flex: 1, fontFamily: fonts.semibold, fontSize: 16, lineHeight: 21, color: colors.ink },
  factsRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, marginTop: 10 },
  day: { fontFamily: fonts.regular, fontSize: 14, lineHeight: 19, color: colors.ink2 },
  socialRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 10 },
  social: { flex: 1, fontFamily: fonts.regular, fontSize: 15, lineHeight: 20, color: colors.ink2 },
  description: { fontFamily: fonts.regular, fontSize: 16, lineHeight: 22, color: colors.ink, paddingHorizontal: 20, paddingBottom: 18 },
  empty: { fontFamily: fonts.regular, fontSize: 15, color: colors.muted, paddingHorizontal: 20, paddingBottom: 18 },
  extra: { marginHorizontal: 20, paddingVertical: 18, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.lineStrong },
  extraRow: { flexDirection: 'row', gap: 14 },
  extraTitle: { fontFamily: fonts.semibold, fontSize: 15, lineHeight: 20, color: colors.ink },
  extraText: { fontFamily: fonts.regular, fontSize: 16, lineHeight: 22, color: colors.ink, marginTop: 6 },
  backing: { position: 'absolute', top: 0, left: 0, right: 0, backgroundColor: colors.white },
  topBar: { position: 'absolute', left: 16, right: 16, flexDirection: 'row', gap: 8 },
  float: { width: 44, height: 44, borderRadius: 12, backgroundColor: colors.white, alignItems: 'center', justifyContent: 'center', ...floatShadow },
  floatPressed: { backgroundColor: colors.sand },
  bar: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    gap: 8,
    paddingTop: 12,
    paddingHorizontal: 20,
    backgroundColor: colors.white,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.line,
  },
  buttons: { flexDirection: 'row', gap: 10 },
  maps: { flex: 1.6, height: 52, borderRadius: 26, backgroundColor: colors.crumbStrong, alignItems: 'center', justifyContent: 'center' },
  mapsText: { fontFamily: fonts.semibold, fontSize: 17, color: colors.white },
  save: { flex: 1, height: 52, borderRadius: 26, borderWidth: 1.5, borderColor: colors.ink, alignItems: 'center', justifyContent: 'center' },
  saveText: { fontFamily: fonts.semibold, fontSize: 17, color: colors.ink },
  pressed: { opacity: 0.7 },
  error: { fontFamily: fonts.regular, fontSize: 14, color: colors.crumbDeep },
})
