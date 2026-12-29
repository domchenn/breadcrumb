/**
 * The trail page's Open in Maps sheet: Apple Maps or Google Maps (Settings' choice first), then open the
 * whole trail as one route (only when every leg uses the same mode and it isn't transit,
 * see lib/mapsLinks) or any one stop, with the creator's way of getting there.
 * Replaces Start trail (owner, 2026-12-24): you follow the trail in your maps app.
 */
import { useState } from 'react'
import { Linking, Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import type { TrailStop } from '@breadcrumb/contracts'
import { AppText } from '@/components/AppText'
import { MAPS_APPS, stopByStop, wholeTrail, type MapsApp } from '@/lib/mapsLinks'
import { usePreferences } from '@/lib/preferences'
import { colors, fonts, text } from '@/theme/tokens'

export function OpenInMapsSheet({ stops, open, onClose }: { stops: TrailStop[]; open: boolean; onClose: () => void }) {
  const insets = useSafeAreaInsets()
  const { prefs } = usePreferences()
  /** Picked here, for this time only; otherwise the one from Settings. */
  const [picked, setPicked] = useState<MapsApp | null>(null)
  const app = picked ?? prefs?.mapsApp ?? 'apple'
  const whole = wholeTrail(stops)
  const each = stopByStop(stops)
  const go = (url: string) => {
    onClose()
    void Linking.openURL(url)
  }

  return (
    <Modal visible={open} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={onClose} style={styles.scrim} />
      <View style={[styles.sheet, { paddingBottom: 16 + insets.bottom }]} accessibilityViewIsModal>
        <AppText style={styles.title} accessibilityRole="header">
          Open in Maps
        </AppText>
        <View style={styles.apps} accessibilityRole="radiogroup">
          {MAPS_APPS.map((a) => (
            <Pressable
              key={a.value}
              accessibilityRole="radio"
              accessibilityState={{ checked: app === a.value }}
              onPress={() => setPicked(a.value)}
              style={[styles.app, app === a.value && styles.appOn]}
            >
              <AppText style={[styles.appText, app === a.value && styles.appTextOn]}>{a.label}</AppText>
            </Pressable>
          ))}
        </View>

        <ScrollView style={styles.list} contentContainerStyle={styles.listContent}>
          {whole ? (
            <Pressable accessibilityRole="link" onPress={() => go(whole.url(app))} style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
              <View style={[styles.badge, styles.badgeAll]}>
                <AppText style={styles.badgeAllText}>All</AppText>
              </View>
              <View style={styles.flex}>
                <AppText style={styles.rowTitle}>The whole itinerary, in order</AppText>
                <AppText style={styles.rowSub}>{whole.label} from where you are</AppText>
              </View>
            </Pressable>
          ) : null}
          {each.map(({ stop, how, url }, i) => (
            <Pressable key={stop.id} accessibilityRole="link" onPress={() => go(url(app))} style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
              <View style={styles.badge}>
                <AppText style={styles.badgeText}>{i + 1}</AppText>
              </View>
              <View style={styles.flex}>
                <AppText style={styles.rowTitle} numberOfLines={1}>
                  {stop.placeName}
                </AppText>
                <AppText style={styles.rowSub} numberOfLines={1}>
                  {how}
                </AppText>
              </View>
            </Pressable>
          ))}
        </ScrollView>
      </View>
    </Modal>
  )
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  pressed: { opacity: 0.6 },
  scrim: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(20,17,14,0.42)' },
  sheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    maxHeight: '80%',
    backgroundColor: colors.white,
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    paddingTop: 22,
    paddingHorizontal: 20,
  },
  title: { fontFamily: fonts.bold, fontSize: 20, color: colors.ink, letterSpacing: -0.4 },
  apps: { flexDirection: 'row', gap: 8, marginTop: 14, marginBottom: 8 },
  app: { flex: 1, height: 40, borderRadius: 20, borderWidth: 1, borderColor: colors.lineStrong, alignItems: 'center', justifyContent: 'center' },
  appOn: { backgroundColor: colors.ink, borderColor: colors.ink },
  appText: { fontFamily: fonts.semibold, fontSize: text.sm, color: colors.ink },
  appTextOn: { color: colors.white },
  list: { flexGrow: 0 },
  listContent: { paddingBottom: 4 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.line },
  badge: { width: 30, height: 30, borderRadius: 15, borderWidth: 2, borderColor: colors.crumb, alignItems: 'center', justifyContent: 'center' },
  badgeText: { fontFamily: fonts.bold, fontSize: text.sm, color: colors.ink },
  badgeAll: { backgroundColor: colors.crumb },
  badgeAllText: { fontFamily: fonts.bold, fontSize: 11, color: colors.white },
  rowTitle: { fontFamily: fonts.bold, fontSize: text.base, color: colors.ink },
  rowSub: { fontFamily: fonts.regular, fontSize: text.sm, color: colors.muted, marginTop: 1 },
})
