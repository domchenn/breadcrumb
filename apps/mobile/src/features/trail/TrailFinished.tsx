/**
 * After Finish on the trail page (Trail page prototype board, "You did it"): a tick, the
 * title, stops done · time (when this phone timed it) · your photos, "Where you went" with
 * each stop's tick or Skipped and your photos there, then the rating questions (RateTrail).
 * Your own trail can't be rated, so it ends with Done instead.
 */
import { Image, Pressable, ScrollView, StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Check } from 'lucide-react-native'
import type { TrailDetail, TrailPhoto } from '@breadcrumb/contracts'
import { AppText } from '@/components/AppText'
import { Button } from '@/components/Button'
import { formatDuration } from '@/lib/trailFormat'
import { colors, fonts, text } from '@/theme/tokens'
import type { ViewedPhoto } from './PhotoViewer'
import { RateTrail } from './RateTrail'

export type FinishedRun = {
  done: Record<string, string | null>
  skipped: string[]
  elapsedMs: number | null
  crumbsDone: number
}

export function TrailFinished({
  trail,
  run,
  myPhotos,
  own,
  onView,
  onDone,
}: {
  trail: TrailDetail
  run: FinishedRun
  /** Your photos on this trail. */
  myPhotos: TrailPhoto[]
  own: boolean
  onView: (viewed: ViewedPhoto) => void
  onDone: () => void
}) {
  const insets = useSafeAreaInsets()
  const doneCount = trail.stops.filter((s) => s.id in run.done).length
  const stats = [
    { value: `${doneCount} of ${trail.stops.length}`, label: 'Stops' },
    run.elapsedMs !== null ? { value: formatDuration(run.elapsedMs), label: 'Time' } : null,
    { value: String(myPhotos.length), label: 'Photos' },
  ].filter((s) => s !== null)

  const recap = (
    <View>
      <View style={styles.hero}>
        <View style={styles.tick}>
          <Check size={28} strokeWidth={3} color={colors.white} />
        </View>
        <AppText style={styles.title}>You did it</AppText>
        <AppText style={styles.trailName}>{trail.title}</AppText>
      </View>

      <View style={styles.stats}>
        {stats.map((s, i) => (
          <View key={s.label} style={[styles.stat, i > 0 && styles.statLine]}>
            <AppText style={styles.statValue}>{s.value}</AppText>
            <AppText style={styles.statLabel}>{s.label}</AppText>
          </View>
        ))}
      </View>

      <AppText style={styles.section}>Where you went</AppText>
      {trail.stops.map((stop) => {
        const done = stop.id in run.done
        const mine = myPhotos.filter((p) => p.stopId === stop.id)
        const note = done ? (mine.length ? `${mine.length} ${mine.length === 1 ? 'photo' : 'photos'}` : '') : 'Skipped'
        return (
          <View key={stop.id} style={styles.stop}>
            <View style={styles.stopHead}>
              <View style={[styles.dot, done && styles.dotDone]}>{done ? <Check size={12} strokeWidth={3} color={colors.white} /> : null}</View>
              <AppText style={[styles.stopName, !done && styles.stopNameOff]} numberOfLines={1}>
                {stop.placeName}
              </AppText>
              {note ? <AppText style={styles.stopNote}>{note}</AppText> : null}
            </View>
            {mine.length > 0 ? (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.photos}>
                {mine.map((photo) => (
                  <Pressable key={photo.id} accessibilityRole="imagebutton" accessibilityLabel="View photo" onPress={() => onView({ photo, where: stop.placeName })}>
                    <Image source={{ uri: photo.url }} style={styles.photo} accessibilityIgnoresInvertColors />
                  </Pressable>
                ))}
              </ScrollView>
            ) : null}
          </View>
        )
      })}
      {!own ? <View style={styles.rateRule} /> : null}
    </View>
  )

  if (!own) {
    return (
      <View style={[styles.screen, { paddingTop: insets.top }]}>
        <RateTrail trail={trail} crumbsDone={run.crumbsDone} onDone={onDone} intro={recap} />
      </View>
    )
  }
  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 24 }]}>
        {recap}
        <Button variant="dark" style={styles.done} label="Done" onPress={onDone} />
      </ScrollView>
    </View>
  )
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.white },
  content: { paddingHorizontal: 16 },
  hero: { alignItems: 'center', paddingTop: 36, gap: 6 },
  tick: { width: 56, height: 56, borderRadius: 28, backgroundColor: colors.crumb, alignItems: 'center', justifyContent: 'center' },
  title: { fontFamily: fonts.extrabold, fontSize: 30, color: colors.ink, letterSpacing: -1, marginTop: 12 },
  trailName: { fontFamily: fonts.regular, fontSize: text.base, color: colors.ink2, textAlign: 'center' },
  stats: {
    flexDirection: 'row',
    marginTop: 22,
    paddingVertical: 14,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderColor: colors.lineStrong,
  },
  stat: { flex: 1, alignItems: 'center', gap: 2 },
  statLine: { borderLeftWidth: StyleSheet.hairlineWidth, borderLeftColor: colors.lineStrong },
  statValue: { fontFamily: fonts.extrabold, fontSize: text.lg, color: colors.ink },
  statLabel: { fontFamily: fonts.regular, fontSize: text.xs, color: colors.muted },
  section: { fontFamily: fonts.extrabold, fontSize: 18, color: colors.ink, letterSpacing: -0.3, marginTop: 24, marginBottom: 6 },
  stop: { gap: 8, paddingVertical: 14, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.lineStrong },
  stopHead: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  dot: { width: 22, height: 22, borderRadius: 11, backgroundColor: colors.line, alignItems: 'center', justifyContent: 'center' },
  dotDone: { backgroundColor: colors.crumb },
  stopName: { flex: 1, fontFamily: fonts.bold, fontSize: text.md, color: colors.ink },
  stopNameOff: { color: colors.muted },
  stopNote: { fontFamily: fonts.regular, fontSize: text.sm, color: colors.muted },
  photos: { gap: 6, paddingLeft: 32 },
  photo: { width: 96, height: 120, borderRadius: 12, backgroundColor: colors.sand },
  rateRule: { height: 8, backgroundColor: colors.paper, marginHorizontal: -16, marginTop: 14 },
  done: { marginTop: 28 },
})
