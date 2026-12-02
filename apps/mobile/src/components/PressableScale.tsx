/**
 * The app's tappable surface: shrinks slightly while pressed and eases back on release
 * (no spring, so it never bounces), so every button and card feels physical. With Reduce Motion on it
 * dims instead of moving. `haptic` adds a light tap on press. Use it instead of raw
 * Pressable for anything visible you can tap.
 */
import type { ReactNode } from 'react'
import { Pressable, type PressableProps, type StyleProp, type ViewStyle } from 'react-native'
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated'
import { tapLight } from '@/lib/haptics'
import { motion } from '@/theme/tokens'

const AnimatedPressable = Animated.createAnimatedComponent(Pressable)

type Props = Omit<PressableProps, 'style' | 'children'> & {
  style?: StyleProp<ViewStyle>
  children?: ReactNode
  /** How small it gets while pressed (default motion.pressScale). */
  scaleTo?: number
  /** A light haptic tap on press. */
  haptic?: boolean
}

export function PressableScale({ style, children, scaleTo = motion.pressScale, haptic = false, onPressIn, onPressOut, onPress, disabled, ...rest }: Props) {
  const reduceMotion = useReducedMotion()
  const pressed = useSharedValue(0)

  const animated = useAnimatedStyle(() =>
    reduceMotion
      ? { opacity: 1 - pressed.get() * 0.3 }
      : { transform: [{ scale: 1 - pressed.get() * (1 - scaleTo) }] },
  )

  return (
    <AnimatedPressable
      {...rest}
      disabled={disabled}
      onPressIn={(e) => {
        pressed.set(withTiming(1, { duration: reduceMotion ? motion.fast : 90, easing: Easing.out(Easing.quad) }))
        onPressIn?.(e)
      }}
      onPressOut={(e) => {
        pressed.set(withTiming(0, { duration: reduceMotion ? motion.fast : motion.settle, easing: Easing.out(Easing.cubic) }))
        onPressOut?.(e)
      }}
      onPress={(e) => {
        if (haptic) tapLight()
        onPress?.(e)
      }}
      style={[style, animated]}
    >
      {children}
    </AnimatedPressable>
  )
}
