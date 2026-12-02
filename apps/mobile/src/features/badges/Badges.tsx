/**
 * You → Badges (redesign): "N of 6 earned" and a grid of badge tiles, each an icon in a
 * circle (orange when earned, grey with a lock when not), its name and a line under it:
 * First trail, 5 trails, 10 trails, Weekly streak, Lines explored and Neighborhoods,
 * from your finished trails (./computeBadges, the website's rules). Only for yourself
 * (progress is private). The design's other badges (Night owl, Bookworm…) would need
 * data the app doesn't keep, so they aren't shown.
 */
import { useCallback, useState } from 'react'
import { StyleSheet, View } from 'react-native'
import { useFocusEffect } from 'expo-router'
import { Flame, Footprints, Lock, MapPin, Medal, TrainFront, Trophy, type LucideIcon } from 'lucide-react-native'
import { AppText } from '@/components/AppText'
import { api } from '@/lib/api'
import { colors, fonts, text } from '@/theme/tokens'
import { computeBadges, type Badges as BadgeData } from './computeBadges'

const LINES = 6
const shortDate = (iso: string) => new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`

type Tile = { name: string; sub: string; icon: LucideIcon; earned: boolean }

function tilesOf(b: BadgeData): Tile[] {
  const [first, five, ten] = b.milestones
  const lines = Object.keys(b.lines).length
  return [
    { name: 'First trail', sub: first?.reachedAt ? `Earned ${shortDate(first.reachedAt)}` : 'Finish any trail', icon: Footprints, earned: Boolean(first?.reachedAt) },
    { name: '5 trails', sub: five?.reachedAt ? `Earned ${shortDate(five.reachedAt)}` : `${b.finished} of 5 trails`, icon: Medal, earned: Boolean(five?.reachedAt) },
    { name: '10 trails', sub: ten?.reachedAt ? `Earned ${shortDate(ten.reachedAt)}` : `${b.finished} of 10 trails`, icon: Trophy, earned: Boolean(ten?.reachedAt) },
    {
      name: 'Weekly streak',
      sub: b.streak.current > 0 ? `${plural(b.streak.current, 'week')} in a row` : 'Finish one this week',
      icon: Flame,
      earned: b.streak.current > 0,
    },
    { name: 'Lines explored', sub: `${lines} of ${LINES} T lines`, icon: TrainFront, earned: lines > 0 },
    { name: 'Neighborhoods', sub: b.neighborhoods.length > 0 ? plural(b.neighborhoods.length, 'neighborhood') : 'Finish a trail anywhere', icon: MapPin, earned: b.neighborhoods.length > 0 },
  ]
}

export function Badges({ userId }: { userId: string }) {
  const [data, setData] = useState<{ userId: string; value: BadgeData | 'error' } | null>(null)

  useFocusEffect(
    useCallback(() => {
      if (!api) return
      let cancelled = false
      api
        .getFinishedTrails()
        .then((trails) => !cancelled && setData({ userId, value: computeBadges(trails) }))
        .catch(() => !cancelled && setData((prev) => (prev?.userId === userId ? prev : { userId, value: 'error' })))
      return () => {
        cancelled = true
      }
    }, [userId]),
  )

  const current = data?.userId === userId ? data.value : null
  if (current === null) return null
  if (current === 'error') return <AppText style={styles.note}>Couldn’t load your badges right now.</AppText>

  const tiles = tilesOf(current)
  return (
    <View style={styles.wrap}>
      <AppText style={styles.note}>
        {tiles.filter((t) => t.earned).length} of {tiles.length} earned
      </AppText>
      <View style={styles.grid}>
        {tiles.map(({ name, sub, icon: Icon, earned }) => (
          <View key={name} style={styles.tile} accessibilityLabel={`${name}, ${earned ? 'earned' : 'not yet'}. ${sub}`}>
            <View style={[styles.circle, earned ? styles.circleOn : styles.circleOff]}>
              <Icon size={26} strokeWidth={1.8} color={earned ? colors.crumbStrong : colors.muted} />
              {earned ? null : (
                <View style={styles.lock}>
                  <Lock size={11} strokeWidth={2.4} color={colors.ink2} />
                </View>
              )}
            </View>
            <AppText style={[styles.name, !earned && styles.nameOff]}>{name}</AppText>
            <AppText style={styles.sub}>{sub}</AppText>
          </View>
        ))}
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  wrap: { gap: 12 },
  note: { fontFamily: fonts.semibold, fontSize: text.sm, color: colors.muted },
  grid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 18 },
  tile: { width: '33.33%', alignItems: 'center', gap: 4, paddingHorizontal: 4 },
  circle: { width: 72, height: 72, borderRadius: 36, alignItems: 'center', justifyContent: 'center', marginBottom: 4 },
  circleOn: { backgroundColor: colors.crumbTint },
  circleOff: { backgroundColor: colors.sand },
  lock: {
    position: 'absolute',
    right: 0,
    bottom: 0,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.line,
    alignItems: 'center',
    justifyContent: 'center',
  },
  name: { fontFamily: fonts.bold, fontSize: text.sm, color: colors.ink, textAlign: 'center' },
  nameOff: { color: colors.ink2 },
  sub: { fontFamily: fonts.regular, fontSize: text.xs, color: colors.muted, textAlign: 'center' },
})
