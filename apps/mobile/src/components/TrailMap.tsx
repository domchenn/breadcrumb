/**
 * Map of one itinerary (muted Apple Maps through react-native-maps): each stop is an
 * orange dot with its number and its name beside it, zoomed to fit, with the real walking,
 * cycling and driving routes between them from Apple (`routes`, from useStopRoutes). Legs
 * without a real route get no line: never straight lines (PRD §5.5). `showsUser` shows your
 * blue dot, read on the phone only and never stored. Renders nothing without coordinates.
 * Used by TrailPage (still, at the top; full screen when tapped).
 */
import { useMemo, useRef } from 'react'
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native'
import MapView, { Marker, Polyline, type LatLng } from 'react-native-maps'
import type { TrailStop } from '@breadcrumb/contracts'
import type { TravelRoute } from '@/lib/travelRoutes'
import { colors, system } from '@/theme/tokens'
import { AppText } from './AppText'

type Pin = { id: string; number: number; name: string; coordinate: LatLng }

/** Stops with coordinates, numbered by their place in the trail. */
export function mappableStops(stops: TrailStop[]): Pin[] {
  return stops.flatMap((stop, i) =>
    stop.latitude !== null && stop.longitude !== null
      ? [{ id: stop.id, number: i + 1, name: stop.placeName, coordinate: { latitude: stop.latitude, longitude: stop.longitude } }]
      : [],
  )
}

/** Whether a pin's name goes above it: when the nearest other pin is just below. */
function labelAbove(pin: Pin, pins: Pin[]): boolean {
  const dy = (p: Pin) => p.coordinate.latitude - pin.coordinate.latitude
  const dx = (p: Pin) => (p.coordinate.longitude - pin.coordinate.longitude) * 0.74
  const others = pins.filter((p) => p.id !== pin.id).sort((a, b) => Math.hypot(dx(a), dy(a)) - Math.hypot(dx(b), dy(b)))
  return others[0] !== undefined && dy(others[0]) < 0
}

/**
 * The pin is in the middle of a fixed-size box, which Apple Maps centers on the stop. The box
 * needs collapsable={false}: flattened away, the pin lands off by its place in the box.
 */
const BOX = { width: 132, height: 92 }

const EDGE = { top: 90, right: 50, bottom: 50, left: 50 }

export function TrailMap({
  stops,
  routes = {},
  showsUser = false,
  style,
  edgePadding = EDGE,
  interactive = true,
}: {
  stops: TrailStop[]
  /** Real walking, cycling and driving routes, keyed by the stop they arrive at. */
  routes?: Record<string, TravelRoute>
  showsUser?: boolean
  style?: StyleProp<ViewStyle>
  edgePadding?: typeof EDGE
  /** False for a still map inside a scrolling page, so dragging it scrolls the page. */
  interactive?: boolean
}) {
  const ref = useRef<MapView>(null)
  const pins = useMemo(() => mappableStops(stops), [stops])
  if (pins.length === 0) return null

  const first = pins[0]!.coordinate
  const fit = () => {
    if (pins.length > 1) ref.current?.fitToCoordinates(pins.map((p) => p.coordinate), { edgePadding, animated: false })
  }

  return (
    <MapView
      ref={ref}
      style={style}
      initialRegion={{ ...first, latitudeDelta: 0.01, longitudeDelta: 0.01 }}
      onMapReady={fit}
      showsUserLocation={showsUser}
      showsPointsOfInterests={false}
      showsCompass={false}
      toolbarEnabled={false}
      userInterfaceStyle="light"
      mapType="mutedStandard"
      scrollEnabled={interactive}
      zoomEnabled={interactive}
      rotateEnabled={interactive}
      pitchEnabled={false}
      accessibilityLabel="Map of the itinerary's stops, numbered in order"
    >
      {stops.map((stop) => {
        const route = routes[stop.id]
        if (!route) return null
        return (
          <Polyline key={stop.id} coordinates={route.coordinates} strokeColor={colors.crumbStrong} strokeWidth={5} lineCap="round" lineJoin="round" />
        )
      })}
      {pins.map((pin) => {
        const above = labelAbove(pin, pins)
        const label = (
          <AppText style={styles.label} numberOfLines={2}>
            {pin.name}
          </AppText>
        )
        return (
          <Marker key={pin.id} coordinate={pin.coordinate} tracksViewChanges={false}>
            <View collapsable={false} style={styles.marker} accessibilityLabel={`Stop ${pin.number}, ${pin.name}`}>
              <View style={[styles.labelSlot, styles.labelTop]}>{above ? label : null}</View>
              <View style={styles.pin}>
                <AppText style={styles.number}>{pin.number}</AppText>
              </View>
              <View style={styles.labelSlot}>{above ? null : label}</View>
            </View>
          </Marker>
        )
      })}
    </MapView>
  )
}

const styles = StyleSheet.create({
  /** The pin sits in the middle, with equal room above and below, so it stays on the spot. */
  marker: { ...BOX, alignItems: 'center' },
  labelSlot: { height: 34, justifyContent: 'flex-start', paddingTop: 1 },
  labelTop: { justifyContent: 'flex-end', paddingTop: 0, paddingBottom: 1 },
  label: {
    ...system.semibold,
    fontSize: 13,
    lineHeight: 15,
    textAlign: 'center',
    color: colors.ink,
    textShadowColor: colors.white,
    textShadowRadius: 3,
    textShadowOffset: { width: 0, height: 0 },
  },
  pin: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: colors.crumbStrong,
    borderWidth: 2,
    borderColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  number: { ...system.semibold, fontSize: 12, lineHeight: 15, color: colors.white },
})
