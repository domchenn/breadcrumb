/**
 * A trail's square thumbnail: a small real Apple Maps image of the area its stops cover,
 * with a dot on each stop (the start orange) and Apple's real walking route for legs
 * walked (travelModeToStop), made on the phone and cached (modules/apple-directions).
 * The dots version shows first and the lines follow. T, bus and bike legs get no line.
 * Until it's ready, or with no stop coordinates (or no native module), the category icon shows.
 * Square by default (`size`); pass `width` and `height` for a wide one (Explore's cards).
 */
import { useEffect, useState } from 'react'
import { Image, StyleSheet, View } from 'react-native'
import { Landmark, MapPin, Palette, PiggyBank, ShoppingBag, Trees, Utensils, type LucideIcon } from 'lucide-react-native'
import type { Category, TravelMode } from '@breadcrumb/contracts'
import { routeBetween, routedMode, type TravelRoute } from '@/lib/travelRoutes'
import { colors, radius } from '@/theme/tokens'
import { AppleDirections } from '../../modules/apple-directions'

export type ThumbPlace = { latitude: number | null; longitude: number | null; travelModeToStop?: TravelMode | null }

export const CATEGORY_ICONS: Record<Category, LucideIcon> = {
  food_drink: Utensils,
  outdoors: Trees,
  arts_culture: Palette,
  shopping: ShoppingBag,
  attractions: Landmark,
  affordable: PiggyBank,
  other: MapPin,
}

/** The latest snapshot per trail this session (file URLs), so lists don't flash the icon. */
const made = new Map<string, string>()

/** A short stable name for a trail's stops, so a moved stop gets a new snapshot. */
function snapshotKey(id: string, points: { latitude: number; longitude: number }[], size: string): string {
  let hash = 5381
  for (const c of points.map((p) => `${p.latitude.toFixed(5)},${p.longitude.toFixed(5)}`).join(';')) {
    hash = ((hash << 5) + hash + c.charCodeAt(0)) | 0
  }
  return `${id}-${size}-${(hash >>> 0).toString(36)}`
}

export function TrailThumb({
  id,
  category,
  places,
  size = 64,
  width,
  height,
  corner = radius.small,
}: {
  id: string
  category: Category | null
  places?: ThumbPlace[]
  size?: number
  width?: number
  height?: number
  /** Corner radius (0 inside a card that clips its own corners). */
  corner?: number
}) {
  const w = Math.round(width ?? size)
  const h = Math.round(height ?? size)
  const points = (places ?? []).flatMap((p) =>
    p.latitude !== null && p.longitude !== null ? [{ latitude: p.latitude, longitude: p.longitude }] : [],
  )
  // Legs walked, biked or driven from the previous stop, both ends with coordinates:
  // these get Apple's route (it has none for bus, T or ferry).
  const legs = (places ?? []).flatMap((to, i) => {
    const from = places?.[i - 1]
    const mode = routedMode(to.travelModeToStop)
    return i > 0 && mode && from && from.latitude !== null && from.longitude !== null && to.latitude !== null && to.longitude !== null
      ? [{ from: { latitude: from.latitude, longitude: from.longitude }, to: { latitude: to.latitude, longitude: to.longitude }, mode }]
      : []
  })
  const base = points.length > 0 ? `${snapshotKey(id, points, w === h ? String(w) : `${w}x${h}`)}-${legs.length}` : null
  const [shown, setShown] = useState<{ base: string; uri: string } | null>(null)
  const ready = base ? (shown?.base === base ? shown.uri : (made.get(base) ?? null)) : null

  useEffect(() => {
    if (!AppleDirections || !base) return
    const native = AppleDirections
    let cancelled = false
    const draw = {
      latitudes: points.map((p) => p.latitude),
      longitudes: points.map((p) => p.longitude),
      width: w,
      height: h,
      dotHex: colors.ink,
      startHex: colors.crumbStrong,
    }
    const show = (uri: string | null) => {
      if (!uri) return
      made.set(base, uri)
      if (!cancelled) setShown({ base, uri })
    }
    // Saved with how many of the routed legs got one, so a thumbnail missing some
    // (e.g. made offline) is made again next time rather than kept.
    const routedKey = (drawn: number) => `${base}-r${drawn}`
    ;(async () => {
      if (legs.length > 0) {
        const complete = await native.snapshot({ ...draw, key: routedKey(legs.length), cachedOnly: true })
        if (complete) return show(complete)
      }
      // Stops first, so there's a map straight away…
      show(await native.snapshot({ ...draw, key: `${base}-dots` }))
      if (legs.length === 0 || cancelled) return
      // …then the real route lines once Apple answers.
      const routes = await Promise.all(legs.map((leg) => routeBetween(leg.from, leg.to, leg.mode)))
      const lines = routes.filter((r): r is TravelRoute => r !== null && r.coordinates.length > 1)
      if (cancelled || lines.length === 0) return
      show(
        await native.snapshot({
          ...draw,
          key: routedKey(lines.length),
          lineLatitudes: lines.map((r) => r.coordinates.map((c) => c.latitude)),
          lineLongitudes: lines.map((r) => r.coordinates.map((c) => c.longitude)),
          lineHex: colors.crumb,
        }),
      )
    })().catch(() => undefined)
    return () => {
      cancelled = true
    }
    // `base` covers the stops, their routed legs and the size.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [base])

  const Icon = CATEGORY_ICONS[category ?? 'other']
  return (
    <View style={[styles.tile, { width: w, height: h, borderRadius: corner }]}>
      {ready ? (
        <Image source={{ uri: ready }} style={styles.image} accessibilityIgnoresInvertColors />
      ) : (
        <Icon size={Math.round(Math.min(w, h) * 0.4)} strokeWidth={1.75} color={colors.crumbStrong} />
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  tile: {
    backgroundColor: colors.sand,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  image: { width: '100%', height: '100%' },
})
