/**
 * You's Made and Done tabs. MadeList: drafts first (they open the editor), then what you
 * posted with who can see it. DoneList: the ones you did, with the day and your answer.
 * isDraft keeps drafts out of the tab's number. Used by the You screen.
 */
import type { ReactNode } from 'react'
import { Image, Pressable, StyleSheet, View } from 'react-native'
import { useRouter } from 'expo-router'
import { Globe, Star, UserCheck, Users } from 'lucide-react-native'
import type { ProfileTrail } from '@breadcrumb/contracts'
import { AppText } from '@/components/AppText'
import { CrumbMark } from '@/components/Logo'
import { TrailThumb } from '@/components/TrailThumb'
import { useCardPhotos } from '@/features/explore/FeedCard'
import { categoryLabel, dayLabel } from '@/lib/trailFormat'
import { verdictOf } from '@/lib/verdict'
import { colors, display, fonts } from '@/theme/tokens'

const VISIBILITY = {
  public: { label: 'Everyone', Icon: Globe },
  friends: { label: 'Friends', Icon: Users },
  close_friends: { label: 'Close friends', Icon: UserCheck },
} as const

export const isDraft = (trail: ProfileTrail) => trail.trailStatus === 'draft'

function Empty({ title, body }: { title: string; body: string }) {
  return (
    <View style={styles.empty}>
      <AppText style={styles.emptyTitle}>{title}</AppText>
      <AppText style={styles.emptyBody}>{body}</AppText>
    </View>
  )
}

export function MadeList({ made }: { made: ProfileTrail[] }) {
  const router = useRouter()
  const drafts = made.filter(isDraft)
  const posted = made.filter((t) => !isDraft(t))

  if (made.length === 0) return <Empty title="Nothing made yet" body="Tap + to make an itinerary." />
  return (
    <>
      <Section title="Drafts" trails={drafts}>
        {(t) => (
          <Row key={t.id} trail={t} onPress={() => router.push(`/make?id=${t.id}`)}>
            <AppText style={styles.draft}>Continue</AppText>
          </Row>
        )}
      </Section>
      <Section title={drafts.length > 0 ? 'Posted' : null} trails={posted}>
        {(t) => {
          const vis = t.visibility ? VISIBILITY[t.visibility] : null
          return (
            <Row key={t.id} trail={t} onPress={() => router.push(`/trail/${t.id}`)}>
              {vis ? (
                <View style={styles.inline}>
                  <vis.Icon size={13} strokeWidth={2.2} color={colors.muted} />
                  <AppText style={styles.line}>{vis.label}</AppText>
                </View>
              ) : null}
            </Row>
          )
        }}
      </Section>
    </>
  )
}

export function DoneList({ done }: { done: ProfileTrail[] }) {
  const router = useRouter()
  if (done.length === 0) return <Empty title="Nothing done yet" body="Tap “I did this” on an itinerary you’ve been on." />
  return done.map((t) => (
    <Row key={t.id} trail={t} onPress={() => router.push(`/trail/${t.id}`)}>
      {t.completedAt ? <AppText style={styles.line}>{dayLabel(t.completedAt)}</AppText> : null}
      <Answer trail={t} />
    </Row>
  ))
}

/** Rows under a small heading; without a title when there's nothing to tell apart. */
function Section({ title, trails, children }: { title: string | null; trails: ProfileTrail[]; children: (trail: ProfileTrail) => ReactNode }) {
  if (trails.length === 0) return null
  return (
    <View style={title ? styles.section : null}>
      {title ? (
        <AppText style={styles.label} accessibilityRole="header">
          {title}
        </AppText>
      ) : null}
      {trails.map(children)}
    </View>
  )
}

/** Your "would do it again" answer, or the stars of an older rating. */
function Answer({ trail }: { trail: ProfileTrail }) {
  if (trail.myVerdict) {
    const verdict = verdictOf(trail.myVerdict)
    return (
      <View style={styles.inline}>
        <CrumbMark size={16} filled={verdict.crumbs} />
        <AppText style={styles.line}>{verdict.label}</AppText>
      </View>
    )
  }
  if (trail.myRating === null) return null
  const stars = Math.round(trail.myRating)
  return (
    <View style={styles.inline} accessible accessibilityLabel={`You rated it ${stars} out of 5`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <Star key={i} size={12} strokeWidth={0} color={colors.ink} fill={i <= stars ? colors.ink : colors.lineStrong} />
      ))}
    </View>
  )
}

function Row({ trail, onPress, children }: { trail: ProfileTrail; onPress: () => void; children: ReactNode }) {
  const photo = useCardPhotos(trail.id)?.[0]?.url
  const sub = [trail.neighborhood, categoryLabel(trail.category, trail.customCategory)].filter(Boolean).join(' · ')
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={trail.title} onPress={onPress} style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
      {photo ? (
        <Image source={{ uri: photo }} accessibilityIgnoresInvertColors style={styles.photo} />
      ) : (
        <TrailThumb id={trail.id} category={trail.category} size={64} corner={12} />
      )}
      <View style={styles.body}>
        <AppText style={styles.name} numberOfLines={2}>
          {trail.title}
        </AppText>
        {sub ? (
          <AppText style={styles.line} numberOfLines={1}>
            {sub}
          </AppText>
        ) : null}
        {children}
      </View>
    </Pressable>
  )
}

const styles = StyleSheet.create({
  section: { paddingTop: 18 },
  label: { fontFamily: fonts.semibold, fontSize: 15, lineHeight: 20, color: colors.ink2 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 14, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.lineStrong },
  pressed: { opacity: 0.7 },
  photo: { width: 64, height: 64, borderRadius: 12, backgroundColor: colors.sand },
  body: { flex: 1, minWidth: 0, gap: 3 },
  name: { fontFamily: display.semibold, fontSize: 17, lineHeight: 23, letterSpacing: display.tracking(17), color: colors.ink },
  line: { fontFamily: fonts.regular, fontSize: 14, lineHeight: 19, color: colors.muted },
  draft: { fontFamily: fonts.semibold, fontSize: 14, lineHeight: 19, color: colors.crumbStrong },
  inline: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  empty: { paddingVertical: 60, paddingHorizontal: 20, alignItems: 'center', gap: 8 },
  emptyTitle: { fontFamily: display.semibold, fontSize: 18, lineHeight: 25, color: colors.ink, textAlign: 'center' },
  emptyBody: { fontFamily: fonts.regular, fontSize: 15, lineHeight: 21, color: colors.ink2, textAlign: 'center', maxWidth: 260 },
})
