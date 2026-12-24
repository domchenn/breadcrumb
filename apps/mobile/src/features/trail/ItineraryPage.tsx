/**
 * A trail's page (the App board "Itinerary and ratings"): the whole day in one view, no
 * title. Back, Share and More (report, or Edit on your own) at the top; the creator's
 * photo; "Maya went to A, B, then C" (a stop on a trail you saved in orange, passed in by
 * Home as `hit`); the day; how many people did it; then each stop with where it is, the
 * creator's note (else its first crumb) and a photo from that stop. Then "N people did this" with their reviews
 * and "I did this" (finishes the trail if needed, then opens Rate). A bar at the bottom
 * has Open in Maps (Apple or Google, walking, every stop in order) and Save.
 * Used by src/app/trail/[id]/index.tsx.
 */
import { Fragment, useState } from 'react'
import { Image, Linking, Modal, Pressable, ScrollView, Share, StyleSheet, View } from 'react-native'
import { useRouter } from 'expo-router'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { ChevronLeft, MoreHorizontal, Pencil, Share as ShareIcon } from 'lucide-react-native'
import type { TrailDetail, TrailPhoto, TrailReview, TrailStop } from '@breadcrumb/contracts'
import { AppText } from '@/components/AppText'
import { CrumbMark } from '@/components/Logo'
import { Avatar } from '@/components/PersonRow'
import { firstName } from '@/features/explore/HomePost'
import { verdictOf, wouldAgainCrumbs, wouldAgainLabel } from '@/lib/verdict'
import { showContentActions } from '@/features/reports/contentActions'
import { PhotoViewer, type ViewedPhoto } from '@/features/trail/PhotoViewer'
import { useTrailActions } from '@/features/trail/useTrailActions'
import { useTrailPhotos } from '@/features/trail/useTrailPhotos'
import { api } from '@/lib/api'
import { config } from '@/lib/config'
import { tapLight, tapSuccess } from '@/lib/haptics'
import { useSession } from '@/lib/session'
import { dayLabel } from '@/lib/trailFormat'
import { colors, display, system } from '@/theme/tokens'

/** "70 Charles St, Boston, MA 02114" → "Charles St": the street, as the board's "Charles Street". */
function streetOf(address: string | null): string | null {
  const first = address?.split(',')[0]?.trim()
  return first ? first.replace(/^\d+[a-z]?\s+/i, '') : null
}

/** A stop for a maps link: its coordinates when known, else its name and address. */
function mapsPoint(stop: TrailStop): string {
  if (stop.latitude !== null && stop.longitude !== null) return `${stop.latitude},${stop.longitude}`
  return [stop.placeName, stop.address].filter(Boolean).join(', ')
}

/** Walking directions through every stop in order, from where you are. */
function mapsLinks(stops: TrailStop[]): { apple: string; google: string } | null {
  if (stops.length === 0) return null
  const points = stops.map(mapsPoint)
  const destination = encodeURIComponent(points[points.length - 1]!)
  const via = points.slice(0, -1)
  const apple = `https://maps.apple.com/directions?mode=walking&destination=${destination}${via.map((p) => `&waypoint=${encodeURIComponent(p)}`).join('')}`
  const google = `https://www.google.com/maps/dir/?api=1&travelmode=walking&destination=${destination}${via.length ? `&waypoints=${encodeURIComponent(via.join('|'))}` : ''}`
  return { apple, google }
}

/** The photo for a stop: the creator's first, else anyone's. */
function stopPhoto(stop: TrailStop, photos: TrailPhoto[], creatorId: string | null): TrailPhoto | null {
  const here = photos.filter((p) => p.stopId === stop.id)
  return here.find((p) => p.uploader?.id === creatorId) ?? here[0] ?? null
}

const people = (n: number) => `${n} ${n === 1 ? 'person' : 'people'}`

export function ItineraryPage({ trail, hit, onChanged }: { trail: TrailDetail; hit: { stop: string; list: string } | null; onChanged: () => void }) {
  const insets = useSafeAreaInsets()
  const router = useRouter()
  const userId = useSession().session?.user.id ?? null
  const photos = useTrailPhotos(trail.id, userId)
  const actions = useTrailActions(trail.id)
  const [viewed, setViewed] = useState<ViewedPhoto | null>(null)
  const [mapsOpen, setMapsOpen] = useState(false)
  const [finishing, setFinishing] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const creator = trail.creator
  const creatorId = creator?.id ?? null
  const own = creatorId !== null && creatorId === userId
  const who = own ? 'You' : creator ? firstName(creator) : null
  const names = trail.stops.map((s) => s.placeName)
  const links = mapsLinks(trail.stops)
  const status = actions.status
  const signedInThen = (action: () => void) => (userId ? action() : router.push('/sign-in'))

  function share() {
    const link = `${config.websiteUrl}/trails/${trail.id}`
    void Share.share({ message: `${who ?? 'Someone'} went to ${names.join(', ')} on Breadcrumb: ${link}`, url: link })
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

  const reviews = trail.reviews.filter((r) => r.text?.trim() || r.verdict)
  const saveLabel = status === 'in_progress' ? 'Started' : status === 'completed' ? 'Done' : status === 'saved' ? 'Saved' : 'Save'
  const didLabel = status === 'completed' ? (actions.canRate ? 'Rate it' : 'Edit your review') : 'I did this'

  return (
    <View style={styles.screen}>
      <ScrollView contentContainerStyle={{ paddingTop: insets.top + 10, paddingBottom: 116 + insets.bottom }}>
        <View style={styles.top}>
          <Pressable accessibilityRole="button" accessibilityLabel="Back" onPress={() => router.back()} style={styles.icon}>
            <ChevronLeft size={24} strokeWidth={1.9} color={colors.ink} />
          </Pressable>
          <View style={styles.flex} />
          <Pressable accessibilityRole="button" accessibilityLabel="Share" onPress={share} style={styles.icon}>
            <ShareIcon size={23} strokeWidth={1.9} color={colors.ink} />
          </Pressable>
          {own ? (
            <Pressable accessibilityRole="button" accessibilityLabel="Edit" onPress={() => router.push(`/make?id=${trail.id}`)} style={styles.icon}>
              <Pencil size={21} strokeWidth={1.9} color={colors.ink} />
            </Pressable>
          ) : (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="More"
              onPress={() =>
                signedInThen(() => showContentActions({ target: 'trail', id: trail.id, person: creator, onBlocked: () => router.back() }))
              }
              style={styles.icon}
            >
              <MoreHorizontal size={23} strokeWidth={1.9} color={colors.ink} />
            </Pressable>
          )}
        </View>

        <View style={styles.head}>
          {creator ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`${who}’s profile`}
              onPress={() => router.push(own ? '/me' : `/person/${creator.id}`)}
              style={styles.avatar}
            >
              <Avatar person={creator} size={52} />
            </Pressable>
          ) : null}
          <AppText style={styles.h1} accessibilityRole="header">
            {who ? `${who} went to ` : ''}
            {names.length === 0
              ? trail.title
              : names.map((name, i) => (
                  <Fragment key={`${i}-${name}`}>
                    {i === 0 ? '' : i === names.length - 1 ? ', then ' : ', '}
                    <AppText style={[styles.h1, hit?.stop === name && styles.hit]}>{name}</AppText>
                  </Fragment>
                ))}
          </AppText>
          <AppText style={styles.day}>{dayLabel(trail.createdAt)}</AppText>
          {trail.rating.count > 0 ? (
            <View style={styles.didRow}>
              <CrumbMark size={22} filled={wouldAgainCrumbs(trail.rating)} />
              <AppText style={styles.did}>
                {[`${people(trail.rating.count)} did this`, wouldAgainLabel(trail.rating)].filter(Boolean).join(' · ')}
              </AppText>
            </View>
          ) : null}
        </View>

        <View style={styles.stops} accessibilityRole="list">
          {trail.stops.map((stop) => {
            const photo = stopPhoto(stop, photos.photos, creatorId)
            const note = stop.notes?.trim() || stop.description?.trim() || stop.plannedActivity?.trim() || stop.crumbs[0]?.label.trim() || null
            const street = streetOf(stop.address)
            const isHit = hit?.stop === stop.placeName
            return (
              <View key={stop.id} style={styles.stop}>
                <View style={styles.flex}>
                  <AppText style={[styles.stopName, isHit && styles.hit]}>{stop.placeName}</AppText>
                  {street ? <AppText style={styles.street}>{street}</AppText> : null}
                  {note ? <AppText style={styles.note}>{note}</AppText> : null}
                  {isHit ? (
                    <AppText style={styles.onList}>
                      On your saved trail <AppText style={styles.strong}>{hit.list}</AppText>
                    </AppText>
                  ) : null}
                </View>
                {photo ? (
                  <Pressable
                    accessibilityRole="imagebutton"
                    accessibilityLabel={`Photo at ${stop.placeName}`}
                    onPress={() => setViewed({ photo, where: stop.placeName, note })}
                  >
                    <Image source={{ uri: photo.url }} accessibilityIgnoresInvertColors style={styles.stopPhoto} />
                  </Pressable>
                ) : null}
              </View>
            )
          })}
        </View>

        <View style={styles.people}>
          <AppText style={styles.peopleTitle} accessibilityRole="header">
            {trail.rating.count > 0 ? `${people(trail.rating.count)} did this` : 'Nobody’s done this one yet'}
          </AppText>
          {reviews.map((review) => (
            <ReviewRow
              key={review.id}
              review={review}
              onLongPress={() =>
                signedInThen(() => showContentActions({ target: 'review', id: review.id, person: review.reviewer, onBlocked: onChanged }))
              }
            />
          ))}
          {!own ? (
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ busy: finishing }}
              disabled={finishing}
              onPress={() => void didThis()}
              style={({ pressed }) => [styles.didThis, pressed && styles.pressed]}
            >
              <AppText style={styles.didThisText}>{finishing ? 'One moment…' : didLabel}</AppText>
            </Pressable>
          ) : null}
          {error ? <AppText style={styles.error}>{error}</AppText> : null}
        </View>
      </ScrollView>

      <View style={[styles.bar, { paddingBottom: Math.max(insets.bottom, 12) }]}>
        {links ? (
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              tapLight()
              setMapsOpen(true)
            }}
            style={({ pressed }) => [styles.maps, pressed && styles.pressed]}
          >
            <AppText style={styles.mapsText}>Open in Maps</AppText>
          </Pressable>
        ) : null}
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ selected: status === 'saved', disabled: !actions.canSave }}
          disabled={!actions.canSave || actions.busy !== null}
          onPress={() => {
            tapLight()
            void actions.toggleSave()
          }}
          style={({ pressed }) => [styles.save, pressed && styles.pressed]}
        >
          <AppText style={styles.saveText}>{saveLabel}</AppText>
        </Pressable>
      </View>

      <Modal visible={mapsOpen && links !== null} transparent animationType="fade" onRequestClose={() => setMapsOpen(false)}>
        <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={() => setMapsOpen(false)} style={styles.scrim} />
        <View style={[styles.sheet, { paddingBottom: 22 + insets.bottom }]} accessibilityViewIsModal>
          <AppText style={styles.sheetTitle} accessibilityRole="header">
            {trail.stops.length === 1 ? 'The stop' : `All ${trail.stops.length} stops, in order`}
          </AppText>
          <AppText style={styles.sheetSub}>Walking directions, starting from where you are.</AppText>
          {links
            ? (
                [
                  ['Apple Maps', links.apple],
                  ['Google Maps', links.google],
                ] as const
              ).map(([label, url]) => (
                <Pressable
                  key={label}
                  accessibilityRole="link"
                  onPress={() => {
                    setMapsOpen(false)
                    void Linking.openURL(url)
                  }}
                  style={({ pressed }) => [styles.sheetRow, pressed && styles.pressed]}
                >
                  <AppText style={styles.sheetRowText}>{label}</AppText>
                </Pressable>
              ))
            : null}
        </View>
      </Modal>

      <PhotoViewer viewed={viewed} userId={userId} onClose={() => setViewed(null)} />
    </View>
  )
}

function ReviewRow({ review, onLongPress }: { review: TrailReview; onLongPress: () => void }) {
  const person = review.reviewer
  return (
    <Pressable onLongPress={onLongPress} accessibilityHint="Long press to report" style={styles.review}>
      {person ? <Avatar person={person} size={40} /> : <View style={styles.noAvatar} />}
      <View style={styles.flex}>
        <AppText style={styles.reviewer}>
          {person ? firstName(person) : 'Someone'}
          {review.verdict ? <AppText style={styles.verdict}> · {verdictOf(review.verdict).theirs}</AppText> : null}
        </AppText>
        {review.text?.trim() ? <AppText style={styles.reviewText}>{review.text}</AppText> : null}
      </View>
    </Pressable>
  )
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.white },
  flex: { flex: 1, minWidth: 0 },
  pressed: { opacity: 0.7 },
  top: { flexDirection: 'row', paddingLeft: 8, paddingRight: 9 },
  icon: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  head: { paddingTop: 8, paddingHorizontal: 20, paddingBottom: 20 },
  avatar: { alignSelf: 'flex-start', borderRadius: 26 },
  h1: { fontFamily: display.semibold, fontSize: 28, lineHeight: 30, letterSpacing: -0.03 * 28, color: colors.ink, marginTop: 12 },
  hit: { color: colors.crumbStrong },
  day: { ...system.regular, fontSize: 15, lineHeight: 20, color: colors.ink2, marginTop: 10 },
  didRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 12 },
  did: { ...system.regular, fontSize: 15, lineHeight: 20, color: colors.ink2 },
  stops: { paddingHorizontal: 20 },
  stop: { flexDirection: 'row', gap: 14, paddingVertical: 16, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line },
  stopName: { fontFamily: display.semibold, fontSize: 23, lineHeight: 25, letterSpacing: display.tracking(23), color: colors.ink },
  street: { ...system.regular, fontSize: 14, lineHeight: 19, color: colors.muted, marginTop: 3 },
  note: { ...system.regular, fontSize: 16, lineHeight: 22, color: colors.ink, marginTop: 8 },
  onList: { ...system.regular, fontSize: 14, lineHeight: 19, color: colors.ink2, marginTop: 6 },
  strong: { ...system.semibold, color: colors.ink },
  stopPhoto: { width: 96, height: 112, backgroundColor: colors.sand },
  people: { marginTop: 8, paddingTop: 26, paddingHorizontal: 20, paddingBottom: 6, borderTopWidth: 1, borderTopColor: colors.ink },
  peopleTitle: { fontFamily: display.semibold, fontSize: 25, lineHeight: 28, letterSpacing: display.tracking(25), color: colors.ink },
  review: { flexDirection: 'row', gap: 12, paddingVertical: 15, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.line },
  noAvatar: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.line },
  reviewer: { ...system.semibold, fontSize: 15, lineHeight: 20, color: colors.ink },
  verdict: { ...system.regular, color: colors.ink2 },
  reviewText: { ...system.regular, fontSize: 16, lineHeight: 22, color: colors.ink, marginTop: 4 },
  didThis: { marginTop: 18, marginBottom: 8, height: 50, borderRadius: 12, borderWidth: 1.5, borderColor: colors.ink, alignItems: 'center', justifyContent: 'center' },
  didThisText: { ...system.semibold, fontSize: 17, color: colors.ink },
  error: { ...system.regular, fontSize: 14, color: colors.crumbDeep, marginTop: 8 },
  bar: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    flexDirection: 'row',
    gap: 10,
    paddingTop: 12,
    paddingHorizontal: 20,
    backgroundColor: colors.white,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.line,
  },
  maps: { flex: 1.6, height: 52, borderRadius: 26, backgroundColor: colors.crumbStrong, alignItems: 'center', justifyContent: 'center' },
  mapsText: { ...system.semibold, fontSize: 17, color: colors.white },
  save: { flex: 1, height: 52, borderRadius: 26, borderWidth: 1.5, borderColor: colors.ink, alignItems: 'center', justifyContent: 'center' },
  saveText: { ...system.semibold, fontSize: 17, color: colors.ink },
  scrim: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(20,17,14,0.42)' },
  sheet: { position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: colors.white, borderTopLeftRadius: 22, borderTopRightRadius: 22, paddingTop: 22, paddingHorizontal: 20 },
  sheetTitle: { fontFamily: display.semibold, fontSize: 23, lineHeight: 27, letterSpacing: display.tracking(23), color: colors.ink },
  sheetSub: { ...system.regular, fontSize: 15, lineHeight: 20, color: colors.ink2, marginTop: 4, marginBottom: 12 },
  sheetRow: { height: 54, justifyContent: 'center', borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line },
  sheetRowText: { ...system.semibold, fontSize: 17, color: colors.ink },
})
