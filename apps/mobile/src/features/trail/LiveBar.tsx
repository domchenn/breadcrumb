/**
 * The card at the bottom of a started trail's page (Trail page prototype board): the next
 * stop's photo and name under "NEXT STOP · 2 OF 3" (or PAUSED / ALL DONE), the timer
 * when this phone started it, then Pause, Skip stop, Photo (checks the next stop off)
 * and Finish. The timer ticks once a second while shown.
 */
import { useEffect, useState } from 'react'
import { ActivityIndicator, Image, Pressable, StyleSheet, View } from 'react-native'
import { Camera, Flag, Pause, Play, SkipForward, type LucideIcon } from 'lucide-react-native'
import { AppText } from '@/components/AppText'
import { formatClock } from '@/lib/trailFormat'
import { colors, fonts, text } from '@/theme/tokens'

export function LiveBar({
  label,
  name,
  image,
  number,
  paused,
  elapsed,
  canSkip,
  ready,
  uploading,
  finishing,
  onPause,
  onSkip,
  onPhoto,
  onFinish,
}: {
  /** "NEXT STOP · 2 OF 3", "PAUSED" or "ALL DONE". */
  label: string
  name: string
  /** A photo of the next stop, if there is one. */
  image: string | null
  /** The next stop's number, shown when there's no photo. */
  number: number | null
  paused: boolean
  /** Time on the trail so far, or null when this phone didn't start it. */
  elapsed: () => number | null
  canSkip: boolean
  /** Every stop is checked off or skipped (Finish is highlighted). */
  ready: boolean
  uploading: boolean
  finishing: boolean
  onPause: () => void
  onSkip: () => void
  onPhoto: () => void
  onFinish: () => void
}) {
  const [, setTick] = useState(0)
  useEffect(() => {
    if (paused) return
    const timer = setInterval(() => setTick((n) => n + 1), 1000)
    return () => clearInterval(timer)
  }, [paused])
  const ms = elapsed()

  return (
    <View style={styles.card}>
      <View style={styles.top}>
        {image ? (
          <Image source={{ uri: image }} style={[styles.image, paused && styles.dim]} accessibilityIgnoresInvertColors />
        ) : (
          <View style={[styles.image, styles.placeholder, paused && styles.dim]}>
            <AppText style={styles.placeholderText}>{number ?? '✓'}</AppText>
          </View>
        )}
        <View style={styles.names}>
          <AppText style={[styles.label, paused && styles.muted]}>{label}</AppText>
          <AppText style={styles.name} numberOfLines={1}>
            {name}
          </AppText>
        </View>
        {ms !== null ? (
          <AppText style={[styles.clock, paused && styles.muted]} accessibilityLabel={`Time on the trail ${formatClock(ms)}`}>
            {formatClock(ms)}
          </AppText>
        ) : null}
      </View>
      <View style={styles.actions}>
        <Action icon={paused ? Play : Pause} label={paused ? 'Resume' : 'Pause'} onPress={onPause} />
        <Action icon={SkipForward} label="Skip stop" onPress={onSkip} disabled={!canSkip} />
        <Action icon={Camera} label="Photo" onPress={onPhoto} busy={uploading} disabled={!canSkip} />
        <Action icon={Flag} label="Finish" onPress={onFinish} busy={finishing} strong={ready} />
      </View>
    </View>
  )
}

function Action({
  icon: Icon,
  label,
  onPress,
  disabled = false,
  busy = false,
  strong = false,
}: {
  icon: LucideIcon
  label: string
  onPress: () => void
  disabled?: boolean
  busy?: boolean
  strong?: boolean
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: disabled || busy, busy }}
      disabled={disabled || busy}
      onPress={onPress}
      style={({ pressed }) => [styles.action, pressed && styles.pressed, disabled && styles.off]}
    >
      <View style={[styles.circle, strong && styles.circleStrong]}>
        {busy ? (
          <ActivityIndicator color={strong ? colors.white : colors.ink} />
        ) : (
          <Icon size={20} strokeWidth={2.25} color={strong ? colors.white : colors.ink} />
        )}
      </View>
      <AppText style={styles.actionLabel}>{label}</AppText>
    </Pressable>
  )
}

const styles = StyleSheet.create({
  card: {
    paddingTop: 14,
    paddingHorizontal: 12,
    paddingBottom: 10,
    borderRadius: 28,
    backgroundColor: colors.white,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.line,
    shadowColor: colors.ink,
    shadowOpacity: 0.16,
    shadowRadius: 15,
    shadowOffset: { width: 0, height: 6 },
    elevation: 8,
  },
  top: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 6, paddingBottom: 12 },
  image: { width: 44, height: 44, borderRadius: 12, backgroundColor: colors.sand },
  placeholder: { alignItems: 'center', justifyContent: 'center', backgroundColor: colors.crumbTint },
  placeholderText: { fontFamily: fonts.extrabold, fontSize: text.lg, color: colors.crumbStrong },
  dim: { opacity: 0.5 },
  names: { flex: 1, minWidth: 0, gap: 1 },
  label: { fontFamily: fonts.extrabold, fontSize: text.xs, letterSpacing: 0.3, color: colors.crumbStrong },
  muted: { color: colors.muted },
  name: { fontFamily: fonts.extrabold, fontSize: text.lg, color: colors.ink, letterSpacing: -0.3 },
  clock: { fontFamily: fonts.extrabold, fontSize: text.base, color: colors.ink, fontVariant: ['tabular-nums'] },
  actions: { flexDirection: 'row', borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line, paddingTop: 10 },
  action: { flex: 1, alignItems: 'center', gap: 5 },
  pressed: { opacity: 0.6 },
  off: { opacity: 0.4 },
  circle: { width: 48, height: 48, borderRadius: 24, backgroundColor: colors.paper, alignItems: 'center', justifyContent: 'center' },
  circleStrong: { backgroundColor: colors.crumb },
  actionLabel: { fontFamily: fonts.semibold, fontSize: text.xs, color: colors.ink2 },
})
