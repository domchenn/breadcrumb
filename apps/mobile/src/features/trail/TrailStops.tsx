/**
 * The trail page's route (Trail page prototype board): numbered stops joined by a line,
 * each with its address, the creator's tip and photo, their crumbs and the leg to the
 * next stop. Live (trail started), checked-off stops turn orange with a tick and the time,
 * skipped ones go grey, and the next stop is larger with Directions, I'm here, tickable
 * crumbs and "What people post here". Times come only from Apple routes (legLabel).
 */
import { Image, Linking, Pressable, ScrollView, StyleSheet, View } from 'react-native'
import { Bike, Bus, Camera, Car, Check, ChevronRight, Footprints, Navigation, Ship, TrainFront, type LucideIcon } from 'lucide-react-native'
import type { TrailCrumb, TrailDetail, TrailPhoto, TrailStop, TravelMode } from '@breadcrumb/contracts'
import { AppText } from '@/components/AppText'
import { Avatar } from '@/components/PersonRow'
import { tapLight } from '@/lib/haptics'
import { legLabel, type TravelRoute } from '@/lib/travelRoutes'
import { colors, fonts, radius, text } from '@/theme/tokens'
import { displayName, photoCaption, type ViewedPhoto } from './PhotoViewer'

/** Apple Maps directions to a stop, using the trail's way of getting there. */
export function directionsUrl(stop: TrailStop): string | null {
  // Apple Maps links: w walking, r transit, d driving. Biking has no link flag, so Apple asks.
  const flags: Record<TravelMode, string | null> = { walk: 'w', bus: 'r', train: 'r', ferry: 'r', drive: 'd', bike: null }
  const destination = stop.latitude !== null && stop.longitude !== null ? `${stop.latitude},${stop.longitude}` : stop.address || null
  if (!destination) return null
  const flag = stop.travelModeToStop ? flags[stop.travelModeToStop] : null
  return `https://maps.apple.com/?daddr=${encodeURIComponent(destination)}${flag ? `&dirflg=${flag}` : ''}`
}

export const LEG_ICONS: Record<TravelMode, LucideIcon> = { walk: Footprints, bike: Bike, drive: Car, bus: Bus, train: TrainFront, ferry: Ship }

/** "9:20" for a check-off time. */
export const clockTime = (iso: string) => new Date(iso).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }).replace(/\s?[AP]M$/, '')

/** Live state for the stops, when the trail has been started. */
export type LiveStops = {
  done: Record<string, string | null>
  skipped: string[]
  next: number
  ticked: Set<string>
  onToggleCrumb: (crumbId: string) => void
  onCheckOff: (stop: TrailStop) => void
  /** Puts a checked-off or skipped stop back. */
  onReopen: (stop: TrailStop) => void
}

export function TrailStops({
  trail,
  photos,
  userId,
  routes,
  live,
  onView,
  onOpenPhotos,
}: {
  trail: TrailDetail
  photos: TrailPhoto[]
  userId: string | null
  routes: Record<string, TravelRoute>
  live: LiveStops | null
  onView: (viewed: ViewedPhoto) => void
  /** Opens every photo people posted at a stop. */
  onOpenPhotos: (stop: TrailStop) => void
}) {
  const creatorId = trail.creator?.id ?? null
  return (
    <View style={styles.list}>
      {trail.stops.map((stop, i) => {
        const atStop = photos.filter((p) => p.stopId === stop.id)
        const nextStop = trail.stops[i + 1]
        return (
          <StopItem
            key={stop.id}
            trail={trail}
            stop={stop}
            index={i}
            last={i === trail.stops.length - 1}
            creatorPhoto={atStop.find((p) => creatorId !== null && p.uploader?.id === creatorId) ?? null}
            mine={atStop.filter((p) => userId !== null && p.uploader?.id === userId)}
            others={atStop.filter((p) => p.uploader?.id !== creatorId && (userId === null || p.uploader?.id !== userId))}
            legIn={i > 0 ? legLabel(stop.travelModeToStop, routes[stop.id]) : null}
            legOut={nextStop ? legLabel(nextStop.travelModeToStop, routes[nextStop.id]) : null}
            legOutMode={nextStop?.travelModeToStop ?? null}
            live={live}
            onView={onView}
            onOpenPhotos={() => onOpenPhotos(stop)}
          />
        )
      })}
    </View>
  )
}

function StopItem({
  trail,
  stop,
  index,
  last,
  creatorPhoto,
  mine,
  others,
  legIn,
  legOut,
  legOutMode,
  live,
  onView,
  onOpenPhotos,
}: {
  trail: TrailDetail
  stop: TrailStop
  index: number
  last: boolean
  creatorPhoto: TrailPhoto | null
  mine: TrailPhoto[]
  others: TrailPhoto[]
  legIn: string | null
  legOut: string | null
  legOutMode: TravelMode | null
  live: LiveStops | null
  onView: (viewed: ViewedPhoto) => void
  onOpenPhotos: () => void
}) {
  const doneAt = live && stop.id in live.done ? live.done[stop.id] : undefined
  const done = doneAt !== undefined
  const skipped = live !== null && live.skipped.includes(stop.id)
  const isNext = live !== null && live.next === index
  const tip = stop.plannedActivity || stop.description
  const creator = trail.creator
  const where = `Stop ${index + 1} · ${stop.placeName}`
  const directions = directionsUrl(stop)
  const LegIcon = legOutMode ? LEG_ICONS[legOutMode] : Footprints

  const marker = (
    <View
      style={[
        styles.marker,
        done ? styles.markerDone : !live ? styles.markerPin : isNext ? styles.markerOn : styles.markerAhead,
      ]}
    >
      {done ? (
        <Check size={15} strokeWidth={3} color={colors.white} />
      ) : (
        <AppText style={[styles.markerText, !live && styles.markerTextPin, live && !isNext && styles.markerTextAhead]}>{index + 1}</AppText>
      )}
    </View>
  )

  return (
    <View style={styles.item}>
      <View style={styles.rail}>
        {live && (done || skipped) ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Put ${stop.placeName} back on the list`}
            hitSlop={8}
            onPress={() => {
              tapLight()
              live.onReopen(stop)
            }}
          >
            {marker}
          </Pressable>
        ) : (
          marker
        )}
        {!last ? <View style={[styles.line, done && styles.lineDone]} /> : null}
      </View>

      <View style={[styles.body, !last && (done ? styles.bodyGapDone : styles.bodyGap)]}>
        <View style={styles.top}>
          <View style={styles.topText}>
            <AppText style={[styles.name, isNext && styles.nameNext, skipped && styles.nameSkipped]}>{stop.placeName}</AppText>
            {done ? (
              <AppText style={styles.status}>{doneAt ? `Done · ${clockTime(doneAt)}` : 'Done'}</AppText>
            ) : skipped ? (
              <AppText style={styles.skipped}>Skipped</AppText>
            ) : stop.address ? (
              <AppText style={styles.kind} numberOfLines={1}>
                {stop.address}
              </AppText>
            ) : null}
            {tip && (!live || isNext) ? (
              <View style={styles.tip}>
                {creator ? <Avatar person={creator} size={18} /> : null}
                <AppText style={styles.tipText}>
                  {creator ? <AppText style={styles.tipWho}>{displayName(creator).split(' ')[0]}: </AppText> : null}
                  {tip}
                </AppText>
              </View>
            ) : null}
          </View>
          {creatorPhoto && !live ? (
            <Pressable
              accessibilityRole="imagebutton"
              accessibilityLabel={`Open ${displayName(creator)}’s photo of ${stop.placeName}`}
              onPress={() => onView({ photo: creatorPhoto, where, note: tip })}
            >
              <Image source={{ uri: creatorPhoto.url }} style={styles.thumb} accessibilityIgnoresInvertColors />
            </Pressable>
          ) : null}
        </View>

        {mine.length > 0 ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.mine}>
            {mine.map((photo) => (
              <Pressable
                key={photo.id}
                accessibilityRole="imagebutton"
                accessibilityLabel="View your photo"
                onPress={() => onView({ photo, where: doneAt ? `${stop.placeName} · ${clockTime(doneAt)}` : stop.placeName })}
              >
                <Image source={{ uri: photo.url }} style={styles.mineThumb} accessibilityIgnoresInvertColors />
              </Pressable>
            ))}
          </ScrollView>
        ) : null}

        {(!live || isNext) && stop.crumbs.length > 0 ? (
          <View style={styles.crumbs}>
            {stop.crumbs.map((crumb) =>
              isNext && live ? (
                <CrumbCheck key={crumb.id} crumb={crumb} done={live.ticked.has(crumb.id)} onPress={() => live.onToggleCrumb(crumb.id)} />
              ) : (
                <CrumbLine key={crumb.id} crumb={crumb} />
              ),
            )}
          </View>
        ) : null}

        {others.length > 0 && !isNext && !done && !skipped ? (
          <Pressable accessibilityRole="button" onPress={onOpenPhotos} style={styles.othersLink} hitSlop={6}>
            <Camera size={14} strokeWidth={2} color={colors.muted} />
            <AppText style={styles.othersText}>
              {others.length} {others.length === 1 ? 'photo' : 'photos'} from people who went
            </AppText>
            <ChevronRight size={14} strokeWidth={2} color={colors.muted} />
          </Pressable>
        ) : null}

        {isNext && live ? (
          <View style={styles.actions}>
            <Pressable
              accessibilityRole="link"
              disabled={!directions}
              onPress={() => directions && void Linking.openURL(directions)}
              style={({ pressed }) => [styles.pill, styles.pillDark, pressed && styles.pressed, !directions && styles.off]}
            >
              <Navigation size={15} strokeWidth={2.25} color={colors.white} />
              <AppText style={styles.pillDarkText}>{legIn ? `Directions · ${legIn}` : 'Directions'}</AppText>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              onPress={() => live.onCheckOff(stop)}
              style={({ pressed }) => [styles.pill, styles.pillLight, pressed && styles.pressed]}
            >
              <Check size={15} strokeWidth={2.5} color={colors.ink} />
              <AppText style={styles.pillLightText}>I’m here</AppText>
            </Pressable>
          </View>
        ) : null}

        {isNext && others.length > 0 ? (
          <View style={styles.posts}>
            <View style={styles.postsHead}>
              <AppText style={styles.postsTitle}>What people post here</AppText>
              <Pressable accessibilityRole="button" onPress={onOpenPhotos} hitSlop={6}>
                <AppText style={styles.seeAll}>See all {others.length}</AppText>
              </Pressable>
            </View>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.postsRow}>
              {others.map((photo) => {
                const caption = photoCaption(photo, stop.placeName)
                return (
                  <Pressable key={photo.id} onPress={() => onView({ photo, where })} style={styles.post}>
                    <Image source={{ uri: photo.url }} style={StyleSheet.absoluteFill} accessibilityIgnoresInvertColors />
                    <View style={styles.postShade} />
                    <View style={styles.postFoot}>
                      {photo.uploader ? <Avatar person={photo.uploader} size={20} /> : null}
                      {caption ? (
                        <AppText style={styles.postCaption} numberOfLines={3}>
                          {caption}
                        </AppText>
                      ) : null}
                    </View>
                  </Pressable>
                )
              })}
            </ScrollView>
          </View>
        ) : null}

        {legOut && !done && !skipped && !isNext ? (
          <View style={styles.leg}>
            <LegIcon size={13} strokeWidth={2} color={colors.muted} />
            <AppText style={styles.legText}>{legOut}</AppText>
          </View>
        ) : null}
      </View>
    </View>
  )
}

function CrumbLine({ crumb }: { crumb: TrailCrumb }) {
  return (
    <AppText style={styles.crumb}>
      <AppText style={styles.crumbKind}>{crumb.type === 'see' ? 'See ' : 'Do '}</AppText>
      {crumb.label}
    </AppText>
  )
}

/** A crumb you can tick on the next stop. */
export function CrumbCheck({ crumb, done, onPress }: { crumb: TrailCrumb; done: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked: done }}
      onPress={() => {
        tapLight()
        onPress()
      }}
      style={({ pressed }) => [styles.check, pressed && styles.pressed]}
    >
      <View style={[styles.box, done && styles.boxDone]}>{done ? <Check size={13} strokeWidth={3} color={colors.white} /> : null}</View>
      <AppText style={[styles.checkText, done && styles.checkDone]}>
        <AppText style={styles.crumbKind}>{crumb.type === 'see' ? 'See ' : 'Do '}</AppText>
        {crumb.label}
      </AppText>
    </Pressable>
  )
}

const styles = StyleSheet.create({
  list: { marginTop: 10 },
  item: { flexDirection: 'row', gap: 14 },
  rail: { width: 28, alignItems: 'center' },
  marker: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.white },
  /** The same ink square as the stop's pin on the map (TrailMap). */
  markerPin: { borderRadius: 8, backgroundColor: colors.ink },
  markerOn: { borderWidth: 2.5, borderColor: colors.crumb },
  markerDone: { backgroundColor: colors.crumb },
  markerAhead: { borderWidth: 2, borderColor: colors.lineStrong },
  markerText: { fontFamily: fonts.extrabold, fontSize: text.sm, color: colors.ink },
  markerTextPin: { color: colors.white },
  markerTextAhead: { color: colors.muted },
  line: { flex: 1, width: 2, marginVertical: 4, minHeight: 18, backgroundColor: colors.line },
  lineDone: { backgroundColor: colors.crumb },
  body: { flex: 1, minWidth: 0, paddingTop: 2 },
  bodyGap: { paddingBottom: 18 },
  bodyGapDone: { paddingBottom: 22 },
  top: { flexDirection: 'row', gap: 12, alignItems: 'flex-start' },
  topText: { flex: 1, minWidth: 0, gap: 3 },
  name: { fontFamily: fonts.extrabold, fontSize: text.lg, lineHeight: 21, color: colors.ink, letterSpacing: -0.3 },
  nameNext: { fontSize: text.xl, lineHeight: 25 },
  nameSkipped: { color: colors.muted },
  kind: { fontFamily: fonts.regular, fontSize: text.sm, color: colors.muted },
  status: { fontFamily: fonts.semibold, fontSize: text.sm, color: colors.crumbStrong },
  skipped: { fontFamily: fonts.semibold, fontSize: text.sm, color: colors.muted },
  tip: { flexDirection: 'row', alignItems: 'flex-start', gap: 7, marginTop: 5 },
  tipText: { flex: 1, fontFamily: fonts.regular, fontSize: 14, lineHeight: 20, color: colors.ink },
  tipWho: { fontFamily: fonts.bold, fontSize: 14, color: colors.ink },
  thumb: { width: 64, height: 64, borderRadius: 12, backgroundColor: colors.sand },
  mine: { gap: 6, marginTop: 8 },
  mineThumb: { width: 52, height: 52, borderRadius: radius.small, backgroundColor: colors.sand },
  crumbs: { marginTop: 8, gap: 2 },
  crumb: { fontFamily: fonts.regular, fontSize: text.sm, color: colors.ink2, lineHeight: 19 },
  crumbKind: { fontFamily: fonts.semibold, fontSize: text.sm, color: colors.crumbStrong },
  check: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 7 },
  box: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: colors.lineStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  boxDone: { backgroundColor: colors.crumb, borderColor: colors.crumb },
  checkText: { flex: 1, fontFamily: fonts.medium, fontSize: text.base, color: colors.ink, lineHeight: 20 },
  checkDone: { color: colors.muted, textDecorationLine: 'line-through' },
  othersLink: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 8, alignSelf: 'flex-start' },
  othersText: { fontFamily: fonts.semibold, fontSize: text.sm, color: colors.muted },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 },
  pill: { height: 40, borderRadius: 999, paddingHorizontal: 15, flexDirection: 'row', alignItems: 'center', gap: 7 },
  pillDark: { backgroundColor: colors.ink },
  pillDarkText: { fontFamily: fonts.bold, fontSize: 14, color: colors.white },
  pillLight: { backgroundColor: colors.white, borderWidth: 1, borderColor: colors.lineStrong },
  pillLightText: { fontFamily: fonts.bold, fontSize: 14, color: colors.ink },
  pressed: { opacity: 0.7 },
  off: { opacity: 0.4 },
  posts: { marginTop: 16, gap: 10 },
  postsHead: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' },
  postsTitle: { fontFamily: fonts.extrabold, fontSize: text.base, color: colors.ink },
  seeAll: { fontFamily: fonts.bold, fontSize: text.sm, color: colors.crumbStrong },
  postsRow: { gap: 8, paddingRight: 20 },
  post: { width: 128, height: 164, borderRadius: radius.md, overflow: 'hidden', backgroundColor: colors.sand },
  postShade: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.28)' },
  postFoot: { position: 'absolute', left: 8, right: 8, bottom: 8, gap: 4 },
  postCaption: { fontFamily: fonts.semibold, fontSize: text.xs, lineHeight: 16, color: colors.white },
  leg: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 12 },
  legText: { fontFamily: fonts.regular, fontSize: text.xs, color: colors.muted },
})
