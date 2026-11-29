/**
 * Your badges on the You tab, as on the website's profile Badges tab: First trail, 5 and
 * 10 trails, the weekly streak, Lines explored (finished trails per T line) and
 * Neighborhoods explored, with a few neighborhoods to try next. Only for yourself
 * (progress is private). Plain layout for now; the designer's mockups come later.
 */
import { useCallback, useState } from 'react'
import { StyleSheet, View } from 'react-native'
import { useFocusEffect } from 'expo-router'
import type { TransitLine } from '@breadcrumb/contracts'
import { AppText } from '@/components/AppText'
import { api } from '@/lib/api'
import { colors, fonts, radius, text } from '@/theme/tokens'
import { computeBadges, type Badges as BadgeData, type Milestone } from './computeBadges'

const LINE_ORDER: TransitLine[] = ['rl', 'ol', 'gl', 'bl', 'sl', 'cr']
const LINE_NAMES: Record<TransitLine, string> = {
  rl: 'Red Line',
  ol: 'Orange Line',
  gl: 'Green Line',
  bl: 'Blue Line',
  sl: 'Silver Line',
  cr: 'Commuter Rail',
}
const MILESTONE_LABELS: Record<Milestone['id'], string> = { first: 'First trail', five: '5 trails', ten: '10 trails' }
/** How many unexplored neighborhoods to suggest. */
const TRY_NEXT = 4

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`
const shortDate = (iso: string) => new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })

type Loaded = { badges: BadgeData; neighborhoods: string[] }

export function Badges({ userId }: { userId: string }) {
  const [data, setData] = useState<{ userId: string; value: Loaded | 'error' } | null>(null)

  useFocusEffect(
    useCallback(() => {
      if (!api) return
      let cancelled = false
      Promise.all([api.getFinishedTrails(), api.getNeighborhoods().catch(() => [] as string[])])
        .then(([trails, neighborhoods]) => !cancelled && setData({ userId, value: { badges: computeBadges(trails), neighborhoods } }))
        .catch(() => !cancelled && setData((prev) => (prev?.userId === userId ? prev : { userId, value: 'error' })))
      return () => {
        cancelled = true
      }
    }, [userId]),
  )

  const current = data?.userId === userId ? data.value : null
  if (current === null) return null
  if (current === 'error') return <AppText style={styles.note}>Couldn’t load your badges right now.</AppText>

  const { badges, neighborhoods } = current
  const { streak, finished } = badges
  const seen = new Set(badges.neighborhoods.map((n) => n.toLowerCase()))
  const tryNext = neighborhoods.filter((n) => !seen.has(n.toLowerCase())).slice(0, TRY_NEXT)
  const exploredLines = LINE_ORDER.filter((line) => badges.lines[line])

  return (
    <View>
      <View style={styles.tiles}>
        {badges.milestones.map(({ id, goal, reachedAt }) => (
          <Tile
            key={id}
            title={MILESTONE_LABELS[id]}
            earned={reachedAt !== null}
            detail={reachedAt ? shortDate(reachedAt) : goal === 1 ? 'Finish any trail' : `${goal - finished} to go`}
          />
        ))}
        <Tile
          title={streak.current > 0 ? `${plural(streak.current, 'week')} in a row` : 'Weekly streak'}
          earned={streak.current > 0}
          detail={
            streak.current === 0
              ? 'Finish a trail this week to start one'
              : streak.thisWeekDone
                ? streak.best > streak.current
                  ? `This week done · best ${streak.best}`
                  : 'This week done'
                : 'Finish one by Sunday to keep it'
          }
        />
      </View>

      <SubHeading title="Lines explored" note={`${exploredLines.length} of ${LINE_ORDER.length}`} />
      <View style={styles.pills}>
        {LINE_ORDER.map((line) => {
          const count = badges.lines[line] ?? 0
          return (
            <View key={line} style={[styles.pill, count === 0 && styles.pillTodo]}>
              <AppText style={[styles.pillText, count === 0 && styles.pillTextTodo]}>
                {LINE_NAMES[line]}
                {count ? ` · ${plural(count, 'trail')}` : ''}
              </AppText>
            </View>
          )
        })}
      </View>

      {badges.neighborhoods.length > 0 || tryNext.length > 0 ? (
        <>
          <SubHeading title="Neighborhoods explored" note={String(badges.neighborhoods.length)} />
          <View style={styles.pills}>
            {badges.neighborhoods.map((name) => (
              <View key={name} style={styles.pill}>
                <AppText style={styles.pillText}>{name}</AppText>
              </View>
            ))}
            {tryNext.map((name) => (
              <View key={name} style={[styles.pill, styles.pillTodo]} accessibilityLabel={`${name}, not yet`}>
                <AppText style={[styles.pillText, styles.pillTextTodo]}>{name}</AppText>
              </View>
            ))}
          </View>
        </>
      ) : null}
    </View>
  )
}

function Tile({ title, detail, earned }: { title: string; detail: string; earned: boolean }) {
  return (
    <View style={[styles.tile, earned ? styles.tileEarned : styles.tileTodo]} accessibilityLabel={`${title}, ${earned ? 'earned' : 'not yet'}. ${detail}`}>
      <AppText style={[styles.tileTitle, !earned && styles.tileTitleTodo]}>{title}</AppText>
      <AppText style={styles.tileDetail}>{detail}</AppText>
    </View>
  )
}

function SubHeading({ title, note }: { title: string; note: string }) {
  return (
    <View style={styles.subHeading}>
      <AppText style={styles.subTitle}>{title}</AppText>
      <AppText style={styles.note}>{note}</AppText>
    </View>
  )
}

const styles = StyleSheet.create({
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 8 },
  tile: { width: '48%', flexGrow: 1, borderRadius: radius.md, padding: 12, gap: 2 },
  tileEarned: { backgroundColor: colors.crumbTint },
  tileTodo: { borderWidth: 1.5, borderStyle: 'dashed', borderColor: colors.lineStrong },
  tileTitle: { fontFamily: fonts.bold, fontSize: text.base, color: colors.ink },
  tileTitleTodo: { color: colors.ink2 },
  tileDetail: { fontFamily: fonts.regular, fontSize: text.sm, color: colors.ink2 },
  subHeading: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', marginTop: 18, marginBottom: 8 },
  subTitle: { fontFamily: fonts.bold, fontSize: text.base, color: colors.ink },
  note: { fontFamily: fonts.regular, fontSize: text.sm, color: colors.muted },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  pill: { borderRadius: 999, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.white, paddingHorizontal: 12, paddingVertical: 6 },
  pillTodo: { borderStyle: 'dashed', borderColor: colors.lineStrong, backgroundColor: 'transparent' },
  pillText: { fontFamily: fonts.semibold, fontSize: text.sm, color: colors.ink },
  pillTextTodo: { color: colors.ink2 },
})
