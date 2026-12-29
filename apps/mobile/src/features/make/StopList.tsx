/**
 * Make's stops in order (canvas board "Add an itinerary"): number, name, then how far it
 * is from the stop before (Apple's distance and time; a long walk is orange) and its note,
 * or Add note. Tap a stop for its note, photos, how you get there and Remove; its first
 * photo shows at the right; drag the grip to reorder (VoiceOver: Move up / Move down). Rows
 * are one fixed height so dragging can tell where a stop lands. Used by src/app/make.tsx.
 */
import { useEffect, useState } from 'react'
import { Image, Pressable, StyleSheet, View } from 'react-native'
import { Gesture, GestureDetector } from 'react-native-gesture-handler'
import Animated, { Easing, FadeIn, FadeOut, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated'
import { GripVertical } from 'lucide-react-native'
import { AppText } from '@/components/AppText'
import { tapLight } from '@/lib/haptics'
import { TRAVEL_LABELS } from '@/lib/trailFormat'
import { routedMode, routeMinutes, type TravelRoute } from '@/lib/travelRoutes'
import { colors, display, fonts, motion } from '@/theme/tokens'
import type { StopDraft } from './draft'
import { kindLabel } from './placeKinds'

const ROW = 78
/** A walk this long between two stops is pointed out. */
const LONG_WALK_SECONDS = 25 * 60

/** "0.4 mi, 9 min walk" (just the time when it's next door), or how you get there when Apple has no route for it. */
function legText(stop: StopDraft, route: TravelRoute | undefined): { text: string; long: boolean } {
  const mode = routedMode(stop.travelMode)
  if (!route || !mode) return { text: TRAVEL_LABELS[stop.travelMode], long: false }
  const miles = route.meters / 1609.344
  return { text: miles < 0.1 ? routeMinutes(route, mode) : `${miles.toFixed(1)} mi, ${routeMinutes(route, mode)}`, long: mode === 'walk' && route.seconds >= LONG_WALK_SECONDS }
}

const move = <T,>(list: T[], from: number, to: number): T[] => {
  const next = [...list]
  const [item] = next.splice(from, 1)
  next.splice(to, 0, item!)
  return next
}

export function StopList({
  stops,
  routes,
  onReorder,
  onOpen,
  onDragging,
}: {
  stops: StopDraft[]
  /** Apple's routes, keyed by the stop they arrive at. */
  routes: Record<string, TravelRoute>
  onReorder: (stops: StopDraft[]) => void
  onOpen: (index: number) => void
  /** The page stops scrolling while a stop is dragged. */
  onDragging: (dragging: boolean) => void
}) {
  const [drag, setDrag] = useState<{ from: number; to: number; dy: number } | null>(null)

  /** Where a row sits while another is dragged past it. */
  const slot = (i: number) => {
    if (!drag || i === drag.from) return i
    if (drag.from < i && i <= drag.to) return i - 1
    if (drag.to <= i && i < drag.from) return i + 1
    return i
  }

  return (
    <View style={{ height: stops.length * ROW }} accessibilityRole="list">
      {stops.map((stop, i) => (
        <StopRow
          key={stop.key}
          stop={stop}
          number={slot(i) + (drag?.from === i ? drag.to - i : 0) + 1}
          leg={i > 0 ? legText(stop, routes[stop.key]) : null}
          y={drag?.from === i ? i * ROW + drag.dy : slot(i) * ROW}
          dragged={drag?.from === i}
          onOpen={() => onOpen(i)}
          onMove={stops.length > 1 ? (by) => stops[i + by] && onReorder(move(stops, i, i + by)) : undefined}
          onDragStart={() => {
            tapLight()
            onDragging(true)
            setDrag({ from: i, to: i, dy: 0 })
          }}
          onDrag={(dy) => {
            const to = Math.max(0, Math.min(stops.length - 1, Math.round(i + dy / ROW)))
            if (drag && drag.to !== to) tapLight()
            setDrag({ from: i, to, dy })
          }}
          onDragEnd={() => {
            onDragging(false)
            if (drag && drag.to !== drag.from) onReorder(move(stops, drag.from, drag.to))
            setDrag(null)
          }}
        />
      ))}
    </View>
  )
}

function StopRow({
  stop,
  number,
  leg,
  y,
  dragged,
  onOpen,
  onMove,
  onDragStart,
  onDrag,
  onDragEnd,
}: {
  stop: StopDraft
  number: number
  leg: { text: string; long: boolean } | null
  y: number
  dragged: boolean
  onOpen: () => void
  /** Moves the stop one place (VoiceOver); undefined with a single stop. */
  onMove?: (by: -1 | 1) => void
  onDragStart: () => void
  onDrag: (dy: number) => void
  onDragEnd: () => void
}) {
  const top = useSharedValue(y)
  useEffect(() => {
    top.set(dragged ? y : withTiming(y, { duration: motion.settle, easing: Easing.out(Easing.cubic) }))
  }, [top, y, dragged])
  const placed = useAnimatedStyle(() => ({ transform: [{ translateY: top.get() }] }))

  const pan = Gesture.Pan()
    .runOnJS(true)
    .minDistance(0)
    .onBegin(onDragStart)
    .onUpdate((e) => onDrag(e.translationY))
    .onFinalize(onDragEnd)

  const note = stop.crumb.trim()
  const where = [kindLabel(stop.kind), stop.neighborhood].filter(Boolean).join(' · ')
  const first = stop.photos[0]

  return (
    <Animated.View entering={FadeIn.duration(motion.base)} exiting={FadeOut.duration(motion.fast)} style={[styles.row, dragged && styles.dragged, placed]}>
      <Pressable accessibilityRole="button" accessibilityLabel={`${number}. ${stop.placeName}`} accessibilityHint="Note, photos, how you get there, remove" onPress={onOpen} style={styles.main}>
        <AppText style={styles.number}>{number}</AppText>
        <View style={styles.flex}>
          <AppText style={styles.name} numberOfLines={1}>
            {stop.placeName}
          </AppText>
          <AppText style={styles.line} numberOfLines={1}>
            {leg ? <AppText style={[styles.line, leg.long && styles.long]}>{leg.text}</AppText> : where}
            {leg || where ? ' · ' : ''}
            {note || <AppText style={[styles.line, styles.addNote]}>Add note</AppText>}
          </AppText>
        </View>
      </Pressable>
      {first ? (
        <Pressable accessibilityRole="button" accessibilityLabel={`${stop.photos.length === 1 ? '1 photo' : `${stop.photos.length} photos`} of ${stop.placeName}`} onPress={onOpen}>
          <Image source={{ uri: first.uri }} style={styles.thumb} accessibilityIgnoresInvertColors />
        </Pressable>
      ) : null}
      {onMove ? (
        <GestureDetector gesture={pan}>
          <View
            collapsable={false}
            accessible
            accessibilityRole="adjustable"
            accessibilityLabel={`Reorder ${stop.placeName}`}
            accessibilityActions={[
              { name: 'increment', label: 'Move up' },
              { name: 'decrement', label: 'Move down' },
            ]}
            onAccessibilityAction={(e) => onMove(e.nativeEvent.actionName === 'increment' ? -1 : 1)}
            style={styles.grip}
          >
            <GripVertical size={20} strokeWidth={1.9} color={colors.muted} />
          </View>
        </GestureDetector>
      ) : null}
    </Animated.View>
  )
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  row: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    height: ROW,
    paddingLeft: 20,
    paddingRight: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: colors.white,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.line,
  },
  dragged: { zIndex: 2, shadowColor: colors.ink, shadowOpacity: 0.16, shadowRadius: 12, shadowOffset: { width: 0, height: 4 } },
  main: { flex: 1, minWidth: 0, height: '100%', flexDirection: 'row', alignItems: 'center', gap: 8 },
  number: { width: 20, fontFamily: fonts.regular, fontSize: 15, color: colors.muted },
  name: { fontFamily: display.semibold, fontSize: 18, lineHeight: 25, letterSpacing: display.tracking(18), color: colors.ink },
  line: { fontFamily: fonts.regular, fontSize: 15, lineHeight: 21, color: colors.muted },
  long: { fontFamily: fonts.semibold, color: colors.crumbStrong },
  addNote: { color: colors.ink2 },
  thumb: { width: 48, height: 48, borderRadius: 10, backgroundColor: colors.sand },
  grip: { width: 36, height: ROW, alignItems: 'center', justifyContent: 'center' },
})
