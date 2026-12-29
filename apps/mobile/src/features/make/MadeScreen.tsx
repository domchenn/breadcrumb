/**
 * Make a trail's last step (prototype Make board, step 3): an orange check that pops in,
 * "Your itinerary is live" (or shared, saved as a draft, updated), the name and summary, then
 * "See it on your profile" and Done. Covers the whole screen. Used by src/app/make.tsx.
 */
import { StyleSheet, View } from 'react-native'
import Animated, { FadeIn, ZoomIn } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Check } from 'lucide-react-native'
import type { TrailVisibility } from '@breadcrumb/contracts'
import { AppText } from '@/components/AppText'
import { PressableScale } from '@/components/PressableScale'
import { colors, fonts, text } from '@/theme/tokens'

export type Made = { id: string; status: 'draft' | 'published'; visibility: TrailVisibility; updated: boolean }

function madeTitle(made: Made): string {
  if (made.status === 'draft') return 'Saved as a draft'
  if (made.updated) return 'Itinerary updated'
  if (made.visibility === 'friends') return 'Shared with friends'
  if (made.visibility === 'close_friends') return 'Shared with Close Friends'
  return 'Your itinerary is live'
}

export function MadeScreen({ made, name, summary, onMyTrails, onDone }: { made: Made; name: string; summary: string; onMyTrails: () => void; onDone: () => void }) {
  const insets = useSafeAreaInsets()
  return (
    <Animated.View entering={FadeIn.duration(250)} accessibilityViewIsModal style={[StyleSheet.absoluteFill, styles.screen, { paddingBottom: insets.bottom }]}>
      <Animated.View entering={ZoomIn.duration(260).delay(80)} style={styles.check}>
        <Check size={36} strokeWidth={3} color={colors.white} />
      </Animated.View>
      <AppText style={styles.title} accessibilityRole="header">
        {madeTitle(made)}
      </AppText>
      <AppText style={styles.summary}>
        {name} · {summary}
      </AppText>
      <View style={styles.actions}>
        <PressableScale accessibilityRole="button" onPress={onMyTrails} style={styles.primary}>
          <AppText style={styles.primaryText}>See it on your profile</AppText>
        </PressableScale>
        <PressableScale accessibilityRole="button" onPress={onDone} style={styles.secondary}>
          <AppText style={styles.secondaryText}>Done</AppText>
        </PressableScale>
      </View>
    </Animated.View>
  )
}

const styles = StyleSheet.create({
  screen: { zIndex: 30, backgroundColor: colors.white, alignItems: 'center', justifyContent: 'center', gap: 14, paddingHorizontal: 32 },
  check: { width: 76, height: 76, borderRadius: 38, backgroundColor: colors.crumb, alignItems: 'center', justifyContent: 'center' },
  title: { fontFamily: fonts.extrabold, fontSize: 26, letterSpacing: -0.8, color: colors.ink, textAlign: 'center' },
  summary: { fontFamily: fonts.regular, fontSize: text.base, lineHeight: 22, color: colors.ink2, textAlign: 'center' },
  actions: { alignSelf: 'stretch', gap: 10, marginTop: 18 },
  primary: { height: 54, borderRadius: 999, backgroundColor: colors.ink, alignItems: 'center', justifyContent: 'center' },
  primaryText: { fontFamily: fonts.bold, fontSize: text.lg, color: colors.white },
  secondary: { height: 50, alignItems: 'center', justifyContent: 'center' },
  secondaryText: { fontFamily: fonts.bold, fontSize: text.md, color: colors.ink },
})
