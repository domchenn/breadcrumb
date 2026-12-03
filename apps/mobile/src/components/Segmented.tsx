/**
 * A segmented switch like iOS's: equal segments on a sand track, with a white thumb that
 * slides to the chosen one (eased, no bounce; instant with Reduce Motion). Used for Explore's
 * Discover / Friends and the filter sheet's Sort. Each segment is a tab for VoiceOver,
 * and changing it gives a light haptic.
 */
import { useEffect, useState } from 'react'
import { Pressable, StyleSheet, View } from 'react-native'
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated'
import { tapLight } from '@/lib/haptics'
import { colors, fonts, motion, text } from '@/theme/tokens'
import { AppText } from './AppText'

const PAD = 3

export function Segmented<T extends string>({
  options,
  value,
  onChange,
  size = 'md',
}: {
  options: readonly { value: T; label: string }[]
  value: T
  onChange: (value: T) => void
  size?: 'sm' | 'md'
}) {
  const reduceMotion = useReducedMotion()
  const [trackWidth, setTrackWidth] = useState(0)
  const index = Math.max(0, options.findIndex((o) => o.value === value))
  const position = useSharedValue(index)
  const segment = trackWidth > 0 ? (trackWidth - PAD * 2) / options.length : 0

  useEffect(() => {
    position.set(reduceMotion ? index : withTiming(index, { duration: motion.settle, easing: Easing.out(Easing.cubic) }))
  }, [index, position, reduceMotion])

  const thumb = useAnimatedStyle(() => ({ width: segment, transform: [{ translateX: position.get() * segment }] }))

  return (
    <View
      accessibilityRole="tablist"
      onLayout={(e) => setTrackWidth(e.nativeEvent.layout.width)}
      style={[styles.track, size === 'sm' && styles.trackSm]}
    >
      {segment > 0 ? <Animated.View style={[styles.thumb, thumb]} /> : null}
      {options.map((o) => {
        const on = o.value === value
        return (
          <Pressable
            key={o.value}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            onPress={() => {
              if (on) return
              tapLight()
              onChange(o.value)
            }}
            style={styles.segment}
          >
            <AppText style={[styles.label, size === 'sm' && styles.labelSm, on && styles.labelOn]}>{o.label}</AppText>
          </Pressable>
        )
      })}
    </View>
  )
}

const styles = StyleSheet.create({
  track: { flexDirection: 'row', height: 40, padding: PAD, borderRadius: 999, backgroundColor: colors.sand },
  trackSm: { height: 36 },
  thumb: {
    position: 'absolute',
    top: PAD,
    bottom: PAD,
    left: PAD,
    borderRadius: 999,
    backgroundColor: colors.white,
    shadowColor: colors.ink,
    shadowOpacity: 0.1,
    shadowRadius: 3,
    shadowOffset: { width: 0, height: 1 },
  },
  segment: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  label: { fontFamily: fonts.semibold, fontSize: text.base, color: colors.ink2 },
  labelSm: { fontSize: 14 },
  labelOn: { color: colors.ink },
})
