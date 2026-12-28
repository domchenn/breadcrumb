/**
 * The top bar's title swap from the prototype boards: when the page scrolls, the big
 * title fades, drifts up and shrinks toward its left edge while a small centred title
 * fades in from just below; scrolling back reverses it (200 ms; instant with Reduce
 * Motion). Fills the bar row; put buttons after it. The small title takes taps once shown
 * (Home's city opens the location picker). Used by Explore ("breadcrumb" →
 * "Boston"), My Trails and You.
 */
import { useEffect, type ReactNode } from 'react'
import { StyleSheet, View } from 'react-native'
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated'

export function HeaderSwap({
  collapsed,
  big,
  small,
  balance = 0,
  align = 'center',
  duration = 200,
}: {
  collapsed: boolean
  big?: ReactNode
  small: ReactNode
  /** How much wider the bar is on the right than the left (its buttons), so the small title centres on the screen. */
  balance?: number
  /** Where the small title sits: centred on the screen (default) or at the left, where the big one was. */
  align?: 'center' | 'left'
  /** Length of the swap in ms (Home uses a quicker one). */
  duration?: number
}) {
  const reduceMotion = useReducedMotion()
  const p = useSharedValue(collapsed ? 1 : 0)

  useEffect(() => {
    p.set(reduceMotion ? (collapsed ? 1 : 0) : withTiming(collapsed ? 1 : 0, { duration }))
  }, [collapsed, p, reduceMotion, duration])

  const bigStyle = useAnimatedStyle(() => ({
    opacity: 1 - p.get(),
    transform: [{ translateY: -6 * p.get() }, { scale: 1 - 0.1 * p.get() }],
  }))
  const smallStyle = useAnimatedStyle(() => ({
    opacity: p.get(),
    transform: [{ translateY: 6 * (1 - p.get()) }],
  }))

  return (
    <View style={styles.row}>
      {big ? (
        <Animated.View style={[styles.big, bigStyle]} pointerEvents={collapsed ? 'none' : 'auto'} accessibilityElementsHidden={collapsed}>
          {big}
        </Animated.View>
      ) : null}
      <Animated.View style={[styles.small, align === 'left' ? styles.smallLeft : { right: -balance }, smallStyle]} pointerEvents={collapsed ? 'box-none' : 'none'} accessibilityElementsHidden={!collapsed}>
        {small}
      </Animated.View>
    </View>
  )
}

const styles = StyleSheet.create({
  smallLeft: { right: 0, alignItems: 'flex-start' },
  row: { flex: 1, alignSelf: 'stretch', justifyContent: 'center' },
  big: { transformOrigin: 'left center' },
  small: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
})
