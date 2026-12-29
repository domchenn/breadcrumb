/**
 * You → Badges (prototype You board): the neighborhoods you've explored, then a three-across grid of badges, each an icon in a
 * circle (orange when earned; faded grey when not), its name and a line under it. The
 * board's set, worked out on the phone from data You already loads: First photo,
 * Itinerary maker (published one), a neighborhood regular (3 finished
 * in one), Night owl (finished after 9pm, Boston time) and Ten itineraries. The board's
 * Café hopper needs stop categories the app doesn't store, so it isn't shown.
 */
import { StyleSheet, View } from 'react-native'
import { Footprints, MapPin, Moon, Route, Trophy, type LucideIcon } from 'lucide-react-native'
import type { FinishedTrail, MyPhoto } from '@breadcrumb/contracts'
import { AppText } from '@/components/AppText'
import { colors, fonts, text } from '@/theme/tokens'
import { computeBadges } from './computeBadges'

const REGULAR = 3
const shortDate = (iso: string) => new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
const bostonHour = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', hour: 'numeric', hourCycle: 'h23' })

type Tile = { name: string; sub: string; icon: LucideIcon; earned: boolean }

/** The neighborhood you've finished the most trails in, and how many. */
function topNeighborhood(trails: FinishedTrail[]): { name: string; count: number } | null {
  const counts = new Map<string, { name: string; count: number }>()
  for (const t of trails) {
    const name = t.neighborhood?.trim()
    if (!name) continue
    const entry = counts.get(name.toLowerCase()) ?? { name, count: 0 }
    entry.count++
    counts.set(name.toLowerCase(), entry)
  }
  return [...counts.values()].sort((a, b) => b.count - a.count)[0] ?? null
}

export function badgeTiles(finished: FinishedTrail[], photos: MyPhoto[], published: number): Tile[] {
  const b = computeBadges(finished)
  const ten = b.milestones.find((m) => m.id === 'ten')
  const firstPhoto = photos[photos.length - 1] // newest first
  const top = topNeighborhood(finished)
  const owl = [...finished]
    .sort((a, c) => a.completedAt.localeCompare(c.completedAt))
    .find((t) => {
      const hour = Number(bostonHour.format(new Date(t.completedAt)))
      return hour >= 21 || hour < 4
    })
  return [
    { name: 'First photo', sub: firstPhoto ? shortDate(firstPhoto.createdAt) : 'Add a photo at a stop', icon: Footprints, earned: Boolean(firstPhoto) },
    { name: 'Itinerary maker', sub: published > 0 ? 'Posted an itinerary' : 'Post an itinerary', icon: Route, earned: published > 0 },
    {
      name: top ? `${top.name} regular` : 'Regular',
      sub: !top ? `${REGULAR} itineraries in one neighborhood` : top.count >= REGULAR ? `${top.count} itineraries in ${top.name}` : `${top.count} of ${REGULAR} itineraries in ${top.name}`,
      icon: MapPin,
      earned: (top?.count ?? 0) >= REGULAR,
    },
    { name: 'Night owl', sub: owl ? shortDate(owl.completedAt) : 'Finish one after 9pm', icon: Moon, earned: Boolean(owl) },
    { name: 'Ten itineraries', sub: ten?.reachedAt ? shortDate(ten.reachedAt) : `${b.finished} of 10 done`, icon: Trophy, earned: Boolean(ten?.reachedAt) },
  ]
}

export function Badges({ finished, photos, published }: { finished: FinishedTrail[]; photos: MyPhoto[]; published: number }) {
  const tiles = badgeTiles(finished, photos, published)
  const { neighborhoods } = computeBadges(finished)
  return (
    <View>
      {neighborhoods.length > 0 ? (
        <View style={styles.explored}>
          <AppText style={styles.exploredTitle}>
            {neighborhoods.length} {neighborhoods.length === 1 ? 'neighborhood' : 'neighborhoods'} explored
          </AppText>
          <AppText style={styles.exploredNames}>{neighborhoods.join(', ')}</AppText>
        </View>
      ) : null}
      <View style={styles.grid}>
        {tiles.map(({ name, sub, icon: Icon, earned }) => (
          <View key={name} style={[styles.tile, !earned && styles.off]} accessibilityLabel={`${name}, ${earned ? 'earned' : 'not yet'}. ${sub}`}>
            <View style={[styles.circle, earned ? styles.circleOn : styles.circleOff]}>
              <Icon size={28} strokeWidth={1.9} color={earned ? colors.crumbStrong : colors.muted} />
            </View>
            <View style={styles.words}>
              <AppText style={styles.name}>{name}</AppText>
              <AppText style={styles.sub}>{sub}</AppText>
            </View>
          </View>
        ))}
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  explored: { gap: 2, paddingHorizontal: 4, paddingTop: 4, paddingBottom: 16 },
  exploredTitle: { fontFamily: fonts.bold, fontSize: text.md, color: colors.ink },
  exploredNames: { fontFamily: fonts.regular, fontSize: 14, lineHeight: 19, color: colors.muted },
  grid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 18, paddingTop: 8 },
  tile: { width: '33.33%', alignItems: 'center', gap: 8, paddingHorizontal: 5 },
  off: { opacity: 0.55 },
  circle: { width: 72, height: 72, borderRadius: 36, alignItems: 'center', justifyContent: 'center' },
  circleOn: { backgroundColor: colors.crumbTint },
  circleOff: { backgroundColor: colors.paper },
  words: { gap: 2, alignItems: 'center' },
  name: { fontFamily: fonts.bold, fontSize: text.sm, color: colors.ink, textAlign: 'center' },
  sub: { fontFamily: fonts.regular, fontSize: text.xxs, color: colors.muted, textAlign: 'center' },
})
