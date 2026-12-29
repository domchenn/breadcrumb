/**
 * The three facts in an itinerary's header, always the same three in the same order: how
 * long it takes, what it costs per person, and getting around. One small grey line with
 * icons, right-aligned across from the day, because they're handy rather than the main thing (owner, 2026-12-28). A dash
 * means the creator didn't say; nothing is guessed. Used by TrailPage.
 */
import { StyleSheet, View } from 'react-native'
import { CircleDollarSign, Clock, Route, type LucideIcon } from 'lucide-react-native'
import type { TrailDetail, TravelMode } from '@breadcrumb/contracts'
import { AppText } from '@/components/AppText'
import { formatCost, formatMinutes } from '@/lib/trailFormat'
import type { TravelRoute } from '@/lib/travelRoutes'
import { colors, fonts } from '@/theme/tokens'

const MODE_WORDS: Record<TravelMode, string> = { walk: 'Walk', bike: 'Bike', bus: 'Bus', train: 'T', ferry: 'Ferry', drive: 'Drive' }
const TRIPS: Record<TravelMode, string> = { walk: 'walk', bike: 'bike ride', bus: 'by bus', train: 'on the T', ferry: 'by ferry', drive: 'drive' }

/** "0.6 mi walk", "2.1 mi" on mixed legs, "T, Walk" without every route, or a dash when unknown. */
function gettingAround(trail: TrailDetail, routes: Record<string, TravelRoute>): string {
  const legs = trail.stops.slice(1)
  const modes = [...new Set(legs.flatMap((s) => (s.travelModeToStop ? [s.travelModeToStop] : [])))]
  if (modes.length === 0) return '–'
  if (!legs.every((s) => routes[s.id])) return modes.map((m) => MODE_WORDS[m]).join(', ')
  const miles = legs.reduce((sum, s) => sum + routes[s.id]!.meters, 0) / 1609.344
  const distance = `${miles < 10 ? miles.toFixed(1) : Math.round(miles)} mi`
  return modes.length === 1 ? `${distance} ${TRIPS[modes[0]!]}` : distance
}

export function ItineraryFacts({ trail, routes }: { trail: TrailDetail; routes: Record<string, TravelRoute> }) {
  return (
    <View style={styles.row}>
      <Fact icon={Clock} label="Total time" value={trail.estimatedMinutes !== null ? formatMinutes(trail.estimatedMinutes) : '–'} />
      <Fact icon={CircleDollarSign} label="Cost per person" value={trail.estimatedCost !== null ? formatCost(trail.estimatedCost) : '–'} />
      <Fact icon={Route} label="Getting around" value={gettingAround(trail, routes)} />
    </View>
  )
}

function Fact({ icon: Icon, value, label }: { icon: LucideIcon; value: string; label: string }) {
  return (
    <View style={styles.fact} accessible accessibilityLabel={`${label}: ${value === '–' ? 'not given' : value}`}>
      <Icon size={15} strokeWidth={2} color={colors.muted} />
      <AppText style={styles.value}>{value}</AppText>
    </View>
  )
}

const styles = StyleSheet.create({
  row: { flex: 1, flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-end', columnGap: 14, rowGap: 4 },
  fact: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  value: { fontFamily: fonts.regular, fontSize: 14, lineHeight: 19, color: colors.ink2 },
})
