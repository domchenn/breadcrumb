/**
 * A trail's square thumbnail: a small real Apple Maps image of the area its stops cover,
 * with a dot on each stop (the start orange), made once on the phone and cached
 * (modules/apple-directions snapshot). No route lines: we only draw real routes. Until
 * it's ready, or with no stop coordinates (or no native module), the category icon shows.
 */
import { useEffect, useState } from 'react'
import { Image, StyleSheet, View } from 'react-native'
import { Landmark, MapPin, Palette, PiggyBank, ShoppingBag, Trees, Utensils, type LucideIcon } from 'lucide-react-native'
import type { Category } from '@breadcrumb/contracts'
import { colors, radius } from '@/theme/tokens'
import { AppleDirections } from '../../modules/apple-directions'

export type ThumbPlace = { latitude: number | null; longitude: number | null }

const CATEGORY_ICONS: Record<Category, LucideIcon> = {
  food_drink: Utensils,
  outdoors: Trees,
  arts_culture: Palette,
  shopping: ShoppingBag,
  attractions: Landmark,
  affordable: PiggyBank,
  other: MapPin,
}

/** Snapshots already made this session (file URLs), so lists don't flash the icon. */
const made = new Map<string, string>()

/** A short stable name for a trail's stops, so a moved stop gets a new snapshot. */
function snapshotKey(id: string, points: { latitude: number; longitude: number }[], size: number): string {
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
}: {
  id: string
  category: Category | null
  places?: ThumbPlace[]
  size?: number
}) {
  const points = (places ?? []).flatMap((p) =>
    p.latitude !== null && p.longitude !== null ? [{ latitude: p.latitude, longitude: p.longitude }] : [],
  )
  const key = points.length > 0 ? snapshotKey(id, points, size) : null
  const [uri, setUri] = useState<{ key: string; value: string } | null>(null)
  const ready = key ? (made.get(key) ?? (uri?.key === key ? uri.value : null)) : null

  useEffect(() => {
    if (!AppleDirections || !key || made.has(key)) return
    let cancelled = false
    AppleDirections.snapshot({
      key,
      latitudes: points.map((p) => p.latitude),
      longitudes: points.map((p) => p.longitude),
      width: size,
      height: size,
      dotHex: colors.ink,
      startHex: colors.crumbStrong,
    }).then(
      (value) => {
        if (!value) return
        made.set(key, value)
        if (!cancelled) setUri({ key, value })
      },
      () => undefined,
    )
    return () => {
      cancelled = true
    }
    // `key` covers the points and size.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])

  const Icon = CATEGORY_ICONS[category ?? 'other']
  return (
    <View style={[styles.tile, { width: size, height: size }]}>
      {ready ? (
        <Image source={{ uri: ready }} style={styles.image} accessibilityIgnoresInvertColors />
      ) : (
        <Icon size={Math.round(size * 0.4)} strokeWidth={1.75} color={colors.crumbStrong} />
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  tile: {
    borderRadius: radius.small,
    backgroundColor: colors.sand,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  image: { width: '100%', height: '100%' },
})
