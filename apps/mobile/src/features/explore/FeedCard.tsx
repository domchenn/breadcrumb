/**
 * One trail on Explore → Discover (prototype Explore board): a 300 pt photo you swipe
 * through with dots (the real Apple map of its stops when it has no photos) and a round
 * bookmark; the "N stops" pill flips it over to the map and the numbered stops. Under
 * it, the title with "★ 4.8 (24)" (or "No ratings yet"), the creator · neighborhood, and
 * "New trail" for trails nobody has rated. The board's "Dom, Maya and 14 others did
 * this" isn't shown: the API doesn't tell us who did a trail. Tapping opens the trail.
 */
import { useEffect, useState } from 'react'
import { Image, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native'
import Animated, { interpolate, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated'
import { useRouter } from 'expo-router'
import { Bookmark, ChevronDown, Star } from 'lucide-react-native'
import type { FeedTrail, TrailPhoto } from '@breadcrumb/contracts'
import { AppText } from '@/components/AppText'
import { Avatar } from '@/components/PersonRow'
import { TrailThumb } from '@/components/TrailThumb'
import { api } from '@/lib/api'
import { tapLight } from '@/lib/haptics'
import { stopCount } from '@/lib/trailFormat'
import { colors, fonts, text } from '@/theme/tokens'

/** Side padding of the feed. */
const SIDE = 16
const MEDIA_HEIGHT = 300
const BACK_MAP_HEIGHT = 168
/** Photo URLs are signed and expire, so reload a trail's photos after this long. */
const PHOTO_TTL_MS = 30 * 60_000
/** The board's flip: 0.6 s. */
const FLIP_MS = 600

const photoCache = new Map<string, { at: number; photos: Promise<TrailPhoto[]> }>()
/** Cards on screen, told to load again when a trail's photos change. */
const photoListeners = new Set<(trailId: string) => void>()

/**
 * Forget a trail's cached photos and reload them on every card showing it (feed, map,
 * My Trails, You). Call after its photos, order or thumbnail change.
 */
export function refreshCardPhotos(trailId: string): void {
  photoCache.delete(trailId)
  for (const listener of photoListeners) listener(trailId)
}

/** A trail's photos (thumbnail first; see the API's photo list), shared across cards and cached for a while. */
export function useCardPhotos(trailId: string): TrailPhoto[] | null {
  const [photos, setPhotos] = useState<{ id: string; list: TrailPhoto[] } | null>(null)
  const [version, setVersion] = useState(0)

  useEffect(() => {
    const listener = (changed: string) => changed === trailId && setVersion((v) => v + 1)
    photoListeners.add(listener)
    return () => {
      photoListeners.delete(listener)
    }
  }, [trailId])

  useEffect(() => {
    if (!api) return
    const client = api
    let entry = photoCache.get(trailId)
    if (!entry || Date.now() - entry.at > PHOTO_TTL_MS) {
      entry = { at: Date.now(), photos: client.getTrailPhotos(trailId).catch(() => []) }
      photoCache.set(trailId, entry)
    }
    let cancelled = false
    void entry.photos.then((list) => !cancelled && setPhotos({ id: trailId, list }))
    return () => {
      cancelled = true
    }
  }, [trailId, version])
  return photos?.id === trailId ? photos.list : null
}

export function FeedCard({
  trail,
  saved,
  onToggleSave,
}: {
  trail: FeedTrail
  /** Saved or started by you; null when signed out (the bookmark then asks you to log in). */
  saved: 'saved' | 'in_progress' | null
  onToggleSave: () => void
}) {
  const router = useRouter()
  const { width } = useWindowDimensions()
  const mediaWidth = width - SIDE * 2
  const photos = useCardPhotos(trail.id) ?? []
  const urls = photos.length > 0 ? photos.slice(0, 6).map((p) => p.url) : trail.coverImageUrl ? [trail.coverImageUrl] : []
  const [page, setPage] = useState(0)
  const [open, setOpen] = useState(false)
  const flip = useSharedValue(0)

  const front = useAnimatedStyle(() => ({
    transform: [{ perspective: 1200 }, { rotateY: `${interpolate(flip.get(), [0, 1], [0, 180])}deg` }],
  }))
  const back = useAnimatedStyle(() => ({
    transform: [{ perspective: 1200 }, { rotateY: `${interpolate(flip.get(), [0, 1], [180, 360])}deg` }],
  }))

  const toggleStops = () => {
    tapLight()
    flip.set(withTiming(open ? 0 : 1, { duration: FLIP_MS }))
    setOpen(!open)
  }

  const rating = trail.rating.average
  const creatorName = trail.creator ? trail.creator.display_name?.trim() || trail.creator.username || 'Someone' : null
  const openTrail = () => router.push(`/trail/${trail.id}`)

  return (
    <View>
      <View style={{ height: MEDIA_HEIGHT }}>
        <Animated.View style={[styles.face, front]} pointerEvents={open ? 'none' : 'auto'} importantForAccessibility={open ? 'no-hide-descendants' : 'auto'}>
          {urls.length > 0 ? (
            <>
              <ScrollView
                horizontal
                pagingEnabled
                showsHorizontalScrollIndicator={false}
                onMomentumScrollEnd={(e) => setPage(Math.round(e.nativeEvent.contentOffset.x / mediaWidth))}
              >
                {urls.map((url) => (
                  <Pressable key={url} onPress={openTrail} accessibilityRole="imagebutton" accessibilityLabel={`Photo of ${trail.title}`}>
                    <Image source={{ uri: url }} style={{ width: mediaWidth, height: MEDIA_HEIGHT }} accessibilityIgnoresInvertColors />
                  </Pressable>
                ))}
              </ScrollView>
              {urls.length > 1 ? (
                <View style={styles.dots} pointerEvents="none">
                  {urls.map((url, i) => (
                    <View key={url} style={[styles.dot, i === page && styles.dotOn]} />
                  ))}
                </View>
              ) : null}
            </>
          ) : (
            <Pressable onPress={openTrail} accessibilityRole="imagebutton" accessibilityLabel={`Map of ${trail.title}`}>
              <TrailThumb id={trail.id} category={trail.category} places={trail.places} width={mediaWidth} height={MEDIA_HEIGHT} corner={0} />
            </Pressable>
          )}
        </Animated.View>

        <Animated.View style={[styles.face, styles.backFace, back]} pointerEvents={open ? 'auto' : 'none'} importantForAccessibility={open ? 'auto' : 'no-hide-descendants'}>
          <TrailThumb id={trail.id} category={trail.category} places={trail.places} width={mediaWidth} height={BACK_MAP_HEIGHT} corner={0} />
          <Pressable onPress={openTrail} style={styles.stopsBox} accessibilityRole="button" accessibilityLabel={`Open ${trail.title}`}>
            {trail.places.map((place, i) => (
              <View key={`${place.name}-${i}`} style={styles.stop}>
                <View style={styles.stopNumber}>
                  <AppText style={styles.stopNumberText}>{i + 1}</AppText>
                </View>
                <AppText style={styles.stopName} numberOfLines={1}>
                  {place.name}
                </AppText>
              </View>
            ))}
          </Pressable>
        </Animated.View>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel={saved ? 'Saved' : 'Save trail'}
          accessibilityState={{ selected: saved !== null }}
          hitSlop={6}
          onPress={() => {
            tapLight()
            onToggleSave()
          }}
          style={styles.save}
        >
          <Bookmark size={20} strokeWidth={2} color={colors.ink} fill={saved ? colors.ink : 'none'} />
        </Pressable>
      </View>

      <Pressable onPress={openTrail} accessibilityRole="button" style={styles.info}>
        <View style={styles.titleRow}>
          <AppText style={styles.title}>{trail.title}</AppText>
          {rating !== null ? (
            <View style={styles.rating} accessibilityLabel={`Rated ${rating.toFixed(1)} from ${trail.rating.count} ratings`}>
              <Star size={15} color={colors.ink} fill={colors.ink} />
              <AppText style={styles.ratingValue}>{rating.toFixed(1)}</AppText>
              <AppText style={styles.ratingCount}>({trail.rating.count})</AppText>
            </View>
          ) : (
            <AppText style={styles.noRating}>No ratings yet</AppText>
          )}
        </View>
        {trail.creator && creatorName ? (
          <View style={styles.byline}>
            <Avatar person={trail.creator} size={20} />
            <AppText style={styles.creator}>{creatorName}</AppText>
            {trail.neighborhood ? <AppText style={styles.hood}>· {trail.neighborhood}</AppText> : null}
          </View>
        ) : trail.neighborhood ? (
          <AppText style={styles.hood}>{trail.neighborhood}</AppText>
        ) : null}
      </Pressable>

      <View style={styles.footer}>
        {rating === null ? (
          <View style={styles.newTrail}>
            <View style={styles.newDot} />
            <AppText style={styles.footerText}>New trail</AppText>
          </View>
        ) : (
          <View style={styles.flex} />
        )}
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ expanded: open }}
          accessibilityLabel={open ? 'Show photos' : `Show the ${stopCount(trail.places.length)}`}
          onPress={toggleStops}
          style={[styles.stopsPill, open && styles.stopsPillOn]}
        >
          <AppText style={[styles.stopsPillText, open && styles.stopsPillTextOn]}>{stopCount(trail.places.length)}</AppText>
          <ChevronDown size={15} strokeWidth={2.25} color={open ? colors.white : colors.ink} style={open ? styles.chevronUp : undefined} />
        </Pressable>
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  face: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, borderRadius: 16, overflow: 'hidden', backfaceVisibility: 'hidden', backgroundColor: colors.sand },
  backFace: { backgroundColor: colors.white },
  dots: { position: 'absolute', left: 0, right: 0, bottom: 12, flexDirection: 'row', justifyContent: 'center', gap: 6 },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.5)' },
  dotOn: { backgroundColor: colors.white },
  stopsBox: {
    flex: 1,
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderWidth: 1,
    borderTopWidth: 0,
    borderColor: colors.line,
    borderBottomLeftRadius: 16,
    borderBottomRightRadius: 16,
    overflow: 'hidden',
  },
  stop: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  stopNumber: { width: 18, height: 18, borderRadius: 9, borderWidth: 2, borderColor: colors.crumb, alignItems: 'center', justifyContent: 'center' },
  stopNumberText: { fontFamily: fonts.bold, fontSize: 10, color: colors.ink },
  stopName: { flex: 1, fontFamily: fonts.regular, fontSize: text.sm, lineHeight: 18, color: colors.ink },
  save: {
    position: 'absolute',
    top: 10,
    right: 10,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.92)',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: colors.ink,
    shadowOpacity: 0.16,
    shadowRadius: 5,
    shadowOffset: { width: 0, height: 2 },
  },
  info: { paddingTop: 12, paddingHorizontal: 2, gap: 5 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  title: { flex: 1, fontFamily: fonts.bold, fontSize: 19, lineHeight: 24, color: colors.ink, letterSpacing: -0.4 },
  rating: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  ratingValue: { fontFamily: fonts.bold, fontSize: text.base, color: colors.ink },
  ratingCount: { fontFamily: fonts.medium, fontSize: text.base, color: colors.muted },
  noRating: { fontFamily: fonts.medium, fontSize: 14, color: colors.muted },
  byline: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  creator: { fontFamily: fonts.semibold, fontSize: 14, color: colors.ink },
  hood: { fontFamily: fonts.regular, fontSize: 14, color: colors.ink2 },
  footer: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 10, paddingHorizontal: 2 },
  newTrail: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 6 },
  newDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.crumb },
  footerText: { fontFamily: fonts.regular, fontSize: text.sm, color: colors.muted },
  stopsPill: { flexDirection: 'row', alignItems: 'center', gap: 5, height: 32, paddingLeft: 12, paddingRight: 10, borderRadius: 999, backgroundColor: colors.paper },
  stopsPillOn: { backgroundColor: colors.ink },
  stopsPillText: { fontFamily: fonts.bold, fontSize: text.sm, color: colors.ink },
  stopsPillTextOn: { color: colors.white },
  chevronUp: { transform: [{ rotate: '180deg' }] },
})
