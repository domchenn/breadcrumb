/**
 * The end of the welcome quiz (prototype Onboarding board, steps 5–6):
 * - Building: a ring that fills to 100% with three lines ticking off ("Matching coffee
 *   spots", "Checking routes near Back Bay", "Picking a trail for this weekend").
 * - Picks: PICKED FOR YOU, "Trails for coffee and food crawls people", your answers as
 *   tags, the best trail as a big photo card with why it's here, two more, and "Save my
 *   trails" (opens the account sheet) with "Free. Takes 10 seconds." The picks are real
 *   trails from the feed, ranked on the phone (features/welcome/taste.ts).
 * - AccountSheet: the three trails' photos, "Keep your 3 trails" (or "Welcome back"),
 *   Continue with Google and Use email instead. Used by src/app/welcome.tsx.
 */
import { Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native'
import { useEffect, useState } from 'react'
import Animated, {
  Easing,
  FadeIn,
  FadeInDown,
  runOnJS,
  SlideInDown,
  useAnimatedProps,
  useAnimatedReaction,
  useSharedValue,
  withTiming,
  ZoomIn,
} from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import Svg, { Circle } from 'react-native-svg'
import { Check, Star } from 'lucide-react-native'
import { AppText } from '@/components/AppText'
import { GoogleButton } from '@/components/GoogleButton'
import { Avatar } from '@/components/PersonRow'
import { formatMinutes, stopCount } from '@/lib/trailFormat'
import { colors, fonts, text } from '@/theme/tokens'
import { creatorName, PhotoShade, TrailPhoto } from './Intro'
import { BottomButton } from './parts'
import type { Pick } from './taste'

const RING = 52

/** The account sheet floats this far from the screen's sides and bottom (the board's 8). */
const SHEET_INSET = 8

/**
 * Bottom corners that follow the iPhone's own rounded screen corners at SHEET_INSET from
 * them, like iOS's floating sheets (the top corners stay at the board's 34). iOS doesn't tell apps the screen's corner radius, so this
 * uses Apple's known sizes: about 62 pt on the 402 pt and wider Pro phones, 55 pt before.
 */
function concentricRadius(screenWidth: number): number {
  return (screenWidth >= 402 ? 62 : 55) - SHEET_INSET
}
const AROUND = 2 * Math.PI * RING

const AnimatedCircle = Animated.createAnimatedComponent(Circle)

/**
 * The ring eases to each new percentage over 0.6 s (the board's transition) on the UI
 * thread, and the number and lines follow it, so it fills smoothly instead of jumping.
 */
export function Building({ pct, lines }: { pct: number; lines: string[] }) {
  const progress = useSharedValue(0)
  const [shown, setShown] = useState(0)

  useEffect(() => {
    progress.set(withTiming(pct, { duration: 600, easing: Easing.out(Easing.cubic) }))
  }, [pct, progress])

  useAnimatedReaction(
    () => Math.round(progress.get()),
    (now, before) => {
      if (now !== before) runOnJS(setShown)(now)
    },
  )

  const ring = useAnimatedProps(() => ({ strokeDashoffset: AROUND * (1 - progress.get() / 100) }))

  return (
    <Animated.View entering={FadeIn.duration(300)} style={styles.building}>
      <View style={styles.ring} accessibilityLabel={`${shown} percent`}>
        <Svg width={120} height={120} viewBox="0 0 120 120">
          <Circle cx={60} cy={60} r={RING} stroke={colors.paper} strokeWidth={8} fill="none" />
          <AnimatedCircle
            cx={60}
            cy={60}
            r={RING}
            stroke={colors.crumb}
            strokeWidth={8}
            fill="none"
            strokeLinecap="round"
            strokeDasharray={`${AROUND} ${AROUND}`}
            animatedProps={ring}
            transform="rotate(-90 60 60)"
          />
        </Svg>
        <AppText style={styles.pct}>{shown}%</AppText>
      </View>
      <AppText style={styles.buildTitle} accessibilityRole="header">
        Building your trails
      </AppText>
      <View style={styles.lines}>
        {lines.map((line, i) => {
          const seen = shown >= [0, 30, 60][i]!
          const done = shown >= [48, 71, 100][i]!
          return (
            <View key={line} style={styles.lineRow}>
              <View style={styles.lineDot}>
                {done ? (
                  <Animated.View entering={ZoomIn.springify().damping(14)} style={[StyleSheet.absoluteFill, styles.lineDotOn]}>
                    <Check size={12} strokeWidth={3} color={colors.white} />
                  </Animated.View>
                ) : null}
              </View>
              {seen ? (
                <Animated.Text entering={FadeInDown.duration(400)} style={styles.lineText}>
                  {line}
                </Animated.Text>
              ) : (
                <AppText style={[styles.lineText, styles.lineTextOff]}>{line}</AppText>
              )}
            </View>
          )
        })}
      </View>
    </Animated.View>
  )
}

export function Picks({
  title,
  tags,
  picks,
  onOpen,
  onSave,
}: {
  title: string
  tags: string[]
  picks: Pick[]
  onOpen: (id: string) => void
  onSave: () => void
}) {
  const insets = useSafeAreaInsets()
  const [hero, ...rest] = picks
  return (
    <View style={styles.flex}>
      <ScrollView contentContainerStyle={[styles.picks, { paddingTop: insets.top + 20 }]}>
        <Animated.View entering={FadeInDown.delay(50).duration(550)} style={styles.picksHead}>
          <AppText style={styles.kicker}>PICKED FOR YOU</AppText>
          <AppText style={styles.picksTitle} accessibilityRole="header">
            {title}
          </AppText>
          <View style={styles.tags}>
            {tags.map((t) => (
              <View key={t} style={styles.tag}>
                <AppText style={styles.tagText}>{t}</AppText>
              </View>
            ))}
          </View>
        </Animated.View>

        {hero ? (
          <Animated.View entering={FadeInDown.delay(200).duration(550)} style={styles.section}>
            <AppText style={styles.sectionTitle}>Picked for this weekend</AppText>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`${hero.trail.title}. ${hero.reason}`}
              onPress={() => onOpen(hero.trail.id)}
              style={styles.hero}
            >
              <View style={StyleSheet.absoluteFill}>
                <HeroPhoto pick={hero} />
              </View>
              <PhotoShade strength={0.78} />
              <View style={styles.reason}>
                <Star size={13} strokeWidth={0} color={colors.crumb} fill={colors.crumb} />
                <AppText style={styles.reasonText}>{hero.reason}</AppText>
              </View>
              <View style={styles.heroText}>
                <AppText style={styles.heroTitle}>{hero.trail.title}</AppText>
                <View style={styles.heroBy}>
                  {hero.trail.creator ? (
                    <View style={styles.heroAvatar}>
                      <Avatar person={hero.trail.creator} size={22} />
                    </View>
                  ) : null}
                  <AppText style={styles.heroByText} numberOfLines={1}>
                    {[
                      creatorName(hero.trail),
                      hero.trail.rating.average !== null ? `★ ${hero.trail.rating.average.toFixed(1)}` : null,
                      [stopCount(hero.trail.stopCount), hero.trail.estimatedMinutes ? formatMinutes(hero.trail.estimatedMinutes) : null]
                        .filter(Boolean)
                        .join(' · '),
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </AppText>
                </View>
              </View>
            </Pressable>
          </Animated.View>
        ) : (
          <AppText style={styles.none}>No trails to pick from yet. Start exploring and you’ll see new ones as they’re made.</AppText>
        )}

        {rest.length > 0 ? (
          <Animated.View entering={FadeInDown.delay(350).duration(550)} style={styles.section}>
            <AppText style={styles.sectionTitle}>More for you</AppText>
            <View style={styles.more}>
              {rest.map((p) => (
                <Pressable
                  key={p.trail.id}
                  accessibilityRole="button"
                  onPress={() => onOpen(p.trail.id)}
                  style={({ pressed }) => [styles.moreRow, pressed && styles.pressed]}
                >
                  <TrailPhoto trail={p.trail} width={76} height={76} corner={14} />
                  <View style={styles.moreText}>
                    <AppText style={styles.moreTitle}>{p.trail.title}</AppText>
                    <AppText style={styles.moreMeta} numberOfLines={1}>
                      {[creatorName(p.trail), p.trail.rating.average !== null ? `★ ${p.trail.rating.average.toFixed(1)}` : null, p.trail.neighborhood]
                        .filter(Boolean)
                        .join(' · ')}
                    </AppText>
                    <AppText style={styles.moreReason}>{p.reason}</AppText>
                  </View>
                </Pressable>
              ))}
            </View>
          </Animated.View>
        ) : null}
        <View style={styles.spacer} />
      </ScrollView>
      <BottomButton
        label={hero ? 'Save my trails' : 'Create an account'}
        onPress={onSave}
        below={
          <View style={styles.belowRow}>
            <AppText style={styles.free}>Free. Takes 10 seconds.</AppText>
          </View>
        }
      />
    </View>
  )
}

function HeroPhoto({ pick }: { pick: Pick }) {
  const { width } = useWindowDimensions()
  // The card is the screen width less its 20 pt margins.
  return <TrailPhoto trail={pick.trail} width={width - 40} height={340} corner={0} />
}

export function AccountSheet({
  signIn,
  picks,
  googleBusy,
  error,
  onGoogle,
  onEmail,
  onClose,
}: {
  signIn: boolean
  picks: Pick[]
  googleBusy: boolean
  error: string | null
  onGoogle: () => void
  onEmail: () => void
  onClose: () => void
}) {
  const insets = useSafeAreaInsets()
  const { width } = useWindowDimensions()
  const thumbs = picks.slice(0, 3)
  return (
    <View style={[StyleSheet.absoluteFill, styles.layer]}>
      <Animated.View entering={FadeIn} style={[StyleSheet.absoluteFill, styles.scrim]}>
        <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={onClose} style={styles.flex} />
      </Animated.View>
      <Animated.View
        entering={SlideInDown.duration(350).easing(Easing.bezier(0.2, 0.8, 0.2, 1))}
        accessibilityViewIsModal
        accessibilityLabel={signIn ? 'Log in' : 'Create account'}
        style={[
          styles.sheet,
          // The bottom corners follow the screen's; the top ones keep the board's 34.
          {
            borderBottomLeftRadius: concentricRadius(width),
            borderBottomRightRadius: concentricRadius(width),
            paddingBottom: 22 + Math.max(0, insets.bottom - 20),
          },
        ]}
      >
        {!signIn && thumbs.length > 0 ? (
          <View style={styles.thumbs}>
            {thumbs.map((p) => (
              <View key={p.trail.id} style={styles.thumb}>
                <TrailPhoto trail={p.trail} width={52} height={52} corner={14} />
              </View>
            ))}
          </View>
        ) : null}
        <AppText style={styles.sheetTitle} accessibilityRole="header">
          {signIn ? 'Welcome back' : `Keep your ${thumbs.length === 1 ? 'trail' : `${thumbs.length || 3} trails`}`}
        </AppText>
        <AppText style={styles.sheetSub}>
          {signIn ? 'Sign in to pick up where you left off.' : 'Make an account so your picks and saved trails are here next time you open the app.'}
        </AppText>
        <GoogleButton busy={googleBusy} onPress={onGoogle} />
        {error ? <AppText style={styles.sheetError}>{error}</AppText> : null}
        <Pressable accessibilityRole="button" onPress={onEmail} style={styles.emailLink}>
          <AppText style={styles.emailLinkText}>Use email instead</AppText>
        </Pressable>
      </Animated.View>
    </View>
  )
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  building: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 22,
    paddingHorizontal: 32,
    backgroundColor: colors.white,
  },
  ring: {
    width: 120,
    height: 120,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pct: {
    position: 'absolute',
    fontFamily: fonts.extrabold,
    fontSize: 26,
    letterSpacing: -0.8,
    color: colors.ink,
  },
  buildTitle: {
    fontFamily: fonts.extrabold,
    fontSize: 26,
    letterSpacing: -0.8,
    color: colors.ink,
  },
  lines: { gap: 10, minWidth: 250 },
  lineRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  lineDot: { width: 20, height: 20, borderRadius: 10, backgroundColor: colors.line, overflow: 'hidden' },
  lineDotOn: { borderRadius: 10, backgroundColor: colors.crumb, alignItems: 'center', justifyContent: 'center' },
  lineText: {
    fontFamily: fonts.regular,
    fontSize: text.base,
    color: colors.ink,
  },
  lineTextOff: { color: colors.lineStrong },
  picks: { paddingBottom: 20 },
  picksHead: { paddingHorizontal: 20, gap: 8 },
  kicker: {
    fontFamily: fonts.extrabold,
    fontSize: text.sm,
    letterSpacing: 0.5,
    color: colors.crumb,
  },
  picksTitle: {
    fontFamily: fonts.extrabold,
    fontSize: 30,
    lineHeight: 33,
    letterSpacing: -1,
    color: colors.ink,
  },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 4 },
  tag: {
    height: 30,
    paddingHorizontal: 12,
    borderRadius: 999,
    backgroundColor: colors.paper,
    justifyContent: 'center',
  },
  tagText: { fontFamily: fonts.semibold, fontSize: text.sm, color: colors.ink },
  section: { marginTop: 24, paddingHorizontal: 20 },
  sectionTitle: {
    marginBottom: 10,
    fontFamily: fonts.extrabold,
    fontSize: text.base,
    letterSpacing: -0.2,
    color: colors.ink,
  },
  hero: {
    height: 340,
    borderRadius: 22,
    overflow: 'hidden',
    backgroundColor: colors.sand,
    shadowColor: colors.ink,
    shadowOpacity: 0.2,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 14 },
  },
  reason: {
    position: 'absolute',
    left: 14,
    top: 14,
    height: 30,
    paddingHorizontal: 12,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.92)',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  reasonText: { fontFamily: fonts.bold, fontSize: text.sm, color: colors.ink },
  heroText: { position: 'absolute', left: 18, right: 18, bottom: 16, gap: 6 },
  heroTitle: {
    fontFamily: fonts.extrabold,
    fontSize: 26,
    lineHeight: 29,
    letterSpacing: -0.8,
    color: colors.white,
  },
  heroBy: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  heroAvatar: { borderRadius: 12, borderWidth: 1.5, borderColor: colors.white },
  heroByText: {
    flexShrink: 1,
    fontFamily: fonts.regular,
    fontSize: 14,
    color: colors.white,
    opacity: 0.9,
  },
  none: {
    marginTop: 24,
    paddingHorizontal: 20,
    fontFamily: fonts.regular,
    fontSize: text.base,
    lineHeight: 22,
    color: colors.ink2,
  },
  more: { gap: 14 },
  moreRow: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  pressed: { opacity: 0.7 },
  moreText: { flex: 1, minWidth: 0, gap: 3 },
  moreTitle: {
    fontFamily: fonts.bold,
    fontSize: text.lg,
    letterSpacing: -0.2,
    color: colors.ink,
  },
  moreMeta: {
    fontFamily: fonts.regular,
    fontSize: text.sm,
    color: colors.muted,
  },
  moreReason: {
    fontFamily: fonts.semibold,
    fontSize: text.sm,
    color: colors.crumbStrong,
  },
  spacer: { height: 170 },
  belowRow: { flexDirection: 'row', justifyContent: 'center', gap: 6 },
  free: { fontFamily: fonts.regular, fontSize: text.sm, color: colors.muted },
  sheetError: { fontFamily: fonts.regular, fontSize: text.sm, lineHeight: 19, color: colors.crumbDeep },
  emailLink: { height: 44, alignItems: 'center', justifyContent: 'center' },
  emailLinkText: { fontFamily: fonts.semibold, fontSize: text.base, color: colors.ink2 },
  layer: { zIndex: 20 },
  scrim: { backgroundColor: 'rgba(17,15,13,0.42)' },
  sheet: {
    position: 'absolute',
    left: SHEET_INSET,
    right: SHEET_INSET,
    bottom: SHEET_INSET,
    paddingTop: 26,
    paddingHorizontal: 22,
    borderTopLeftRadius: 34,
    borderTopRightRadius: 34,
    backgroundColor: colors.white,
    gap: 8,
  },
  thumbs: { flexDirection: 'row', marginBottom: 4 },
  thumb: {
    marginRight: -12,
    borderRadius: 17,
    borderWidth: 3,
    borderColor: colors.white,
  },
  sheetTitle: {
    fontFamily: fonts.extrabold,
    fontSize: 24,
    letterSpacing: -0.7,
    color: colors.ink,
  },
  sheetSub: {
    marginBottom: 8,
    fontFamily: fonts.regular,
    fontSize: text.base,
    lineHeight: 22,
    color: colors.ink2,
  },
})
