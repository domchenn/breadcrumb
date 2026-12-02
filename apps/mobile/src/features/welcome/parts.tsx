/**
 * Pieces shared by the welcome steps (prototype Onboarding board): the quiz header (round
 * Back, four progress bars, Skip), a step's big title and line, the 56 pt ink button
 * pinned to the bottom over a white fade, a pill you toggle, and a row with a tick box or
 * radio. Used by src/app/welcome.tsx and the screens it leads to (onboarding, find-friends).
 */
import type { ReactNode } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";
import { Check, ChevronLeft, type LucideIcon } from "lucide-react-native";
import { AppText } from "@/components/AppText";
import { PressableScale } from "@/components/PressableScale";
import { colors, fonts, text } from "@/theme/tokens";

export function QuizHeader({
  step,
  onBack,
  onSkip,
}: {
  step: number;
  onBack: () => void;
  onSkip: () => void;
}) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.header, { paddingTop: insets.top + 6 }]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Back"
        onPress={onBack}
        style={styles.back}
      >
        <ChevronLeft size={20} strokeWidth={2.4} color={colors.ink} />
      </Pressable>
      <View style={styles.bars} accessibilityLabel={`Step ${step} of 4`}>
        {[1, 2, 3, 4].map((i) => (
          <View key={i} style={[styles.bar, step >= i && styles.barOn]} />
        ))}
      </View>
      <Pressable
        accessibilityRole="button"
        onPress={onSkip}
        hitSlop={6}
        style={styles.skip}
      >
        <AppText style={styles.skipText}>Skip</AppText>
      </Pressable>
    </View>
  );
}

export function StepTitle({ title, line }: { title: string; line?: string }) {
  return (
    <View style={styles.titleWrap}>
      <AppText style={styles.title} accessibilityRole="header">
        {title}
      </AppText>
      {line ? <AppText style={styles.line}>{line}</AppText> : null}
    </View>
  );
}

/** The pinned ink button; grey and inactive until `enabled`. */
export function BottomButton({
  label,
  enabled = true,
  onPress,
  below,
}: {
  label: string;
  enabled?: boolean;
  onPress: () => void;
  below?: ReactNode;
}) {
  const insets = useSafeAreaInsets();
  return (
    <View
      style={[styles.bottom, { paddingBottom: insets.bottom + 12 }]}
      pointerEvents="box-none"
    >
      <Svg style={StyleSheet.absoluteFill} pointerEvents="none">
        <Defs>
          <LinearGradient id="fade" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={colors.white} stopOpacity={0} />
            <Stop offset="0.35" stopColor={colors.white} stopOpacity={1} />
          </LinearGradient>
        </Defs>
        <Rect width="100%" height="100%" fill="url(#fade)" />
      </Svg>
      <PressableScale
        accessibilityRole="button"
        accessibilityState={{ disabled: !enabled }}
        haptic={enabled}
        onPress={() => enabled && onPress()}
        style={[styles.button, !enabled && styles.buttonOff]}
      >
        <AppText style={[styles.buttonText, !enabled && styles.buttonTextOff]}>
          {label}
        </AppText>
      </PressableScale>
      {below}
    </View>
  );
}

export function TogglePill({
  label,
  icon: Icon,
  on,
  onPress,
  lead,
}: {
  label: string;
  icon?: LucideIcon;
  on: boolean;
  onPress: () => void;
  lead?: ReactNode;
}) {
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityState={{ selected: on }}
      onPress={onPress}
      style={[styles.pill, Icon && styles.pillIcon, on && styles.pillOn]}
    >
      {lead}
      {Icon ? (
        <Icon
          size={17}
          strokeWidth={2}
          color={on ? colors.white : colors.ink}
        />
      ) : null}
      <AppText style={[styles.pillText, on && styles.pillTextOn]}>
        {label}
      </AppText>
    </PressableScale>
  );
}

/** A full-width choice: a round icon, a label and a line, and a tick box (or radio). */
export function ChoiceRow({
  lead,
  label,
  sub,
  on,
  radio = false,
  first = false,
  onPress,
}: {
  lead: ReactNode;
  label: string;
  sub: string;
  on: boolean;
  radio?: boolean;
  first?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole={radio ? "radio" : "checkbox"}
      accessibilityState={radio ? { selected: on } : { checked: on }}
      onPress={onPress}
      style={({ pressed }) => [
        styles.row,
        !first && styles.rowLine,
        pressed && styles.pressed,
      ]}
    >
      <View style={styles.rowLead}>{lead}</View>
      <View style={styles.rowText}>
        <AppText style={styles.rowLabel}>{label}</AppText>
        <AppText style={styles.rowSub}>{sub}</AppText>
      </View>
      <View style={[styles.mark, radio && styles.radio, on && styles.markOn]}>
        {on ? <Check size={14} strokeWidth={3} color={colors.white} /> : null}
      </View>
    </Pressable>
  );
}

export const welcomeStyles = StyleSheet.create({
  /** A quiz step's scrolling content, under the header and above the button. */
  page: { paddingTop: 118 - 54, paddingHorizontal: 20, paddingBottom: 140 },
  leadText: { fontFamily: fonts.bold, fontSize: text.base, color: colors.ink },
});

const styles = StyleSheet.create({
  header: {
    position: "absolute",
    left: 0,
    right: 0,
    top: 0,
    zIndex: 5,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 12,
    paddingBottom: 8,
    backgroundColor: colors.white,
  },
  back: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.paper,
    alignItems: "center",
    justifyContent: "center",
  },
  bars: { flex: 1, flexDirection: "row", gap: 5 },
  bar: { flex: 1, height: 5, borderRadius: 5, backgroundColor: colors.line },
  barOn: { backgroundColor: colors.crumb },
  skip: { height: 40, paddingHorizontal: 6, justifyContent: "center" },
  skipText: {
    fontFamily: fonts.semibold,
    fontSize: text.base,
    color: colors.muted,
  },
  titleWrap: { gap: 8, paddingHorizontal: 4 },
  title: {
    fontFamily: fonts.extrabold,
    fontSize: 30,
    lineHeight: 33,
    letterSpacing: -1,
    color: colors.ink,
  },
  line: {
    fontFamily: fonts.regular,
    fontSize: text.md,
    lineHeight: 22,
    color: colors.ink2,
  },
  bottom: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    paddingTop: 16,
    paddingHorizontal: 20,
    gap: 8,
  },
  button: {
    height: 56,
    borderRadius: 999,
    backgroundColor: colors.ink,
    alignItems: "center",
    justifyContent: "center",
  },
  buttonOff: { backgroundColor: colors.line },
  buttonText: {
    fontFamily: fonts.bold,
    fontSize: text.lg,
    color: colors.white,
  },
  buttonTextOff: { color: colors.muted },
  pill: {
    height: 44,
    paddingHorizontal: 16,
    borderRadius: 999,
    backgroundColor: colors.paper,
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
  },
  pillIcon: { paddingLeft: 13 },
  pillOn: { backgroundColor: colors.ink },
  pillText: {
    fontFamily: fonts.semibold,
    fontSize: text.base,
    color: colors.ink,
  },
  pillTextOn: { color: colors.white },
  row: {
    minHeight: 68,
    paddingVertical: 12,
    paddingHorizontal: 2,
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
  },
  rowLine: { borderTopWidth: 1, borderTopColor: colors.line },
  pressed: { opacity: 0.7 },
  rowLead: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.paper,
    alignItems: "center",
    justifyContent: "center",
  },
  rowText: { flex: 1, minWidth: 0, gap: 2 },
  rowLabel: {
    fontFamily: fonts.semibold,
    fontSize: text.lg,
    color: colors.ink,
  },
  rowSub: { fontFamily: fonts.regular, fontSize: 14, color: colors.muted },
  mark: {
    width: 24,
    height: 24,
    borderRadius: 7,
    borderWidth: 2,
    borderColor: colors.lineStrong,
    alignItems: "center",
    justifyContent: "center",
  },
  radio: { borderRadius: 12 },
  markOn: { backgroundColor: colors.ink, borderWidth: 0 },
});
