/**
 * The welcome quiz (prototype Onboarding board): what you're into, who you go with,
 * what you spend and where you hang out, and how those pick your first trails from the
 * real feed. Answers stay on this phone (AsyncStorage) and are never sent anywhere.
 * Vibes map onto the database's trail categories, which is all a trail records about
 * itself. Used by src/app/welcome.tsx. No React here.
 */
import AsyncStorage from "@react-native-async-storage/async-storage";
import type { Category, FeedTrail } from "@breadcrumb/contracts";

export const VIBES = [
  { id: "coffee", label: "Coffee", categories: ["food_drink"] },
  { id: "food", label: "Food crawls", categories: ["food_drink"] },
  { id: "study", label: "Study spots", categories: ["arts_culture"] },
  { id: "park", label: "Parks and walks", categories: ["outdoors"] },
  { id: "night", label: "Nightlife", categories: ["food_drink"] },
  { id: "art", label: "Art and museums", categories: ["arts_culture"] },
  { id: "thrift", label: "Thrifting", categories: ["shopping", "affordable"] },
  { id: "sweets", label: "Sweets", categories: ["food_drink"] },
  { id: "gems", label: "Hidden gems", categories: ["attractions"] },
  { id: "music", label: "Live music", categories: ["arts_culture"] },
] as const satisfies readonly {
  id: string;
  label: string;
  categories: readonly Category[];
}[];

export type VibeId = (typeof VIBES)[number]["id"];

export const WITH = [
  { id: "solo", label: "Solo", sub: "Me and a good playlist" },
  {
    id: "friends",
    label: "Friends",
    sub: "Whoever’s free from the group chat",
  },
  { id: "date", label: "Dates", sub: "Something to impress" },
  { id: "family", label: "Family", sub: "When parents visit, too" },
] as const;

export type WithId = (typeof WITH)[number]["id"];

export const BUDGETS = [
  {
    mark: "$",
    label: "Keep it cheap",
    sub: "Mostly under $15",
    tag: "Under $15",
    fits: (cost: number) => cost < 15,
  },
  {
    mark: "$$",
    label: "Somewhere in the middle",
    sub: "$15 to $40",
    tag: "$15 to $40",
    fits: (cost: number) => cost >= 15 && cost <= 40,
  },
  {
    mark: "$$$",
    label: "Treat myself",
    sub: "$40 and up",
    tag: "$40 and up",
    fits: (cost: number) => cost > 40,
  },
] as const;

export type Taste = {
  vibes: VibeId[];
  with: WithId[];
  budget: number | null;
  hoods: string[];
};

export const NO_TASTE: Taste = { vibes: [], with: [], budget: null, hoods: [] };

const TASTE_KEY = "welcome:taste";
const SEEN_KEY = "welcome:seen";

export const vibeLabel = (id: VibeId) =>
  VIBES.find((v) => v.id === id)?.label ?? id;

/** Whether this phone has been through (or closed) the welcome. */
export async function welcomeSeen(): Promise<boolean> {
  return (await AsyncStorage.getItem(SEEN_KEY).catch(() => null)) === "1";
}

export async function markWelcomeSeen(): Promise<void> {
  await AsyncStorage.setItem(SEEN_KEY, "1").catch(() => undefined);
}

export async function saveTaste(taste: Taste): Promise<void> {
  await AsyncStorage.setItem(TASTE_KEY, JSON.stringify(taste)).catch(
    () => undefined,
  );
}

/** Which of your vibes a trail's category fits. */
const matchedVibes = (trail: FeedTrail, taste: Taste): VibeId[] =>
  taste.vibes.filter(
    (id) =>
      trail.category &&
      (
        VIBES.find((v) => v.id === id)?.categories as readonly Category[]
      ).includes(trail.category),
  );

export type Pick = { trail: FeedTrail; reason: string };

/** Your trails, best first, each with why it's here (the board's reasons). */
export function rankTrails(trails: FeedTrail[], taste: Taste): Pick[] {
  const score = (t: FeedTrail) =>
    matchedVibes(t, taste).length * 3 +
    (t.neighborhood && taste.hoods.includes(t.neighborhood) ? 2 : 0) +
    (taste.budget !== null &&
    t.estimatedCost !== null &&
    BUDGETS[taste.budget]!.fits(t.estimatedCost)
      ? 1
      : 0);
  return [...trails]
    .map((trail) => ({ trail, score: score(trail) }))
    .sort(
      (a, b) =>
        b.score - a.score ||
        (b.trail.rating.average ?? 0) - (a.trail.rating.average ?? 0),
    )
    .map(({ trail }) => {
      const m = matchedVibes(trail, taste).map(vibeLabel);
      const reason =
        m.length >= 2
          ? `You picked ${m[0]} and ${m[1]}`
          : m.length === 1
            ? `You picked ${m[0]}`
            : trail.neighborhood && taste.hoods.includes(trail.neighborhood)
              ? `Near ${trail.neighborhood}`
              : trail.rating.average !== null
                ? "Well rated"
                : "New on Breadcrumb";
      return { trail, reason };
    });
}

/** "Trails for coffee and food crawls people". */
export function summaryTitle(taste: Taste): string {
  const [a, b] = taste.vibes.map((id) => vibeLabel(id).toLowerCase());
  if (!a) return "Trails for you";
  return `Trails for ${b ? `${a} and ${b}` : a} people`;
}

/** The little tags under the title: your vibes, who with, budget and neighborhoods. */
export function tasteTags(taste: Taste): string[] {
  const tags: string[] = taste.vibes.slice(0, 3).map(vibeLabel);
  const first = WITH.find((w) => w.id === taste.with[0]);
  if (first) tags.push(`With ${first.label.toLowerCase()}`);
  if (taste.budget !== null) tags.push(BUDGETS[taste.budget]!.tag);
  if (taste.hoods.length)
    tags.push(
      taste.hoods[0]! +
        (taste.hoods.length > 1 ? ` + ${taste.hoods.length - 1}` : ""),
    );
  return tags;
}
