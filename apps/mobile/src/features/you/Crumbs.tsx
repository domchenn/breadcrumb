/**
 * You → Crumbs (prototype You board): every photo you've added on a trail (GET
 * /v1/me/photos), newest first, in a three-column grid edge to edge that keeps each photo's shape. Tapping one opens a sheet:
 * "Crumb 3 of 9", the photo, its caption, the stop · date, "From the trail" (opens the
 * trail) and Newer / Older. The design's typed tips aren't a thing the app records, so
 * only photos show. `count` reports how many there are, for the You header.
 */
import { useCallback, useState } from 'react'
import { Image, Modal, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native'
import { useFocusEffect, useRouter } from 'expo-router'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { ChevronLeft, ChevronRight, Footprints, MapPin, X } from 'lucide-react-native'
import type { MyPhoto } from '@breadcrumb/contracts'
import { AppText } from '@/components/AppText'
import { api } from '@/lib/api'
import { colors, fonts, radius, text } from '@/theme/tokens'

const COLUMNS = 3
const GAP = 4
/** The grid runs nearly edge to edge (the board's 4 pt). */
const OUTER = 4
const longDate = (iso: string) => new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })

/** Your photos, reloaded when You regains focus; null while loading. */
export function useMyPhotos(userId: string): MyPhoto[] | null {
  const [photos, setPhotos] = useState<{ userId: string; list: MyPhoto[] } | null>(null)
  useFocusEffect(
    useCallback(() => {
      if (!api) return
      let cancelled = false
      api
        .getMyPhotos()
        .then((list) => !cancelled && setPhotos({ userId, list }))
        .catch(() => !cancelled && setPhotos((prev) => (prev?.userId === userId ? prev : { userId, list: [] })))
      return () => {
        cancelled = true
      }
    }, [userId]),
  )
  return photos?.userId === userId ? photos.list : null
}

export function Crumbs({ photos }: { photos: MyPhoto[] }) {
  const { width } = useWindowDimensions()
  const [ratios, setRatios] = useState<Record<string, number>>({})
  const [open, setOpen] = useState<number | null>(null)
  const columnWidth = (width - OUTER * 2 - GAP * (COLUMNS - 1)) / COLUMNS

  if (photos.length === 0) {
    return (
      <View style={styles.empty}>
        <AppText style={styles.emptyTitle}>No crumbs yet</AppText>
        <AppText style={styles.emptyBody}>Photos you add at stops on an itinerary collect here.</AppText>
      </View>
    )
  }

  // Deal photos into the shortest column, so the grid stays even.
  const columns: { photo: MyPhoto; index: number }[][] = Array.from({ length: COLUMNS }, () => [])
  const heights = Array(COLUMNS).fill(0) as number[]
  photos.forEach((photo, index) => {
    const shortest = heights.indexOf(Math.min(...heights))
    columns[shortest]!.push({ photo, index })
    heights[shortest]! += columnWidth / (ratios[photo.id] ?? 1) + GAP
  })

  return (
    <View style={styles.grid}>
      {columns.map((column, c) => (
        <View key={c} style={styles.column}>
          {column.map(({ photo, index }) => (
            <Pressable
              key={photo.id}
              accessibilityRole="button"
              accessibilityLabel={`Crumb at ${photo.stopName ?? photo.trail.title}`}
              onPress={() => setOpen(index)}
              style={({ pressed }) => [styles.cell, pressed && styles.pressed]}
            >
              <Image
                source={{ uri: photo.url }}
                accessibilityIgnoresInvertColors
                onLoad={(e) => {
                  const { width: w, height: h } = e.nativeEvent.source
                  if (w && h && !ratios[photo.id]) setRatios((r) => ({ ...r, [photo.id]: w / h }))
                }}
                style={{ width: '100%', aspectRatio: ratios[photo.id] ?? 1 }}
              />
            </Pressable>
          ))}
        </View>
      ))}
      <CrumbSheet photos={photos} index={open} onIndex={setOpen} />
    </View>
  )
}

function CrumbSheet({ photos, index, onIndex }: { photos: MyPhoto[]; index: number | null; onIndex: (i: number | null) => void }) {
  const router = useRouter()
  const insets = useSafeAreaInsets()
  const photo = index === null ? null : photos[index]
  const close = () => onIndex(null)

  return (
    <Modal visible={photo !== null && photo !== undefined} transparent animationType="slide" onRequestClose={close}>
      <Pressable style={styles.scrim} accessibilityRole="button" accessibilityLabel="Close crumb" onPress={close} />
      {photo && index !== null ? (
        <View style={[styles.sheet, { paddingBottom: insets.bottom + 16 }]}>
          <View style={styles.handle} />
          <View style={styles.sheetTop}>
            <View style={styles.counter}>
              <Footprints size={14} strokeWidth={2} color={colors.crumbStrong} />
              <AppText style={styles.counterText}>
                Crumb {index + 1} of {photos.length}
              </AppText>
            </View>
            <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={close} style={styles.close}>
              <X size={18} strokeWidth={2} color={colors.ink} />
            </Pressable>
          </View>
          <Image source={{ uri: photo.url }} accessibilityLabel={photo.caption ?? `Photo at ${photo.stopName ?? photo.trail.title}`} style={styles.big} resizeMode="cover" />
          <View style={styles.info}>
            {photo.caption ? <AppText style={styles.caption}>{photo.caption}</AppText> : null}
            <View style={styles.where}>
              <MapPin size={13} strokeWidth={2} color={colors.muted} />
              <AppText style={styles.whereText}>{[photo.stopName, longDate(photo.createdAt)].filter(Boolean).join(' · ')}</AppText>
            </View>
          </View>
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              close()
              router.push(`/trail/${photo.trail.id}`)
            }}
            style={({ pressed }) => [styles.fromTrail, pressed && styles.pressed]}
          >
            <View style={styles.fromIcon}>
              <Footprints size={16} strokeWidth={2} color={colors.crumbStrong} />
            </View>
            <View style={styles.fromBody}>
              <AppText style={styles.fromLabel}>From the trail</AppText>
              <AppText style={styles.fromTitle} numberOfLines={1}>
                {photo.trail.title}
              </AppText>
            </View>
            <ChevronRight size={18} strokeWidth={2} color={colors.muted} />
          </Pressable>
          <View style={styles.nav}>
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ disabled: index === 0 }}
              disabled={index === 0}
              onPress={() => onIndex(index - 1)}
              style={[styles.navButton, index === 0 && styles.navOff]}
            >
              <ChevronLeft size={16} strokeWidth={2} color={colors.ink} />
              <AppText style={styles.navText}>Newer</AppText>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ disabled: index === photos.length - 1 }}
              disabled={index === photos.length - 1}
              onPress={() => onIndex(index + 1)}
              style={[styles.navButton, index === photos.length - 1 && styles.navOff]}
            >
              <AppText style={styles.navText}>Older</AppText>
              <ChevronRight size={16} strokeWidth={2} color={colors.ink} />
            </Pressable>
          </View>
        </View>
      ) : null}
    </Modal>
  )
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', gap: GAP, alignItems: 'flex-start', paddingHorizontal: OUTER, paddingTop: 3 },
  column: { flex: 1, gap: GAP },
  cell: { borderRadius: 8, overflow: 'hidden', backgroundColor: colors.sand },
  pressed: { opacity: 0.75 },
  empty: { paddingVertical: 48, alignItems: 'center', gap: 8 },
  emptyTitle: { fontFamily: fonts.bold, fontSize: text.lg, color: colors.ink },
  emptyBody: { fontFamily: fonts.regular, fontSize: 14, color: colors.ink2, textAlign: 'center', maxWidth: 260 },
  scrim: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(27,25,22,0.32)' },
  sheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: colors.white,
    borderTopLeftRadius: radius.sheet,
    borderTopRightRadius: radius.sheet,
    paddingHorizontal: 18,
    gap: 14,
  },
  handle: { alignSelf: 'center', width: 40, height: 5, borderRadius: 3, backgroundColor: colors.lineStrong, marginTop: 8 },
  sheetTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  counter: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  counterText: { fontFamily: fonts.semibold, fontSize: text.sm, color: colors.ink2 },
  close: { width: 36, height: 36, borderRadius: 18, backgroundColor: colors.paper, alignItems: 'center', justifyContent: 'center' },
  big: { width: '100%', aspectRatio: 4 / 3, borderRadius: radius.md, backgroundColor: colors.sand },
  info: { gap: 6 },
  caption: { fontFamily: fonts.bold, fontSize: text.lg, color: colors.ink },
  where: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  whereText: { fontFamily: fonts.regular, fontSize: text.sm, color: colors.muted },
  fromTrail: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: radius.md, borderWidth: 1, borderColor: colors.line },
  fromIcon: { width: 36, height: 36, borderRadius: 18, backgroundColor: colors.crumbTint, alignItems: 'center', justifyContent: 'center' },
  fromBody: { flex: 1, gap: 2 },
  fromLabel: { fontFamily: fonts.regular, fontSize: text.xs, color: colors.muted },
  fromTitle: { fontFamily: fonts.semibold, fontSize: text.base, color: colors.ink },
  nav: { flexDirection: 'row', gap: 10 },
  navButton: {
    flex: 1,
    height: 44,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.lineStrong,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  navOff: { opacity: 0.4 },
  navText: { fontFamily: fonts.semibold, fontSize: 14, color: colors.ink },
})
