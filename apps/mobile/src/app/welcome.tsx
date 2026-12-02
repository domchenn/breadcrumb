/**
 * Welcome (prototype Onboarding board), shown once on a phone that isn't signed in (the
 * root layout opens it). Intro → What are you into? (3+ vibes) → Who do you usually go
 * with? → What do you usually spend? → Where do you hang out? (your location, read once
 * on the phone to find the nearest neighborhood with trails, never stored or sent; or
 * pick neighborhoods) → Building your trails → your picks from the real feed. "Save my
 * trails" opens the account sheet (email, via /sign-in); once you're in, the three picks
 * are saved and new accounts go on to set up a profile (/onboarding). "Not now" just
 * closes it. Answers stay on the phone (features/welcome/taste.ts).
 */
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { useFocusEffect, useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Animated, { FadeIn, SlideInRight } from "react-native-reanimated";
import {
  BookOpen,
  Coffee,
  Gem,
  Heart,
  House,
  IceCreamCone,
  Moon,
  Music,
  Navigation,
  Palette,
  Shirt,
  Soup,
  TreeDeciduous,
  User,
  Users,
  type LucideIcon,
} from "lucide-react-native";
import type { FeedTrail } from "@breadcrumb/contracts";
import { AppText } from "@/components/AppText";
import { PressableScale } from "@/components/PressableScale";
import { NO_FILTERS } from "@/features/explore/filters";
import { fetchTrails } from "@/features/explore/trailData";
import { Intro } from "@/features/welcome/Intro";
import {
  BottomButton,
  ChoiceRow,
  QuizHeader,
  StepTitle,
  TogglePill,
  welcomeStyles,
} from "@/features/welcome/parts";
import { AccountSheet, Building, Picks } from "@/features/welcome/Results";
import {
  BUDGETS,
  NO_TASTE,
  VIBES,
  WITH,
  markWelcomeSeen,
  rankTrails,
  saveTaste,
  summaryTitle,
  tasteTags,
  vibeLabel,
  type Taste,
  type VibeId,
  type WithId,
} from "@/features/welcome/taste";
import { api } from "@/lib/api";
import { getHere } from "@/lib/location";
import { milesBetween } from "@/lib/mbta";
import { useSession } from "@/lib/session";
import { colors, fonts, text } from "@/theme/tokens";

const VIBE_ICONS: Record<VibeId, LucideIcon> = {
  coffee: Coffee,
  food: Soup,
  study: BookOpen,
  park: TreeDeciduous,
  night: Moon,
  art: Palette,
  thrift: Shirt,
  sweets: IceCreamCone,
  gems: Gem,
  music: Music,
};
const WITH_ICONS: Record<WithId, LucideIcon> = {
  solo: User,
  friends: Users,
  date: Heart,
  family: House,
};

/** When the ring reaches each percentage (the board's timing), then the picks show. */
const BUILD: [number, number][] = [
  [250, 22],
  [800, 48],
  [1350, 71],
  [1900, 90],
  [2350, 100],
];
const BUILD_DONE = 2900;

const toggle = <T,>(list: T[], value: T) =>
  list.includes(value) ? list.filter((v) => v !== value) : [...list, value];

export default function WelcomeScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { session, profile } = useSession();
  const [step, setStep] = useState(0);
  const [taste, setTaste] = useState<Taste>(NO_TASTE);
  const [trails, setTrails] = useState<FeedTrail[]>([]);
  const [neighborhoods, setNeighborhoods] = useState<string[]>([]);
  const [near, setNear] = useState<string | null | "denied" | "busy">(null);
  const [pct, setPct] = useState(0);
  const [sheet, setSheet] = useState<"sign-up" | "sign-in" | null>(null);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const wantsSave = useRef(false);

  useEffect(() => {
    let cancelled = false;
    fetchTrails(NO_FILTERS, false).then(
      (s) => !cancelled && s.status === "ready" && setTrails(s.trails),
    );
    api
      ?.getNeighborhoods()
      .then((names) => !cancelled && setNeighborhoods(names))
      .catch(() => undefined);
    const pending = timers.current;
    return () => {
      cancelled = true;
      pending.forEach(clearTimeout);
    };
  }, []);

  const picks = useMemo(
    () => rankTrails(trails, taste).slice(0, 3),
    [trails, taste],
  );

  // Back here signed in (the sign-in screen has closed): keep the picks if that's why
  // you signed up, then a new account sets up its profile. Once.
  const handled = useRef(false);
  useFocusEffect(
    useCallback(() => {
      if (!session || !profile || handled.current) return;
      handled.current = true;
      void (async () => {
        if (wantsSave.current && api) {
          const client = api;
          await Promise.all(
            picks.map((p) =>
              client.saveTrail(p.trail.id).catch(() => undefined),
            ),
          );
        }
        await markWelcomeSeen();
        if (!profile.username) router.replace("/onboarding");
        else router.back();
      })();
    }, [session, profile, picks, router]),
  );

  const update = (patch: Partial<Taste>) =>
    setTaste((t) => ({ ...t, ...patch }));

  function build() {
    void saveTaste(taste);
    timers.current.forEach(clearTimeout);
    setPct(0);
    setStep(5);
    timers.current = [
      ...BUILD.map(([at, value]) => setTimeout(() => setPct(value), at)),
      setTimeout(() => setStep(6), BUILD_DONE),
    ];
  }

  const next = () => (step === 4 ? build() : setStep(step + 1));

  async function locate() {
    setNear("busy");
    const here = await getHere();
    if (here === "denied") return setNear("denied");
    // The neighborhood of the trail starting closest to you.
    let best: { hood: string; miles: number } | null = null;
    for (const t of trails) {
      const first = t.places[0];
      if (
        !t.neighborhood ||
        !first ||
        first.latitude === null ||
        first.longitude === null
      )
        continue;
      const miles = milesBetween(here, {
        latitude: first.latitude,
        longitude: first.longitude,
      });
      if (!best || miles < best.miles) best = { hood: t.neighborhood, miles };
    }
    setNear(best?.hood ?? null);
    if (best)
      update({
        hoods: [best.hood, ...taste.hoods.filter((h) => h !== best!.hood)],
      });
  }

  function finish() {
    void markWelcomeSeen();
    router.back();
  }

  const page = [welcomeStyles.page, { paddingTop: insets.top + 64 }];
  const nv = taste.vibes.length;
  const located = near !== null && near !== "denied" && near !== "busy";

  return (
    <View style={styles.screen}>
      {step === 0 ? (
        <Intro
          trails={trails}
          onStart={() => setStep(1)}
          onSignIn={() => setSheet("sign-in")}
        />
      ) : null}

      {step === 1 ? (
        <Step key={1}>
          <ScrollView contentContainerStyle={page}>
            <StepTitle title="What are you into?" line="Pick at least 3." />
            <View style={styles.pills}>
              {VIBES.map((v) => (
                <TogglePill
                  key={v.id}
                  label={v.label}
                  icon={VIBE_ICONS[v.id]}
                  on={taste.vibes.includes(v.id)}
                  onPress={() => update({ vibes: toggle(taste.vibes, v.id) })}
                />
              ))}
            </View>
          </ScrollView>
          <BottomButton
            label={nv >= 3 ? "Continue" : `Pick ${3 - nv} more`}
            enabled={nv >= 3}
            onPress={() => setStep(2)}
          />
        </Step>
      ) : null}

      {step === 2 ? (
        <Step key={2}>
          <ScrollView contentContainerStyle={page}>
            <StepTitle
              title="Who do you usually go with?"
              line="Pick any that fit."
            />
            <View style={styles.rows}>
              {WITH.map((w, i) => {
                const Icon = WITH_ICONS[w.id];
                return (
                  <ChoiceRow
                    key={w.id}
                    first={i === 0}
                    lead={
                      <Icon size={19} strokeWidth={2} color={colors.ink2} />
                    }
                    label={w.label}
                    sub={w.sub}
                    on={taste.with.includes(w.id)}
                    onPress={() => update({ with: toggle(taste.with, w.id) })}
                  />
                );
              })}
            </View>
          </ScrollView>
          <BottomButton
            label="Continue"
            enabled={taste.with.length > 0}
            onPress={() => setStep(3)}
          />
        </Step>
      ) : null}

      {step === 3 ? (
        <Step key={3}>
          <ScrollView contentContainerStyle={page}>
            <StepTitle
              title="What do you usually spend?"
              line="Per outing, roughly. You can always filter later."
            />
            <View style={styles.rows}>
              {BUDGETS.map((b, i) => (
                <ChoiceRow
                  key={b.mark}
                  first={i === 0}
                  radio
                  lead={
                    <AppText style={welcomeStyles.leadText}>{b.mark}</AppText>
                  }
                  label={b.label}
                  sub={b.sub}
                  on={taste.budget === i}
                  onPress={() => update({ budget: i })}
                />
              ))}
            </View>
          </ScrollView>
          <BottomButton
            label="Continue"
            enabled={taste.budget !== null}
            onPress={() => setStep(4)}
          />
        </Step>
      ) : null}

      {step === 4 ? (
        <Step key={4}>
          <ScrollView contentContainerStyle={[page, styles.narrow]}>
            <StepTitle
              title="Where do you hang out?"
              line="The neighborhoods you’d go exploring."
            />
            <PressableScale
              accessibilityRole="button"
              disabled={near === "busy"}
              onPress={() => void locate()}
              style={[styles.location, located && styles.locationOn]}
            >
              <Navigation size={20} strokeWidth={2.2} color={colors.blue} />
              <View style={styles.locationText}>
                <AppText style={styles.locationTitle}>
                  {located
                    ? `You’re near ${near}`
                    : near === "busy"
                      ? "Finding you…"
                      : "Use my location"}
                </AppText>
                <AppText style={styles.locationSub}>
                  {near === "denied"
                    ? "Location is off. Pick neighborhoods below."
                    : "Only while the app is open. Never saved."}
                </AppText>
              </View>
            </PressableScale>
            {neighborhoods.length > 0 ? (
              <Animated.View entering={FadeIn}>
                <AppText style={styles.hoodsTitle}>
                  {located ? "Neighborhoods near you" : "Pick neighborhoods"}
                </AppText>
                <View style={styles.pills}>
                  {neighborhoods.map((h) => (
                    <TogglePill
                      key={h}
                      label={h}
                      on={taste.hoods.includes(h)}
                      onPress={() => update({ hoods: toggle(taste.hoods, h) })}
                      lead={
                        located && h === near ? (
                          <Navigation
                            size={13}
                            strokeWidth={2.4}
                            color={
                              taste.hoods.includes(h)
                                ? colors.white
                                : colors.blue
                            }
                          />
                        ) : undefined
                      }
                    />
                  ))}
                </View>
              </Animated.View>
            ) : null}
          </ScrollView>
          <BottomButton
            label="Show my trails"
            enabled={taste.hoods.length > 0}
            onPress={build}
          />
        </Step>
      ) : null}

      {step >= 1 && step <= 4 ? (
        <QuizHeader
          step={step}
          onBack={() => setStep(step - 1)}
          onSkip={next}
        />
      ) : null}

      {step === 5 ? (
        <Building
          pct={pct}
          lines={[
            `Matching ${nv ? vibeLabel(taste.vibes[0]!).toLowerCase() : "great"} spots`,
            `Checking routes near ${taste.hoods[0] ?? "you"}`,
            "Picking a trail for this weekend",
          ]}
        />
      ) : null}

      {step === 6 ? (
        <Picks
          title={summaryTitle(taste)}
          tags={tasteTags(taste)}
          picks={picks}
          onOpen={(id) => router.push(`/trail/${id}`)}
          onSave={() => setSheet("sign-up")}
          onLater={finish}
        />
      ) : null}

      {sheet ? (
        <AccountSheet
          signIn={sheet === "sign-in"}
          picks={picks}
          onClose={() => setSheet(null)}
          onEmail={() => {
            wantsSave.current = sheet === "sign-up";
            setSheet(null);
            router.push(`/sign-in?mode=${sheet}`);
          }}
        />
      ) : null}
    </View>
  );
}

/** A quiz step sliding in from the right (the board's bc-in). */
function Step({ children }: { children: ReactNode }) {
  return (
    <Animated.View entering={SlideInRight.duration(350)} style={styles.flex}>
      {children}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  screen: { flex: 1, backgroundColor: colors.white },
  pills: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 26 },
  rows: { marginTop: 18 },
  narrow: { paddingHorizontal: 16 },
  location: {
    marginTop: 24,
    height: 56,
    paddingHorizontal: 16,
    borderRadius: 18,
    borderWidth: 1.5,
    borderColor: colors.lineStrong,
    backgroundColor: colors.white,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  locationOn: { borderColor: colors.blue },
  locationText: { flex: 1, gap: 1 },
  locationTitle: {
    fontFamily: fonts.bold,
    fontSize: text.base,
    color: colors.ink,
  },
  locationSub: {
    fontFamily: fonts.regular,
    fontSize: text.sm,
    color: colors.muted,
  },
  hoodsTitle: {
    marginTop: 22,
    marginHorizontal: 4,
    fontFamily: fonts.bold,
    fontSize: text.base,
    color: colors.ink2,
  },
});
