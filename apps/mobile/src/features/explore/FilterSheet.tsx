/**
 * Explore's filter sheet (prototype Explore board): slides up over a dimmed backdrop with
 * Sort by (Newest / Trending / Closest; Closest adds a "Within 1 mi" chip that steps
 * through 1, 2 and 5 miles), then Category, Neighborhood, Cost, Length and More (Late
 * night, Near the T) as choice pills (components/Chip). Changes are a draft until Show
 * trails; Reset clears it; the backdrop or × closes without changing anything.
 */
import { useEffect, useState, type ReactNode } from 'react'
import { Animated, Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { ChevronDown, X } from 'lucide-react-native'
import { AppText } from '@/components/AppText'
import { Chip } from '@/components/Chip'
import { PressableScale } from '@/components/PressableScale'
import { Segmented } from '@/components/Segmented'
import { tapLight } from '@/lib/haptics'
import { colors, fonts, radius, text } from '@/theme/tokens'
import { CATEGORY_CHOICES, COST_OPTIONS, LENGTH_OPTIONS, NO_FILTERS, RADIUS_OPTIONS, SORT_OPTIONS, type Filters } from './filters'

/** How far below the screen the sheet starts. */
const OFFSCREEN = 700

type SheetProps = {
  filters: Filters
  neighborhoods: string[]
  onApply: (filters: Filters) => void
  onClose: () => void
}

export function FilterSheet({ open, ...props }: SheetProps & { open: boolean }) {
  return (
    <Modal visible={open} transparent animationType="fade" onRequestClose={props.onClose}>
      {open ? <Sheet {...props} /> : null}
    </Modal>
  )
}

/** Mounted each time the sheet opens, so the draft starts from the current filters. */
function Sheet({ filters, neighborhoods, onApply, onClose }: SheetProps) {
  const insets = useSafeAreaInsets()
  const [draft, setDraft] = useState(filters)
  const [slide] = useState(() => new Animated.Value(OFFSCREEN))

  useEffect(() => {
    Animated.spring(slide, { toValue: 0, useNativeDriver: true, bounciness: 0, speed: 16 }).start()
  }, [slide])

  const set = (patch: Partial<Filters>) => {
    tapLight()
    setDraft((d) => ({ ...d, ...patch }))
  }

  return (
    <>
      <Pressable style={styles.scrim} accessibilityRole="button" accessibilityLabel="Close filters" onPress={onClose} />
      <Animated.View style={[styles.sheet, { paddingBottom: insets.bottom + 12, transform: [{ translateY: slide }] }]}>
        <View style={styles.handle} />
        <View style={styles.titleRow}>
          <AppText style={styles.title}>Filters</AppText>
          <Pressable accessibilityRole="button" accessibilityLabel="Close filters" hitSlop={10} onPress={onClose} style={styles.close}>
            <X size={18} strokeWidth={2} color={colors.ink} />
          </Pressable>
        </View>

        <ScrollView style={styles.body} contentContainerStyle={styles.bodyContent}>
          <Group label="Sort by">
            <View style={styles.sort}>
              <Segmented size="sm" options={SORT_OPTIONS} value={draft.sort} onChange={(sort) => setDraft((d) => ({ ...d, sort }))} />
            </View>
            {draft.sort === 'closest' ? (
              <PressableScale
                accessibilityRole="button"
                accessibilityLabel={`Within ${draft.radius} miles. Tap to change`}
                onPress={() => set({ radius: RADIUS_OPTIONS[(RADIUS_OPTIONS.indexOf(draft.radius) + 1) % RADIUS_OPTIONS.length]! })}
                style={styles.radius}
              >
                <AppText style={styles.radiusText}>Within {draft.radius} mi</AppText>
                <ChevronDown size={14} strokeWidth={2.25} color={colors.white} />
              </PressableScale>
            ) : null}
          </Group>

          <Group label="Category">
            <Chip role="radio" label="Any" on={draft.category === null} onPress={() => set({ category: null })} />
            {CATEGORY_CHOICES.map((c) => (
              <Chip role="radio" key={c.value} label={c.label} on={draft.category === c.value} onPress={() => set({ category: c.value })} />
            ))}
          </Group>

          {neighborhoods.length > 0 ? (
            <Group label="Neighborhood">
              <Chip role="radio" label="Any" on={draft.neighborhood === null} onPress={() => set({ neighborhood: null })} />
              {neighborhoods.map((n) => (
                <Chip role="radio" key={n} label={n} on={draft.neighborhood === n} onPress={() => set({ neighborhood: n })} />
              ))}
            </Group>
          ) : null}

          <Group label="Cost">
            <Chip role="radio" label="Any" on={draft.cost === null} onPress={() => set({ cost: null })} />
            {COST_OPTIONS.map((o, i) => (
              <Chip role="radio" key={o.label} label={o.label} on={draft.cost === i} onPress={() => set({ cost: i })} />
            ))}
          </Group>

          <Group label="Length">
            <Chip role="radio" label="Any" on={draft.maxMinutes === null} onPress={() => set({ maxMinutes: null })} />
            {LENGTH_OPTIONS.map((o) => (
              <Chip role="radio" key={o.value} label={o.label} on={draft.maxMinutes === o.value} onPress={() => set({ maxMinutes: o.value })} />
            ))}
          </Group>

          <Group label="More">
            <Chip label="Late night" role="checkbox" on={draft.late} onPress={() => set({ late: !draft.late })} />
            <Chip label="Near the T" role="checkbox" on={draft.nearT} onPress={() => set({ nearT: !draft.nearT })} />
          </Group>
        </ScrollView>

        <View style={styles.actions}>
          <PressableScale accessibilityRole="button" onPress={() => set({ ...NO_FILTERS })} style={styles.reset}>
            <AppText style={styles.resetText}>Reset</AppText>
          </PressableScale>
          <PressableScale accessibilityRole="button" onPress={() => onApply(draft)} style={styles.apply}>
            <AppText style={styles.applyText}>Show trails</AppText>
          </PressableScale>
        </View>
      </Animated.View>
    </>
  )
}

function Group({ label, children }: { label: string; children: ReactNode }) {
  return (
    <View style={styles.group}>
      <AppText style={styles.groupLabel}>{label}</AppText>
      <View style={styles.options}>{children}</View>
    </View>
  )
}

const styles = StyleSheet.create({
  scrim: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(27,25,22,0.32)' },
  sheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    maxHeight: '86%',
    backgroundColor: colors.white,
    borderTopLeftRadius: radius.sheet,
    borderTopRightRadius: radius.sheet,
    shadowColor: colors.ink,
    shadowOpacity: 0.18,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: -10 },
  },
  handle: { alignSelf: 'center', width: 40, height: 5, borderRadius: 3, backgroundColor: colors.lineStrong, marginTop: 8 },
  titleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingTop: 10, paddingBottom: 6 },
  title: { fontFamily: fonts.extrabold, fontSize: 19, color: colors.ink, letterSpacing: -0.4 },
  close: { width: 36, height: 36, borderRadius: 18, backgroundColor: colors.paper, alignItems: 'center', justifyContent: 'center' },
  body: { flexGrow: 0 },
  bodyContent: { paddingHorizontal: 20, paddingBottom: 8, gap: 20 },
  group: { gap: 10 },
  groupLabel: { fontFamily: fonts.bold, fontSize: text.sm, color: colors.ink },
  options: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  sort: { width: 270 },
  radius: { flexDirection: 'row', alignItems: 'center', gap: 4, height: 32, paddingHorizontal: 10, borderRadius: 999, backgroundColor: colors.ink },
  radiusText: { fontFamily: fonts.semibold, fontSize: text.sm, color: colors.white },
  actions: { flexDirection: 'row', gap: 10, paddingHorizontal: 18, paddingTop: 14, marginTop: 6, borderTopWidth: 1, borderTopColor: colors.line },
  reset: { flex: 1, height: 46, borderRadius: 999, borderWidth: 1, borderColor: colors.lineStrong, alignItems: 'center', justifyContent: 'center' },
  resetText: { fontFamily: fonts.bold, fontSize: text.base, color: colors.ink },
  apply: { flex: 1.4, height: 46, borderRadius: 999, backgroundColor: colors.ink, alignItems: 'center', justifyContent: 'center' },
  applyText: { fontFamily: fonts.bold, fontSize: text.base, color: colors.white },
})
