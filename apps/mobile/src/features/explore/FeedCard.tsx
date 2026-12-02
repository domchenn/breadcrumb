/**
 * One trail on Explore → Discover: its photos to swipe through (or, with none yet, the
 * real Apple map of its stops; we never point out what's missing), the creator, title,
 * category · neighborhood, a bookmark that pops, one quiet line of cost · time · ★, and
 * its stops ("3 stops · A → B → C"), which open into a numbered list with each stop's
 * crumb (GET /v1/trails/:id when opened). The card springs when pressed and opens the
 * trail page. No "N others did this" line: the API doesn't tell us that yet.
 */
import { useEffect, useState } from 'react'
import { Image, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native'
import Animated, { FadeIn, useAnimatedStyle, useSharedValue, withSequence, withSpring } from 'react-native-reanimated'
import { useRouter } from 'expo-router'
import { Bookmark, ChevronDown, Star } from 'lucide-react-native'
import type { FeedTrail, TrailDetail, TrailPhoto } from '@breadcrumb/contracts'
import { AppText } from '@/components/AppText'
import { Avatar } from '@/components/PersonRow'
import { PressableScale } from '@/components/PressableScale'
import { TrailThumb } from '@/components/TrailThumb'
import { api } from '@/lib/api'
import { tapLight } from '@/lib/haptics'
import { categoryLabel, formatCost, formatMinutes } from '@/lib/trailFormat'
import { cardShadow, colors, fonts, motion, radius, text } from '@/theme/tokens'

/** Side padding of the feed. */
const SIDE = 16
const MEDIA_HEIGHT = 240
const MAP_HEIGHT = 200
/** Photo URLs are signed and expire, so reload a trail's photos after this long. */
const PHOTO_TTL_MS = 30 * 60_000

const photoCache = new Map<string, { at: number; photos: Promise<TrailPhoto[]> }>()

/** A trail's photos (newest first), shared across cards and cached for a while. */
export function useCardPhotos(trailId: string): TrailPhoto[] | null {
  const [photos, setPhotos] = useState<{ id: string; list: TrailPhoto[] } | null>(null)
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
  }, [trailId])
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
  const cardWidth = width - SIDE * 2
  const photos = useCardPhotos(trail.id)
  const [open, setOpen] = useState(false)
  const [detail, setDetail] = useState<TrailDetail | null>(null)
  const pop = useSharedValue(1)
  const turn = useSharedValue(0)
  const popStyle = useAnimatedStyle(() => ({ transform: [{ scale: pop.get() }] }))
  const turnStyle = useAnimatedStyle(() => ({ transform: [{ rotate: `${turn.get() * 180}deg` }] }))

  useEffect(() => {
    if (!open || detail || !api) return
    let cancelled = false
    api
      .getTrail(trail.id)
      .then((d) => !cancelled && setDetail(d))
      .catch(() => undefined)
    return () => {
      cancelled = true
    }
  }, [open, detail, trail.id])

  const shown = photos ?? []
  const category = categoryLabel(trail.category, trail.customCategory)
  const facts = [
    trail.estimatedCost !== null ? formatCost(trail.estimatedCost) : null,
    trail.estimatedMinutes !== null ? formatMinutes(trail.estimatedMinutes) : null,
  ].filter((s): s is string => s !== null)
  const rating = trail.rating.average !== null ? trail.rating.average.toFixed(1) : null
  const names = trail.places.map((p) => p.name)
  const creatorName = trail.creator ? trail.creator.display_name || trail.creator.username || 'Someone' : null

  const toggleStops = () => {
    tapLight()
    turn.set(withSpring(open ? 0 : 1, motion.spring))
    setOpen(!open)
  }
  const toggleSave = () => {
    tapLight()
    pop.set(withSequence(withSpring(1.3, { ...motion.spring, stiffness: 600 }), withSpring(1, motion.spring)))
    onToggleSave()
  }

  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={trail.title}
      onPress={() => router.push(`/trail/${trail.id}`)}
      scaleTo={0.985}
      style={styles.card}
    >
      <View style={styles.clip}>
        {shown.length > 0 ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} decelerationRate="fast" snapToInterval={cardWidth * 0.82 + 3}>
            <View style={styles.photos}>
              {shown.slice(0, 6).map((photo) => (
                <Image
                  key={photo.id}
                  source={{ uri: photo.url }}
                  accessibilityLabel={photo.caption ?? `Photo of ${trail.title}`}
                  style={{ width: shown.length > 1 ? cardWidth * 0.82 : cardWidth, height: MEDIA_HEIGHT }}
                />
              ))}
            </View>
          </ScrollView>
        ) : trail.coverImageUrl ? (
          <Image source={{ uri: trail.coverImageUrl }} accessibilityLabel={`Photo of ${trail.title}`} style={{ width: cardWidth, height: MEDIA_HEIGHT }} />
        ) : (
          <TrailThumb id={trail.id} category={trail.category} places={trail.places} width={cardWidth} height={MAP_HEIGHT} corner={0} />
        )}

        <View style={styles.body}>
          {trail.creator && creatorName ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`${creatorName}’s profile`}
              onPress={() => router.push(`/person/${trail.creator!.id}`)}
              style={styles.creator}
              hitSlop={6}
            >
              <Avatar person={trail.creator} size={22} />
              <AppText style={styles.creatorName}>{creatorName}</AppText>
            </Pressable>
          ) : null}

          <View style={styles.titleRow}>
            <View style={styles.titleCol}>
              <AppText style={styles.title}>{trail.title}</AppText>
              {category || trail.neighborhood ? (
                <AppText style={styles.meta}>{[category, trail.neighborhood].filter(Boolean).join(' · ')}</AppText>
              ) : null}
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={saved ? 'Saved' : 'Save trail'}
              accessibilityState={{ selected: saved !== null }}
              hitSlop={8}
              onPress={toggleSave}
              style={styles.save}
            >
              <Animated.View style={popStyle}>
                <Bookmark size={22} strokeWidth={2} color={saved ? colors.crumbStrong : colors.ink} fill={saved ? colors.crumbStrong : 'none'} />
              </Animated.View>
            </Pressable>
          </View>

          {facts.length > 0 || rating ? (
            <View style={styles.facts} accessibilityLabel={[...facts, rating ? `rated ${rating} out of 5` : null].filter(Boolean).join(', ')}>
              {facts.map((f, i) => (
                <AppText key={f} style={styles.fact}>
                  {i > 0 ? <AppText style={styles.sep}>{'  ·  '}</AppText> : null}
                  {f}
                </AppText>
              ))}
              {rating ? (
                <>
                  {facts.length > 0 ? <AppText style={styles.sep}>{'  ·  '}</AppText> : null}
                  <Star size={13} color={colors.ink} fill={colors.ink} />
                  <AppText style={styles.fact}> {rating}</AppText>
                </>
              ) : null}
            </View>
          ) : null}

          {names.length > 0 ? (
            <View>
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ expanded: open }}
                accessibilityLabel={`${names.length} stops: ${names.join(', ')}`}
                onPress={toggleStops}
                style={styles.summary}
                hitSlop={4}
              >
                <AppText style={styles.stopNames} numberOfLines={1}>
                  <AppText style={styles.stopCount}>
                    {names.length} {names.length === 1 ? 'stop' : 'stops'}
                    {'  '}
                  </AppText>
                  {names.join(' → ')}
                </AppText>
                <Animated.View style={turnStyle}>
                  <ChevronDown size={18} strokeWidth={2} color={colors.muted} />
                </Animated.View>
              </Pressable>
              {open ? (
                <Animated.View entering={FadeIn.duration(motion.base)} style={styles.stops}>
                  {(detail?.stops ?? []).map((stop, i, all) => {
                    const crumb = stop.crumbs[0]?.label
                    const last = i === all.length - 1
                    return (
                      <View key={stop.id} style={styles.stop}>
                        <View style={styles.rail}>
                          <View style={styles.number}>
                            <AppText style={styles.numberText}>{i + 1}</AppText>
                          </View>
                          {last ? null : <View style={styles.line} />}
                        </View>
                        <View style={[styles.stopBody, !last && styles.stopBodyGap]}>
                          <AppText style={styles.stopName}>{stop.placeName}</AppText>
                          {crumb ? <AppText style={styles.crumb}>{crumb}</AppText> : null}
                        </View>
                      </View>
                    )
                  })}
                  {detail ? null : <AppText style={styles.crumb}>Loading stops…</AppText>}
                </Animated.View>
              ) : null}
            </View>
          ) : null}
        </View>
      </View>
    </PressableScale>
  )
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.card, backgroundColor: colors.white, ...cardShadow },
  clip: { borderRadius: radius.card, overflow: 'hidden' },
  photos: { flexDirection: 'row', gap: 3 },
  body: { paddingHorizontal: 18, paddingTop: 16, paddingBottom: 18, gap: 12 },
  creator: { flexDirection: 'row', alignItems: 'center', gap: 8, alignSelf: 'flex-start' },
  creatorName: { fontFamily: fonts.semibold, fontSize: text.sm, color: colors.ink2 },
  titleRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  titleCol: { flex: 1, gap: 4 },
  title: { fontFamily: fonts.extrabold, fontSize: text.xl, color: colors.ink, letterSpacing: -0.6, lineHeight: 26 },
  meta: { fontFamily: fonts.medium, fontSize: text.sm, color: colors.muted },
  save: { width: 40, height: 40, marginTop: -8, marginRight: -10, alignItems: 'center', justifyContent: 'center' },
  facts: { flexDirection: 'row', alignItems: 'center' },
  fact: { fontFamily: fonts.semibold, fontSize: 14, color: colors.ink },
  sep: { fontFamily: fonts.regular, fontSize: 14, color: colors.lineStrong },
  summary: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingTop: 12, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.lineStrong },
  stopCount: { fontFamily: fonts.semibold, fontSize: text.sm, color: colors.muted },
  stopNames: { flex: 1, fontFamily: fonts.medium, fontSize: text.sm, color: colors.ink2 },
  stops: { paddingTop: 14 },
  stop: { flexDirection: 'row', gap: 12 },
  rail: { alignItems: 'center', width: 22 },
  number: { width: 22, height: 22, borderRadius: 11, backgroundColor: colors.crumbTint, alignItems: 'center', justifyContent: 'center' },
  numberText: { fontFamily: fonts.bold, fontSize: text.xxs, color: colors.crumbDeep },
  line: { flex: 1, width: 2, borderRadius: 1, marginVertical: 3, backgroundColor: colors.crumbTint },
  stopBody: { flex: 1, gap: 2, paddingTop: 1 },
  stopBodyGap: { paddingBottom: 14 },
  stopName: { fontFamily: fonts.semibold, fontSize: text.base, color: colors.ink },
  crumb: { fontFamily: fonts.regular, fontSize: text.sm, color: colors.muted },
})
