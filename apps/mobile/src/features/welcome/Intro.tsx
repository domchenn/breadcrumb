/**
 * The first welcome screen (prototype Onboarding board, step 0): three real trails from
 * the feed fanned out as photo cards, the orange "breadcrumb" wordmark, "Find your next
 * favorite morning. / afternoon. / night out. / weekend. / date." (the last word rolls
 * every 2.2 s; still with Reduce Motion), a line about the app, "Find my trails" and
 * "I already have an account". Used by src/app/welcome.tsx.
 */
import { useEffect, useState } from "react";
import { Image, Pressable, StyleSheet, View } from "react-native";
import Animated, {
  FadeInDown,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
  Easing,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";
import type { FeedTrail } from "@breadcrumb/contracts";
import { AppText } from "@/components/AppText";
import { Avatar } from "@/components/PersonRow";
import { PressableScale } from "@/components/PressableScale";
import { TrailThumb } from "@/components/TrailThumb";
import { useCardPhotos } from "@/features/explore/FeedCard";
import { colors, fonts, text } from "@/theme/tokens";

const WORDS = ["morning.", "afternoon.", "night out.", "weekend.", "date."];
const LINE = 40;
const CARD = { width: 210, height: 286 };
/** Left, right, then the middle card on top. */
const FAN = [
  { transform: [{ translateX: -82 }, { translateY: 18 }, { rotate: "-9deg" }] },
  { transform: [{ translateX: 82 }, { translateY: 18 }, { rotate: "9deg" }] },
  { transform: [{ translateX: 0 }, { translateY: 0 }, { rotate: "0deg" }] },
];

/** Dark at the bottom of a photo, clear above the middle, so white text reads. */
export function PhotoShade({ strength = 0.66 }: { strength?: number }) {
  return (
    <Svg style={StyleSheet.absoluteFill} pointerEvents="none">
      <Defs>
        <LinearGradient id="shade" x1="0" y1="1" x2="0" y2="0">
          <Stop offset="0" stopColor={colors.ink} stopOpacity={strength} />
          <Stop offset="0.52" stopColor={colors.ink} stopOpacity={0} />
        </LinearGradient>
      </Defs>
      <Rect width="100%" height="100%" fill="url(#shade)" />
    </Svg>
  );
}

/** The trail's first photo (cover, then the creator's), or its real map. */
export function TrailPhoto({
  trail,
  width,
  height,
  corner,
}: {
  trail: FeedTrail;
  width: number;
  height: number;
  corner: number;
}) {
  const photo = useCardPhotos(trail.id)?.[0]?.url ?? trail.coverImageUrl;
  return photo ? (
    <Image
      source={{ uri: photo }}
      accessibilityIgnoresInvertColors
      style={{
        width,
        height,
        borderRadius: corner,
        backgroundColor: colors.sand,
      }}
    />
  ) : (
    <TrailThumb
      id={trail.id}
      category={trail.category}
      places={trail.places}
      width={width}
      height={height}
      corner={corner}
    />
  );
}

export const creatorName = (t: FeedTrail) =>
  t.creator?.display_name?.trim() ||
  (t.creator?.username ? `@${t.creator.username}` : null);

function Card({ trail, index }: { trail: FeedTrail; index: number }) {
  const by = creatorName(trail);
  const rating =
    trail.rating.average !== null
      ? `★ ${trail.rating.average.toFixed(1)}`
      : null;
  return (
    // The entrance animates its own transform, so the fan's tilt sits on the view inside.
    <Animated.View
      entering={FadeInDown.delay(120 + index * 110)
        .springify()
        .damping(16)}
      style={styles.cardSlot}
    >
      <View style={[styles.card, FAN[index]]}>
        <TrailPhoto
          trail={trail}
          width={CARD.width}
          height={CARD.height}
          corner={0}
        />
        <PhotoShade />
        <View style={styles.cardText}>
          <AppText style={styles.cardTitle} numberOfLines={2}>
            {trail.title}
          </AppText>
          {by || rating ? (
            <View style={styles.cardBy}>
              {trail.creator ? (
                <View style={styles.cardAvatar}>
                  <Avatar person={trail.creator} size={18} />
                </View>
              ) : null}
              <AppText style={styles.cardByText} numberOfLines={1}>
                {[by, rating].filter(Boolean).join(" · ")}
              </AppText>
            </View>
          ) : null}
        </View>
      </View>
    </Animated.View>
  );
}

export function Intro({
  trails,
  onStart,
  onSignIn,
}: {
  trails: FeedTrail[];
  onStart: () => void;
  onSignIn: () => void;
}) {
  const insets = useSafeAreaInsets();
  const reduceMotion = useReducedMotion();
  const [word, setWord] = useState(0);
  const y = useSharedValue(0);

  // Roll to the next word; after the copy of the first word, jump back to the real one unseen.
  useEffect(() => {
    if (reduceMotion) return;
    const timer = setInterval(() => setWord((w) => w + 1), 2200);
    return () => clearInterval(timer);
  }, [reduceMotion]);

  useEffect(() => {
    y.set(
      withTiming(-LINE * word, {
        duration: 550,
        easing: Easing.bezier(0.65, 0, 0.35, 1),
      }),
    );
    if (word === WORDS.length) {
      const snap = setTimeout(() => {
        y.set(0);
        setWord(0);
      }, 600);
      return () => clearTimeout(snap);
    }
  }, [word, y]);

  const roll = useAnimatedStyle(() => ({
    transform: [{ translateY: y.get() }],
  }));
  const cards = trails.slice(0, 3);

  return (
    <View style={styles.screen}>
      <View
        style={[styles.fan, { top: insets.top + 74 }]}
        pointerEvents="none"
        accessibilityElementsHidden
      >
        {cards.map((t, i) => (
          <Card
            key={t.id}
            trail={t}
            index={cards.length === 3 ? i : i + 3 - cards.length}
          />
        ))}
      </View>
      <View style={[styles.bottom, { bottom: insets.bottom + 20 }]}>
        <AppText style={styles.brand}>breadcrumb</AppText>
        <View
          accessible
          accessibilityRole="header"
          accessibilityLabel="Find your next favorite outing."
        >
          <AppText style={styles.h1}>Find your next favorite</AppText>
          <View style={styles.wordWindow}>
            <Animated.View style={roll}>
              {[...WORDS, WORDS[0]].map((w, i) => (
                <AppText key={i} style={[styles.h1, styles.word]}>
                  {w}
                </AppText>
              ))}
            </Animated.View>
          </View>
        </View>
        <AppText style={styles.lede}>
          Little routes made by people who know their city: the café, the walk
          and the spot after.
        </AppText>
        <PressableScale
          accessibilityRole="button"
          haptic
          onPress={onStart}
          style={styles.start}
        >
          <AppText style={styles.startText}>Find my trails</AppText>
        </PressableScale>
        <Pressable
          accessibilityRole="button"
          onPress={onSignIn}
          style={styles.signIn}
        >
          <AppText style={styles.signInText}>I already have an account</AppText>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.white },
  fan: {
    position: "absolute",
    left: 0,
    right: 0,
    height: 320,
    alignItems: "center",
  },
  cardSlot: { position: "absolute", width: CARD.width, height: CARD.height },
  card: {
    width: CARD.width,
    height: CARD.height,
    borderRadius: 24,
    overflow: "hidden",
    backgroundColor: colors.sand,
  },
  cardText: { position: "absolute", left: 14, right: 14, bottom: 14, gap: 6 },
  cardTitle: {
    fontFamily: fonts.extrabold,
    fontSize: 18,
    lineHeight: 21,
    letterSpacing: -0.4,
    color: colors.white,
  },
  cardBy: { flexDirection: "row", alignItems: "center", gap: 6 },
  cardAvatar: { borderRadius: 10, borderWidth: 1.5, borderColor: colors.white },
  cardByText: {
    flexShrink: 1,
    fontFamily: fonts.semibold,
    fontSize: text.xs,
    color: colors.white,
    opacity: 0.9,
  },
  bottom: { position: "absolute", left: 24, right: 24, gap: 12 },
  brand: {
    fontFamily: fonts.extrabold,
    fontSize: text.lg,
    letterSpacing: -0.4,
    color: colors.crumb,
  },
  h1: {
    fontFamily: fonts.extrabold,
    fontSize: 36,
    lineHeight: LINE,
    letterSpacing: -1.4,
    color: colors.ink,
  },
  wordWindow: { height: LINE, overflow: "hidden" },
  word: { height: LINE, color: colors.crumb },
  lede: {
    fontFamily: fonts.regular,
    fontSize: text.md,
    lineHeight: 23,
    color: colors.ink2,
  },
  start: {
    marginTop: 8,
    height: 56,
    borderRadius: 999,
    backgroundColor: colors.ink,
    alignItems: "center",
    justifyContent: "center",
  },
  startText: { fontFamily: fonts.bold, fontSize: text.lg, color: colors.white },
  signIn: { height: 40, alignItems: "center", justifyContent: "center" },
  signInText: {
    fontFamily: fonts.semibold,
    fontSize: text.base,
    color: colors.ink2,
  },
});
