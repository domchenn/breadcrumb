/**
 * Explore's filter sheet (redesign): slides up over a dimmed backdrop with Sort by
 * (Newest / Trending), Category, Neighborhood, Cost, Length and Late night as pill
 * options. Changes are a draft until Show trails; Reset clears it; the backdrop or ×
 * closes without changing anything. Closest and Near the T wait for location (Nearby).
 */
import { useEffect, useState, type ReactNode } from 'react'
import { Animated, Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Moon, X } from 'lucide-react-native'
import { AppText } from '@/components/AppText'
import { tapLight } from '@/lib/haptics'
import { colors, fonts, radius, text } from '@/theme/tokens'
import { CATEGORY_CHOICES, COST_OPTIONS, LENGTH_OPTIONS, NO_FILTERS, SORT_OPTIONS, type Filters } from './filters'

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
            <View style={styles.seg} accessibilityRole="radiogroup">
              {SORT_OPTIONS.map((o) => {
                const on = draft.sort === o.value
                return (
                  <Pressable
                    key={o.value}
                    accessibilityRole="radio"
                    accessibilityState={{ selected: on }}
                    onPress={() => set({ sort: o.value })}
                    style={[styles.segItem, on && styles.segOn]}
                  >
                    <AppText style={[styles.segText, on && styles.segTextOn]}>{o.label}</AppText>
                  </Pressable>
                )
              })}
            </View>
          </Group>

          <Group label="Category">
            <Option label="Any" on={draft.category === null} onPress={() => set({ category: null })} />
            {CATEGORY_CHOICES.map((c) => (
              <Option key={c.value} label={c.label} on={draft.category === c.value} onPress={() => set({ category: c.value })} />
            ))}
          </Group>

          {neighborhoods.length > 0 ? (
            <Group label="Neighborhood">
              <Option label="Any" on={draft.neighborhood === null} onPress={() => set({ neighborhood: null })} />
              {neighborhoods.map((n) => (
                <Option key={n} label={n} on={draft.neighborhood === n} onPress={() => set({ neighborhood: n })} />
              ))}
            </Group>
          ) : null}

          <Group label="Cost">
            <Option label="Any" on={draft.cost === null} onPress={() => set({ cost: null })} />
            {COST_OPTIONS.map((o, i) => (
              <Option key={o.label} label={o.label} on={draft.cost === i} onPress={() => set({ cost: i })} />
            ))}
          </Group>

          <Group label="Length">
            <Option label="Any" on={draft.maxMinutes === null} onPress={() => set({ maxMinutes: null })} />
            {LENGTH_OPTIONS.map((o) => (
              <Option key={o.value} label={o.label} on={draft.maxMinutes === o.value} onPress={() => set({ maxMinutes: o.value })} />
            ))}
          </Group>

          <Group label="More">
            <Option label="Late night" icon on={draft.late} onPress={() => set({ late: !draft.late })} toggle />
          </Group>
        </ScrollView>

        <View style={styles.actions}>
          <Pressable accessibilityRole="button" onPress={() => set(NO_FILTERS)} style={({ pressed }) => [styles.reset, pressed && styles.pressed]}>
            <AppText style={styles.resetText}>Reset</AppText>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            onPress={() => onApply(draft)}
            style={({ pressed }) => [styles.apply, pressed && styles.pressed]}
          >
            <AppText style={styles.applyText}>Show trails</AppText>
          </Pressable>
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

function Option({
  label,
  on,
  onPress,
  toggle = false,
  icon = false,
}: {
  label: string
  on: boolean
  onPress: () => void
  toggle?: boolean
  icon?: boolean
}) {
  return (
    <Pressable
      accessibilityRole={toggle ? 'checkbox' : 'radio'}
      accessibilityState={toggle ? { checked: on } : { selected: on }}
      onPress={onPress}
      style={[styles.option, on && styles.optionOn]}
    >
      {icon ? <Moon size={15} strokeWidth={2} color={on ? colors.white : colors.ink2} /> : null}
      <AppText style={[styles.optionText, on && styles.optionTextOn]}>{label}</AppText>
    </Pressable>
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
  title: { fontFamily: fonts.bold, fontSize: text.lg, color: colors.ink },
  close: { width: 32, height: 32, borderRadius: 16, backgroundColor: colors.paper, alignItems: 'center', justifyContent: 'center' },
  body: { flexGrow: 0 },
  bodyContent: { paddingHorizontal: 20, paddingBottom: 8, gap: 20 },
  group: { gap: 10 },
  groupLabel: { fontFamily: fonts.semibold, fontSize: text.sm, color: colors.muted },
  options: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 34,
    paddingHorizontal: 13,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.lineStrong,
    backgroundColor: colors.white,
  },
  optionOn: { backgroundColor: colors.ink, borderColor: colors.ink },
  optionText: { fontFamily: fonts.regular, fontSize: 14, color: colors.ink2 },
  optionTextOn: { fontFamily: fonts.semibold, color: colors.white },
  seg: { flexDirection: 'row', alignSelf: 'flex-start', gap: 2, padding: 3, borderRadius: 999, backgroundColor: colors.sand },
  segItem: { height: 32, paddingHorizontal: 12, borderRadius: 999, justifyContent: 'center' },
  segOn: { backgroundColor: colors.white, shadowColor: colors.ink, shadowOpacity: 0.12, shadowRadius: 2, shadowOffset: { width: 0, height: 1 } },
  segText: { fontFamily: fonts.semibold, fontSize: 14, color: colors.ink2 },
  segTextOn: { color: colors.ink },
  actions: { flexDirection: 'row', gap: 10, paddingHorizontal: 20, paddingTop: 12, borderTopWidth: 1, borderTopColor: colors.line },
  reset: { flex: 1, height: 48, borderRadius: 999, borderWidth: 1, borderColor: colors.lineStrong, alignItems: 'center', justifyContent: 'center' },
  resetText: { fontFamily: fonts.semibold, fontSize: text.base, color: colors.ink },
  apply: { flex: 2, height: 48, borderRadius: 999, backgroundColor: colors.ink, alignItems: 'center', justifyContent: 'center' },
  applyText: { fontFamily: fonts.semibold, fontSize: text.base, color: colors.white },
  pressed: { opacity: 0.75 },
})
