/**
 * Home's location picker, from the city in the header: Current location (asks for
 * location while the app is open; read on the phone only, never stored) or Boston, where
 * every itinerary is for now. It changes what "Popular around you" ranks by. A sheet over
 * a dimmed backdrop; tap the backdrop to close.
 */
import { useState, type ReactNode } from 'react'
import { Linking, Modal, Pressable, StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Check, MapPin, Navigation } from 'lucide-react-native'
import { AppText } from '@/components/AppText'
import { tapLight } from '@/lib/haptics'
import { cityOf, getHere, type Here } from '@/lib/location'
import { colors, fonts, text } from '@/theme/tokens'

/** Where Home ranks from: your position (with its city's name) or Boston. */
export type HomePlace = { kind: 'here'; here: Here; name: string } | { kind: 'boston' }

export const placeName = (place: HomePlace) => (place.kind === 'here' ? place.name : 'Boston')

export function LocationSheet({ open, place, onPick, onClose }: { open: boolean; place: HomePlace; onPick: (place: HomePlace) => void; onClose: () => void }) {
  const insets = useSafeAreaInsets()
  const [denied, setDenied] = useState(false)
  const [busy, setBusy] = useState(false)

  const pickHere = async () => {
    setBusy(true)
    const here = await getHere().catch(() => 'denied' as const)
    setBusy(false)
    if (here === 'denied') {
      setDenied(true)
      return
    }
    tapLight()
    onPick({ kind: 'here', here, name: (await cityOf(here)) ?? 'Near you' })
  }

  return (
    <Modal visible={open} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable accessibilityRole="button" accessibilityLabel="Close" style={styles.backdrop} onPress={onClose} />
      <View style={[styles.sheet, { paddingBottom: insets.bottom + 16 }]}>
        <View style={styles.handle} />
        <AppText style={styles.title} accessibilityRole="header">
          Where are you exploring?
        </AppText>
        <Row
          icon={<Navigation size={18} strokeWidth={2} color={colors.crumb} fill={colors.crumb} style={styles.arrow} />}
          label={busy ? 'Finding you…' : 'Current location'}
          sub={denied ? 'Location is off for Breadcrumb. Turn it on in Settings.' : 'Closest itineraries first'}
          on={place.kind === 'here'}
          onPress={() => void pickHere()}
        />
        {denied ? (
          <Pressable accessibilityRole="link" onPress={() => void Linking.openSettings()} style={styles.settings}>
            <AppText style={styles.settingsText}>Open Settings</AppText>
          </Pressable>
        ) : null}
        <Row
          icon={<MapPin size={18} strokeWidth={2} color={colors.ink} />}
          label="Boston"
          sub="Most popular first"
          on={place.kind === 'boston'}
          onPress={() => {
            tapLight()
            onPick({ kind: 'boston' })
          }}
        />
      </View>
    </Modal>
  )
}

function Row({ icon, label, sub, on, onPress }: { icon: ReactNode; label: string; sub: string; on: boolean; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ selected: on }} onPress={onPress} style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
      <View style={styles.icon}>{icon}</View>
      <View style={styles.rowText}>
        <AppText style={styles.label}>{label}</AppText>
        <AppText style={styles.sub}>{sub}</AppText>
      </View>
      {on ? <Check size={20} strokeWidth={2.4} color={colors.crumbStrong} /> : null}
    </Pressable>
  )
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(27,25,22,0.32)' },
  sheet: {
    backgroundColor: colors.white,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 16,
    paddingTop: 8,
  },
  handle: {
    alignSelf: 'center',
    width: 36,
    height: 5,
    borderRadius: 3,
    backgroundColor: colors.lineStrong,
    marginBottom: 14,
  },
  title: {
    fontFamily: fonts.extrabold,
    fontSize: 22,
    letterSpacing: -0.6,
    color: colors.ink,
    marginBottom: 8,
    paddingHorizontal: 4,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 14,
    paddingHorizontal: 4,
  },
  pressed: { opacity: 0.6 },
  icon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.paper,
    alignItems: 'center',
    justifyContent: 'center',
  },
  arrow: { transform: [{ rotate: '-90deg' }] },
  rowText: { flex: 1, gap: 2 },
  label: { fontFamily: fonts.semibold, fontSize: text.md, color: colors.ink },
  sub: { fontFamily: fonts.regular, fontSize: text.base, color: colors.muted },
  settings: { paddingLeft: 52, paddingBottom: 8 },
  settingsText: {
    fontFamily: fonts.semibold,
    fontSize: text.base,
    color: colors.ink,
    textDecorationLine: 'underline',
  },
})
