/**
 * The dark pill floating above the tab bar that switches a list to its map ("Map") and
 * back ("List"). `hidden` fades it out (0.25 s). Its position comes from TAB_BAR_TOP,
 * which is exported for anything else that has to clear the bar. Used by Home and by
 * Saved's Places tab.
 */
import { useEffect } from 'react'
import { StyleSheet } from 'react-native'
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated'
import { initialWindowMetrics } from 'react-native-safe-area-context'
import { List, Map as MapIcon } from 'lucide-react-native'
import { colors, fonts } from '@/theme/tokens'
import { AppText } from './AppText'
import { PressableScale } from './PressableScale'

/**
 * Top of iOS's floating tab bar, from the bottom of the screen: the home indicator's
 * inset plus 56. Taken from the window's insets, because a tab's own bottom inset already
 * includes the bar.
 */
export const TAB_BAR_TOP = (initialWindowMetrics?.insets.bottom ?? 0) + 56

export function MapPill({ shows = 'map', hidden = false, onPress }: { shows?: 'map' | 'list'; hidden?: boolean; onPress: () => void }) {
  const opacity = useSharedValue(hidden ? 0 : 1)
  useEffect(() => {
    opacity.set(withTiming(hidden ? 0 : 1, { duration: 250 }))
  }, [hidden, opacity])
  const fade = useAnimatedStyle(() => ({ opacity: opacity.get() }))
  const Icon = shows === 'map' ? MapIcon : List
  return (
    <Animated.View style={[styles.wrap, fade]} pointerEvents={hidden ? 'none' : 'box-none'} accessibilityElementsHidden={hidden}>
      <PressableScale accessibilityRole="button" accessibilityLabel={`Show the ${shows}`} haptic onPress={onPress} style={styles.pill}>
        <Icon size={17} strokeWidth={2.25} color={colors.white} />
        <AppText style={styles.text}>{shows === 'map' ? 'Map' : 'List'}</AppText>
      </PressableScale>
    </Animated.View>
  )
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 0, right: 0, bottom: TAB_BAR_TOP + 8, alignItems: 'center' },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    height: 44,
    paddingHorizontal: 18,
    borderRadius: 999,
    backgroundColor: colors.ink,
    shadowColor: colors.ink,
    shadowOpacity: 0.24,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 8 },
  },
  text: { fontFamily: fonts.bold, fontSize: 14, color: colors.white },
})
