/**
 * Make a trail's guesses from the places you add (prototype Make board): a readable kind
 * for Apple's place categories ("Cafe" → "Café"), the trail category most stops fit, and
 * a starting name like "Back Bay Café Crawl". Only guesses: you can change any of them.
 * Used by src/app/make.tsx. No React here.
 */
import type { Category } from '@breadcrumb/contracts'

/** Apple's kinds (MKPointOfInterestCategory without its prefix) that read better renamed. */
const KIND_LABELS: Record<string, string> = {
  Cafe: 'Café',
  FoodMarket: 'Market',
  NationalPark: 'Park',
  MovieTheater: 'Cinema',
  Store: 'Shop',
  AmusementPark: 'Amusement park',
}

/** Which trail category each kind of place belongs to. Kinds not listed fit none. */
const KIND_CATEGORIES: Record<string, Category> = {
  Bakery: 'food_drink',
  Brewery: 'food_drink',
  Cafe: 'food_drink',
  FoodMarket: 'food_drink',
  Nightlife: 'food_drink',
  Restaurant: 'food_drink',
  Winery: 'food_drink',
  Beach: 'outdoors',
  Marina: 'outdoors',
  NationalPark: 'outdoors',
  Park: 'outdoors',
  Library: 'arts_culture',
  MovieTheater: 'arts_culture',
  Museum: 'arts_culture',
  Theater: 'arts_culture',
  MusicVenue: 'arts_culture',
  Store: 'shopping',
  AmusementPark: 'attractions',
  Aquarium: 'attractions',
  Landmark: 'attractions',
  Stadium: 'attractions',
  Zoo: 'attractions',
}

/** "Cafe" → "Café", "MusicVenue" → "Music venue"; null stays null. */
export function kindLabel(kind: string | null | undefined): string | null {
  if (!kind) return null
  return KIND_LABELS[kind] ?? kind.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/ (\w)/g, (_, c: string) => ` ${c.toLowerCase()}`)
}

/** The value that shows up most (the earliest one wins a tie), or null. */
function mostCommon(values: (string | null | undefined)[]): string | null {
  const counts = new Map<string, number>()
  for (const v of values) if (v) counts.set(v, (counts.get(v) ?? 0) + 1)
  let best: string | null = null
  for (const [v, n] of counts) if (best === null || n > counts.get(best)!) best = v
  return best
}

type Guessable = { kind: string | null; neighborhood: string | null }

/** The category most of your stops fit, or null when none of them say. */
export function guessCategory(stops: Guessable[]): Category | null {
  return mostCommon(stops.map((s) => (s.kind ? KIND_CATEGORIES[s.kind] : null))) as Category | null
}

/** A starting name from the main neighborhood and the kind of trail: "Back Bay Café Crawl". */
export function guessName(stops: Guessable[], category: Category | null): string {
  const hood = mostCommon(stops.map((s) => s.neighborhood))
  const kind = mostCommon(stops.map((s) => s.kind))
  const word =
    category === 'food_drink'
      ? kind === 'Cafe' || kind === 'Bakery'
        ? 'Café Crawl'
        : kind === 'Nightlife' || kind === 'Brewery' || kind === 'Winery'
          ? 'Night Out'
          : 'Food Crawl'
      : category === 'outdoors'
        ? 'Park Walk'
        : category === 'arts_culture'
          ? 'Culture Walk'
          : category === 'shopping'
            ? 'Shopping Walk'
            : 'Walk'
  return hood ? `${hood} ${word}` : 'My trail'
}
