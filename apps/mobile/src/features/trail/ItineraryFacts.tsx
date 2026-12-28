/**
 * The three facts under an itinerary's header, always the same three in the same order
 * (owner, 2026-12-28): how long it takes, what it costs, and getting around (the distance
 * when Apple has routed every leg, else how you travel, e.g. "T, walk"). A dash means the
 * creator didn't say; nothing is guessed. Used by TrailPage.
 */
import { StyleSheet, View } from 'react-native'
import { CircleDollarSign, Clock, Route, type LucideIcon } from 'lucide-react-native'
import type { TrailDetail, TravelMode } from '@breadcrumb/contracts'
import { AppText } from '@/components/AppText'
import { formatCost, formatMinutes } from '@/lib/trailFormat'
import type { TravelRoute } from '@/lib/travelRoutes'
import { colors, system } from '@/theme/tokens'

const MODE_WORDS: Record<TravelMode, string> = { walk: 'Walk', bike: 'Bike', bus: 'Bus', train: 'T', ferry: 'Ferry', drive: 'Drive' }
const MOVING: Record<TravelMode, string> = { walk: 'Walking', bike: 'Biking', bus: 'By bus', train: 'On the T', ferry: 'By ferry', drive: 'Driving' }

/** "0.6 mi" / "Walking", "T, walk" / "Getting around", or a dash when unknown. */
function gettingAround(trail: TrailDetail, routes: Record<string, TravelRoute>): { value: string; label: string } {
  const legs = trail.stops.slice(1)
  const modes = [...new Set(legs.flatMap((s) => (s.travelModeToStop ? [s.travelModeToStop] : [])))]
  const only = modes.length === 1 ? modes[0]! : null
  if (modes.length === 0) return { value: '–', label: 'Getting around' }
  if (legs.every((s) => routes[s.id])) {
    const miles = legs.reduce((sum, s) => sum + routes[s.id]!.meters, 0) / 1609.344
    return { value: `${miles < 10 ? miles.toFixed(1) : Math.round(miles)} mi`, label: only ? MOVING[only] : modes.map((m) => MODE_WORDS[m]).join(', ') }
  }
  return { value: modes.map((m) => MODE_WORDS[m]).join(', '), label: 'Getting around' }
}

export function ItineraryFacts({ trail, routes }: { trail: TrailDetail; routes: Record<string, TravelRoute> }) {
  const around = gettingAround(trail, routes)
  return (
    <View style={styles.row}>
      <Fact icon={Clock} value={trail.estimatedMinutes !== null ? formatMinutes(trail.estimatedMinutes) : '–'} label="Total time" />
      <Fact icon={CircleDollarSign} value={trail.estimatedCost !== null ? formatCost(trail.estimatedCost) : '–'} label="Per person" />
      <Fact icon={Route} value={around.value} label={around.label} />
    </View>
  )
}

function Fact({ icon: Icon, value, label }: { icon: LucideIcon; value: string; label: string }) {
  return (
    <View style={styles.fact} accessible accessibilityLabel={`${label}: ${value === '–' ? 'not given' : value}`}>
      <Icon size={22} strokeWidth={1.9} color={colors.crumbStrong} />
      <AppText style={styles.value} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>
        {value}
      </AppText>
      <AppText style={styles.label} numberOfLines={1}>
        {label}
      </AppText>
    </View>
  )
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 8, paddingHorizontal: 20, paddingBottom: 20 },
  fact: { flex: 1, alignItems: 'center', paddingHorizontal: 4 },
  value: { ...system.semibold, fontSize: 17, lineHeight: 22, color: colors.ink, marginTop: 6 },
  label: { ...system.regular, fontSize: 13, lineHeight: 17, color: colors.muted, marginTop: 1 },
})
