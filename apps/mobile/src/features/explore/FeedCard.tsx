/**
 * One trail on Explore → Discover (redesign card): its photos to swipe through (or, with
 * none yet, a real Apple map of its stops and "No photos yet"), the creator, title,
 * category · neighborhood, a bookmark, cost | time | ★ rating, and its stops ("4 stops,
 * A → B → C"), which open into a numbered list with each stop's crumb (loaded from
 * GET /v1/trails/:id when opened). Tapping the card opens the trail page.
 * No "N others did this" line: the API doesn't tell us that yet, and we don't invent it.
 */
import { useEffect, useState } from 'react'
import { Image, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native'
import { useRouter } from 'expo-router'
import { Bookmark, Camera, ChevronDown, Star } from 'lucide-react-native'
import type { FeedTrail, TrailDetail, TrailPhoto } from '@breadcrumb/contracts'
import { AppText } from '@/components/AppText'
import { Avatar } from '@/components/PersonRow'
import { TrailThumb } from '@/components/TrailThumb'
import { api } from '@/lib/api'
import { categoryLabel, formatCost, formatMinutes } from '@/lib/trailFormat'
import { colors, fonts, radius, text } from '@/theme/tokens'

/** Side padding of the feed. */
const SIDE = 16
const MEDIA_HEIGHT = 240
const MAP_HEIGHT = 190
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
  const hasPhotos = shown.length > 0 || Boolean(trail.coverImageUrl)
  const category = categoryLabel(trail.category, trail.customCategory)
  const stats = [
    trail.estimatedCost !== null ? formatCost(trail.estimatedCost) : null,
    trail.estimatedMinutes !== null ? formatMinutes(trail.estimatedMinutes) : null,
  ].filter((s): s is string => s !== null)
  const rating = trail.rating.average !== null ? trail.rating.average.toFixed(1) : null
  const names = trail.places.map((p) => p.name)
  const creatorName = trail.creator ? trail.creator.display_name || trail.creator.username || 'Someone' : null

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={trail.title}
      onPress={() => router.push(`/trail/${trail.id}`)}
      style={styles.card}
    >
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
        <View>
          <TrailThumb id={trail.id} category={trail.category} places={trail.places} width={cardWidth} height={MAP_HEIGHT} corner={0} />
          {photos !== null ? (
            <View style={styles.noPhotos}>
              <Camera size={13} strokeWidth={2} color={colors.ink2} />
              <AppText style={styles.noPhotosText}>No photos yet</AppText>
            </View>
          ) : null}
        </View>
      )}

      <View style={styles.body}>
        {trail.creator && creatorName ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${creatorName}’s profile`}
            onPress={() => router.push(`/person/${trail.creator!.id}`)}
            style={styles.creator}
            hitSlop={4}
          >
            <Avatar person={trail.creator} size={30} />
            <AppText style={styles.creatorName}>{creatorName}</AppText>
          </Pressable>
        ) : null}

        <View style={styles.titleRow}>
          <View style={styles.titleCol}>
            <AppText style={styles.title}>{trail.title}</AppText>
            {category || trail.neighborhood ? (
              <AppText style={styles.meta}>
                {category ? <AppText style={styles.metaStrong}>{category}</AppText> : null}
                {category && trail.neighborhood ? ' · ' : ''}
                {trail.neighborhood ?? ''}
              </AppText>
            ) : null}
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={saved ? 'Saved' : 'Save trail'}
            accessibilityState={{ selected: saved !== null }}
            hitSlop={6}
            onPress={onToggleSave}
            style={styles.save}
          >
            <Bookmark size={20} strokeWidth={2} color={colors.ink} fill={saved ? colors.ink : 'none'} />
          </Pressable>
        </View>

        {stats.length > 0 || rating ? (
          <View style={styles.stats}>
            {stats.map((s, i) => (
              <View key={s} style={[styles.stat, i > 0 && styles.statDivided]}>
                <AppText style={styles.statText}>{s}</AppText>
              </View>
            ))}
            {rating ? (
              <View style={[styles.stat, stats.length > 0 && styles.statDivided]} accessibilityLabel={`Rated ${rating} out of 5`}>
                <Star size={14} color={colors.ink} fill={colors.ink} />
                <AppText style={styles.statText}>{rating}</AppText>
              </View>
            ) : null}
            {Array.from({ length: Math.max(0, 3 - stats.length - (rating ? 1 : 0)) }, (_, i) => (
              <View key={`pad-${i}`} style={styles.stat} />
            ))}
          </View>
        ) : null}

        {names.length > 0 ? (
          <View style={styles.route}>
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ expanded: open }}
              accessibilityLabel={`${names.length} stops: ${names.join(', ')}`}
              onPress={() => setOpen((o) => !o)}
              style={[styles.summary, open && styles.summaryOpen]}
            >
              <View style={styles.summaryText}>
                <AppText style={styles.stopCount}>
                  {names.length} {names.length === 1 ? 'stop' : 'stops'}
                </AppText>
                <AppText style={styles.stopNames} numberOfLines={1}>
                  {names.join(' → ')}
                </AppText>
              </View>
              <View style={styles.chev}>
                <ChevronDown size={16} strokeWidth={2} color={colors.ink} style={open ? styles.chevOpen : undefined} />
              </View>
            </Pressable>
            {open ? (
              <View style={styles.stops}>
                {(detail?.stops ?? []).map((stop, i, all) => {
                  const crumb = stop.crumbs[0]?.label
                  const last = i === all.length - 1
                  return (
                    <View key={stop.id} style={styles.stop}>
                      <View style={styles.rail}>
                        <View style={styles.number}>
                          <AppText style={styles.numberText}>{i + 1}</AppText>
                        </View>
                        {last ? null : (
                          <View style={styles.dots}>
                            {Array.from({ length: 12 }, (_, d) => (
                              <View key={d} style={styles.dot} />
                            ))}
                          </View>
                        )}
                      </View>
                      <View style={[styles.stopBody, !last && styles.stopBodyGap]}>
                        <AppText style={styles.stopName}>{stop.placeName}</AppText>
                        {crumb ? <AppText style={styles.crumb}>Crumb: {crumb}</AppText> : null}
                      </View>
                    </View>
                  )
                })}
                {detail ? null : <AppText style={styles.crumb}>Loading stops…</AppText>}
              </View>
            ) : null}
          </View>
        ) : null}

        {!hasPhotos && photos !== null ? (
          <View style={styles.firstRow}>
            <Camera size={13} strokeWidth={2} color={colors.muted} />
            <AppText style={styles.first}>Be the first to finish it and add photos</AppText>
          </View>
        ) : null}
      </View>
    </Pressable>
  )
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.small,
    overflow: 'hidden',
    shadowColor: colors.ink,
    shadowOpacity: 0.04,
    shadowRadius: 2,
    shadowOffset: { width: 0, height: 1 },
  },
  photos: { flexDirection: 'row', gap: 3 },
  noPhotos: {
    position: 'absolute',
    left: 12,
    top: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  noPhotosText: { fontFamily: fonts.semibold, fontSize: text.xs, color: colors.ink2 },
  body: { paddingHorizontal: 20, paddingTop: 20, paddingBottom: 22, gap: 22 },
  creator: { flexDirection: 'row', alignItems: 'center', gap: 10, alignSelf: 'flex-start' },
  creatorName: { fontFamily: fonts.semibold, fontSize: 14, color: colors.ink },
  titleRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  titleCol: { flex: 1, gap: 8 },
  title: { fontFamily: fonts.bold, fontSize: text.xl, color: colors.ink, letterSpacing: -0.4, lineHeight: 26 },
  meta: { fontFamily: fonts.regular, fontSize: text.sm, color: colors.muted },
  metaStrong: { fontFamily: fonts.semibold, fontSize: text.sm, color: colors.muted },
  save: { width: 40, height: 40, marginTop: -6, marginRight: -8, alignItems: 'center', justifyContent: 'center' },
  stats: { flexDirection: 'row', marginHorizontal: -12 },
  stat: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 12 },
  statDivided: { borderLeftWidth: 1, borderLeftColor: colors.line },
  statText: { fontFamily: fonts.bold, fontSize: text.md, color: colors.ink },
  route: { borderWidth: 1, borderColor: colors.line, borderRadius: 5, overflow: 'hidden' },
  summary: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 14, paddingLeft: 16, paddingRight: 12 },
  summaryOpen: { borderBottomWidth: 1, borderBottomColor: colors.line },
  summaryText: { flex: 1, gap: 5 },
  stopCount: { fontFamily: fonts.semibold, fontSize: text.xs, color: colors.muted },
  stopNames: { fontFamily: fonts.semibold, fontSize: 14, color: colors.ink },
  chev: { width: 32, height: 32, borderRadius: 16, backgroundColor: colors.paper, alignItems: 'center', justifyContent: 'center' },
  chevOpen: { transform: [{ rotate: '180deg' }] },
  stops: { paddingTop: 18, paddingHorizontal: 16, paddingBottom: 8 },
  stop: { flexDirection: 'row', gap: 12 },
  rail: { alignItems: 'center' },
  number: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2.5,
    borderColor: colors.crumb,
    backgroundColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  numberText: { fontFamily: fonts.bold, fontSize: text.xxs, color: colors.ink },
  dots: { flex: 1, overflow: 'hidden', alignItems: 'center', gap: 5.5, marginVertical: 4 },
  dot: { width: 3, height: 3, borderRadius: 1.5, backgroundColor: colors.crumb },
  stopBody: { flex: 1, gap: 2 },
  stopBodyGap: { paddingBottom: 16 },
  stopName: { fontFamily: fonts.semibold, fontSize: text.base, color: colors.ink },
  crumb: { fontFamily: fonts.regular, fontSize: text.sm, color: colors.muted },
  firstRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  first: { fontFamily: fonts.regular, fontSize: text.sm, color: colors.muted },
})
