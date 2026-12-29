/**
 * Map of one itinerary (muted Apple Maps through react-native-maps): each stop is an
 * orange dot with its number and its name beside it, zoomed to fit, with the real walking,
 * cycling and driving routes between them from Apple (`routes`, from useStopRoutes). Legs
 * without a real route get no line: never straight lines (PRD §5.5). `showsUser` shows your
 * blue dot, read on the phone only and never stored. Renders nothing without coordinates.
 * Zooms again when the stops change. Used by TrailPage and Make (still, on the page; full
 * screen when tapped), and for saved places (`numbered` off, pins open the place).
 */
import { useEffect, useMemo, useRef } from 'react'
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native'
import MapView, { Marker, Polyline, type LatLng } from 'react-native-maps'
import type { TrailStop } from '@breadcrumb/contracts'
import type { TravelRoute } from '@/lib/travelRoutes'
import { colors, fonts } from '@/theme/tokens'
import { AppText } from './AppText'

type Pin = { id: string; number: number; name: string; coordinate: LatLng }

/** What the map needs of a stop: a trail's stops, or the stops of one being made. */
export type MapStop = Pick<TrailStop, 'id' | 'placeName' | 'latitude' | 'longitude'>

/** Stops with coordinates, numbered by their place in the trail. */
export function mappableStops(stops: MapStop[]): Pin[] {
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

/** How much of the map shows around a single stop. */
const CLOSE = { latitudeDelta: 0.01, longitudeDelta: 0.01 }

const EDGE = { top: 90, right: 50, bottom: 50, left: 50 }

export function TrailMap({
  stops,
  routes = {},
  showsUser = false,
  style,
  edgePadding = EDGE,
  interactive = true,
  names = true,
  numbered = true,
  onPressStop,
}: {
  stops: MapStop[]
  /** Real walking, cycling and driving routes, keyed by the stop they arrive at. */
  routes?: Record<string, TravelRoute>
  showsUser?: boolean
  style?: StyleProp<ViewStyle>
  edgePadding?: typeof EDGE
  /** False for a still map inside a scrolling page, so dragging it scrolls the page. */
  interactive?: boolean
  /** False for numbers only, where a list beside the map names the stops. */
  names?: boolean
  /** False for places on their own, which have no order. */
  numbered?: boolean
  /** Tapping a pin; gets the stop's id. */
  onPressStop?: (id: string) => void
}) {
  const ref = useRef<MapView>(null)
  const pins = useMemo(() => mappableStops(stops), [stops])
  const ready = useRef(false)
  const fit = (animated: boolean) => {
    if (pins.length > 1) ref.current?.fitToCoordinates(pins.map((p) => p.coordinate), { edgePadding, animated })
    else if (pins[0]) ref.current?.animateToRegion({ ...pins[0].coordinate, ...CLOSE }, animated ? 300 : 0)
  }

  // Make adds, removes and reorders stops while the map is up: keep them all in view.
  const places = pins.map((p) => `${p.coordinate.latitude},${p.coordinate.longitude}`).join('|')
  useEffect(() => {
    if (ready.current) fit(true)
    // `places` captures what fitting depends on.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [places])

  if (pins.length === 0) return null
  const first = pins[0]!.coordinate

  return (
    <MapView
      ref={ref}
      style={style}
      initialRegion={{ ...first, ...CLOSE }}
      onMapReady={() => {
        ready.current = true
        fit(false)
      }}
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
      accessibilityLabel={numbered ? "Map of the itinerary's stops, numbered in order" : 'Map of places'}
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
        const label = names ? (
          <AppText style={styles.label} numberOfLines={2}>
            {pin.name}
          </AppText>
        ) : null
        return (
          // Keyed by what it draws, since a still marker only draws once.
          <Marker key={`${pin.id}-${pin.number}-${above}`} coordinate={pin.coordinate} tracksViewChanges={false} onPress={onPressStop && (() => onPressStop(pin.id))}>
            <View collapsable={false} style={styles.marker} accessibilityLabel={numbered ? `Stop ${pin.number}, ${pin.name}` : pin.name}>
              <View style={[styles.labelSlot, styles.labelTop]}>{above ? label : null}</View>
              <View style={styles.pin}>
                {numbered ? <AppText style={styles.number}>{pin.number}</AppText> : null}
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
    fontFamily: fonts.semibold,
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
  number: { fontFamily: fonts.semibold, fontSize: 12, lineHeight: 15, color: colors.white },
})
