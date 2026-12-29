#!/usr/bin/env node
/**
 * Test people for STAGING only, so Home and trail pages look lived-in while we build:
 * made-up accounts with cartoon avatars (DiceBear "notionists", CC0), each posting days out
 * at real Boston places. The first seven are below, with coordinates and photos from each
 * stop's Wikipedia article; the rest are in seed-staging-people.json (researched from what
 * residents recommend; places from OpenStreetMap, © OpenStreetMap contributors, ODbL; photos
 * from Wikimedia Commons, credited in their caption). They follow, finish and review each
 * other's days. Everything goes through the staging API as each test person, so the
 * usual rules (RLS, save_trail, photo cleaning) apply; the service role only creates the
 * accounts (staging gives it no table access, rightly). Each stop's tip is its crumb.
 * With SEED_FOLLOW_ME, the test people follow you; follow them back in the app.
 *
 * Refuses anything but the staging project (ref amedzumavcsjcaueldzs). Safe to re-run:
 * people, trails, photos, follows and reviews that exist are left alone.
 *
 *   npm run build -w @breadcrumb/contracts
 *   node scripts/seed-staging-people.mjs --dry-run      (checks the data; needs no key, sends nothing)
 *   SEED_SERVICE_ROLE_KEY=… [SEED_FOLLOW_ME=yourusername] node scripts/seed-staging-people.mjs
 *
 * Reads the staging API URL, Supabase URL and publishable key from apps/mobile/.env.
 * The service-role key comes only from your shell; never put it in a file.
 */
import { randomBytes } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { createApiClient } from '../packages/contracts/dist/index.js'

const STAGING_REF = 'amedzumavcsjcaueldzs'
const UA = 'breadcrumb-dev-seed/0.1 (staging test data script)'

// ---------------------------------------------------------------------------
// Settings and the staging-only guard
// ---------------------------------------------------------------------------

const DRY_RUN = process.argv.includes('--dry-run')
const env = DRY_RUN ? {} : Object.fromEntries(
  readFileSync(new URL('../apps/mobile/.env', import.meta.url), 'utf8')
    .split('\n')
    .map((line) => line.match(/^\s*([A-Z_]+)\s*=\s*(.*)\s*$/))
    .filter(Boolean)
    .map((m) => [m[1], m[2]]),
)
const SUPABASE_URL = (env.EXPO_PUBLIC_SUPABASE_URL ?? '').replace(/\/$/, '')
const API_URL = (env.EXPO_PUBLIC_API_URL ?? '').replace(/\/$/, '')
const PUBLISHABLE = env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? ''
const SERVICE = process.env.SEED_SERVICE_ROLE_KEY ?? ''
const FOLLOW_ME = process.env.SEED_FOLLOW_ME?.trim().replace(/^@/, '') || null
if (FOLLOW_ME === 'YOURNAME') {
  console.error('\n✗ SEED_FOLLOW_ME is the example value; use your own staging username.')
  process.exit(1)
}

function fail(message) {
  console.error(`\n✗ ${message}`)
  process.exit(1)
}
if (!DRY_RUN) {
  if (SUPABASE_URL !== `https://${STAGING_REF}.supabase.co`) fail(`apps/mobile/.env must point at staging (${STAGING_REF}); it points at ${SUPABASE_URL || 'nothing'}.`)
  if (!API_URL || !PUBLISHABLE) fail('apps/mobile/.env needs EXPO_PUBLIC_API_URL and EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY.')
  if (!SERVICE) fail('Set SEED_SERVICE_ROLE_KEY to the staging secret key (Supabase dashboard → breadcrumb-staging → Project Settings → API Keys → Secret keys).')
  if (SERVICE.includes('xxxx')) fail('SEED_SERVICE_ROLE_KEY is the example value; paste the real staging secret key.')
  // The staging API must also talk to staging, not production.
  const meta = await fetch(`${API_URL}/v1/meta`).then((r) => r.json()).catch(() => null)
  if (meta && JSON.stringify(meta).includes('gekcvmzpahocsxnvsdyy')) fail('That API talks to production. Stopping.')
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

// ---------------------------------------------------------------------------
// The test people and their days (real places; each tip is the test person's own words, saved as the stop's crumb)
// ---------------------------------------------------------------------------

const avatar = (seed) => `https://api.dicebear.com/9.x/notionists/png?seed=${encodeURIComponent(seed)}&size=256&backgroundColor=e7e4dd`

/** wiki = the English Wikipedia article, for the stop's coordinates and lead photo. */
const PEOPLE = [
  {
    key: 'maya', name: 'Maya', username: 'maya_test', bio: 'Test account. Back Bay weekends.',
    trail: {
      title: 'A slow Saturday in Back Bay', category: 'attractions', neighborhood: 'Back Bay', minutes: 240, cost: 15,
      stops: [
        { name: 'Public Garden', wiki: 'Public_Garden_(Boston)', address: 'Boston, MA', note: 'Start by the lagoon and cross the little bridge.' },
        { name: 'Trinity Church', wiki: 'Trinity_Church_(Boston)', address: '206 Clarendon St, Boston, MA', note: 'Look up when you walk in.' },
        { name: 'Boston Public Library', wiki: 'Boston_Public_Library,_McKim_Building', address: '700 Boylston St, Boston, MA', note: 'Find a seat in the big reading room.' },
      ],
    },
  },
  {
    key: 'gio', name: 'Gio', username: 'gio_test', bio: 'Test account. Usually outside.',
    trail: {
      title: 'Trees, then the pond', category: 'outdoors', neighborhood: 'Jamaica Plain', minutes: 180, cost: 0,
      stops: [
        { name: 'Arnold Arboretum', wiki: 'Arnold_Arboretum', address: '125 Arborway, Boston, MA', note: 'Walk up Peters Hill for the view.' },
        { name: 'Jamaica Pond', wiki: 'Jamaica_Pond', address: 'Jamaicaway, Boston, MA', note: 'The loop is about an hour at an easy pace.' },
      ],
    },
  },
  {
    key: 'sam', name: 'Sam', username: 'sam_test', bio: 'Test account. Downtown on Fridays.',
    trail: {
      title: 'Old Boston after work', category: 'attractions', neighborhood: 'Downtown', minutes: 120, cost: 0,
      stops: [
        { name: 'Boston Common', wiki: 'Boston_Common', address: 'Boston, MA', note: 'Cut across from Park Street.' },
        { name: 'Massachusetts State House', wiki: 'Massachusetts_State_House', address: '24 Beacon St, Boston, MA', note: 'The gold dome is best right before sunset.' },
        { name: 'Granary Burying Ground', wiki: 'Granary_Burying_Ground', address: 'Tremont St, Boston, MA', note: 'Quiet, two minutes from the Common.' },
      ],
    },
  },
  {
    key: 'jules', name: 'Jules', username: 'jules_test', bio: 'Test account. Anything by the water.',
    trail: {
      title: 'A date by the water', category: 'arts_culture', neighborhood: 'Seaport', minutes: 210, cost: 20,
      stops: [
        { name: 'Rowes Wharf', wiki: 'Rowes_Wharf', address: '30 Rowes Wharf, Boston, MA', note: 'Walk through the arch to the water.' },
        { name: 'Boston Harborwalk', wiki: 'Boston_Harborwalk', address: 'Boston, MA', note: 'Follow it over the bridge toward the Seaport.' },
        { name: 'Institute of Contemporary Art', wiki: 'Institute_of_Contemporary_Art,_Boston', address: '25 Harbor Shore Dr, Boston, MA', note: 'Save time for the room that hangs over the harbor.' },
      ],
    },
  },
  {
    key: 'leo', name: 'Leo', username: 'leo_test', bio: 'Test account. Museums when it rains.',
    trail: {
      title: 'Two museums and the Fens', category: 'arts_culture', neighborhood: 'Fenway', minutes: 300, cost: 45,
      stops: [
        { name: 'Museum of Fine Arts', wiki: 'Museum_of_Fine_Arts,_Boston', address: '465 Huntington Ave, Boston, MA', note: 'Pick one wing and stay there.' },
        { name: 'Back Bay Fens', wiki: 'Back_Bay_Fens', address: 'Boston, MA', note: 'Walk through the rose garden between the two.' },
        { name: 'Isabella Stewart Gardner Museum', wiki: 'Isabella_Stewart_Gardner_Museum', address: '25 Evans Way, Boston, MA', note: 'Sit by the courtyard for a while.' },
      ],
    },
  },
  {
    key: 'priya', name: 'Priya', username: 'priya_test', bio: 'Test account. Mostly the North End.',
    trail: {
      title: 'North End in an afternoon', category: 'food_drink', neighborhood: 'North End', minutes: 150, cost: 12,
      stops: [
        { name: 'Paul Revere House', wiki: 'Paul_Revere_House', address: '19 North Square, Boston, MA', note: 'Small inside, so go early.' },
        { name: 'Old North Church', wiki: 'Old_North_Church', address: '193 Salem St, Boston, MA', note: 'The garden out back is easy to miss.' },
        { name: "Mike's Pastry", wiki: "Mike's_Pastry", address: '300 Hanover St, Boston, MA', note: 'Get a cannoli to go.' },
      ],
    },
  },
  {
    key: 'theo', name: 'Theo', username: 'theo_test', bio: 'Test account. Bookshops and shows in Cambridge.',
    trail: {
      title: 'Art, poems and a show', category: 'arts_culture', neighborhood: 'Harvard Square', minutes: 240, cost: 30,
      stops: [
        { name: 'Harvard Art Museums', wiki: 'Harvard_Art_Museums', address: '32 Quincy St, Cambridge, MA', note: 'Start at the top floor and work down.' },
        { name: 'Grolier Poetry Book Shop', wiki: 'Grolier_Poetry_Book_Shop', address: '6 Plympton St, Cambridge, MA', note: 'Ask what they’re reading.' },
        { name: 'Club Passim', wiki: 'Club_Passim', address: '47 Palmer St, Cambridge, MA', note: 'Check who’s playing before you go.' },
      ],
    },
  },
]

/** The rest: { people: [{ key, name, bio, days: [{ title, …, stops: [{ name, address, latitude, longitude, travel, note, photo }], reviews }] }] } */
const MORE = JSON.parse(readFileSync(new URL('./seed-staging-people.json', import.meta.url), 'utf8')).people.map((p) => ({ ...p, username: `${p.key}_test` }))

/** Who follows whom (by key). */
const FOLLOWS = {
  maya: ['gio', 'sam', 'jules', 'leo'],
  gio: ['maya', 'sam'],
  sam: ['maya', 'gio', 'jules'],
  jules: ['maya', 'leo'],
  leo: ['maya', 'jules', 'theo'],
  priya: ['maya'],
  theo: ['leo'],
}

/** Who finished whose day, whether they'd do it again (again, good, not_for_me) and their review. */
const FINISHES = [
  { who: 'sam', of: 'maya', verdict: 'again', review: 'Took my parents. They still bring up the library.' },
  { who: 'gio', of: 'maya', verdict: 'again', review: 'We skipped the church and got to the library earlier. Worked great.' },
  { who: 'leo', of: 'maya', verdict: 'good', review: 'Lovely, but the Garden is cold in December.' },
  { who: 'maya', of: 'gio', verdict: 'again', review: 'So pretty. Wear real shoes.' },
  { who: 'maya', of: 'jules', verdict: 'again', review: 'Best date I’ve planned without planning.' },
  { who: 'leo', of: 'jules', verdict: 'again', review: 'Go right before sunset.' },
  { who: 'jules', of: 'leo', verdict: 'good', review: 'Loved both, but two museums is a lot for one day.' },
  { who: 'theo', of: 'leo', verdict: 'again', review: 'The courtyard alone is worth it.' },
  { who: 'maya', of: 'priya', verdict: 'again', review: 'Short and sweet. The cannoli line moves fast.' },
  { who: 'leo', of: 'theo', verdict: 'again', review: 'Art, books, then music. All inside, perfect for a rainy day.' },
]

/** Everyone, with their days in one shape. New people go at the end: an account's id is its position. */
const ALL = [...PEOPLE.map(({ trail, ...p }) => ({ ...p, days: [trail] })), ...MORE]

/**
 * The newer people's follows and finishes, worked out from the list so reruns match: each
 * follows five others (the first two follow back), and each review is by someone who
 * follows its author when there are enough of them.
 */
const NEW_KEYS = MORE.map((p) => p.key)
for (const [i, key] of NEW_KEYS.entries()) {
  const at = (step) => NEW_KEYS[(i + step) % NEW_KEYS.length]
  FOLLOWS[key] = [...new Set([at(1), at(NEW_KEYS.length - 1), at(5), at(9), at(14), PEOPLE[i % PEOPLE.length].key])].filter((k) => k !== key)
  if (i < 14) FOLLOWS[PEOPLE[i % PEOPLE.length].key].push(key)
}
for (const [i, person] of MORE.entries()) {
  const fans = [...NEW_KEYS.filter((k) => FOLLOWS[k].includes(person.key)), ...PEOPLE.map((p) => p.key)]
  for (const [d, day] of person.days.entries()) {
    day.reviews.forEach((r, n) => FINISHES.push({ who: fans[(i + d + n) % fans.length], of: person.key, day: d, verdict: r.verdict, review: r.text }))
  }
}

/** Stops the run on a mistake in the data, before anything is sent. */
function checkData() {
  const CATEGORIES = ['food_drink', 'outdoors', 'arts_culture', 'shopping', 'attractions', 'affordable']
  const MODES = ['walk', 'train', 'bus', 'bike', 'ferry', 'drive']
  const problems = []
  const keys = ALL.map((p) => p.key)
  if (new Set(keys).size !== keys.length) problems.push('two people share a key')
  for (const p of MORE) {
    if (!/^[a-z0-9_]{3,30}$/.test(p.username)) problems.push(`${p.key}: username`)
    if (!p.days.some((day) => day.stops.some((s) => s.photo))) problems.push(`${p.key}: no photo on any day`)
    if (!p.bio.startsWith('Test account.')) problems.push(`${p.key}: bio must start with "Test account."`)
    for (const [d, day] of p.days.entries()) {
      const where = `${p.key} day ${d + 1}`
      if (!CATEGORIES.includes(day.category)) problems.push(`${where}: category ${day.category}`)
      if (day.stops.length < 2 || day.stops.length > 8) problems.push(`${where}: ${day.stops.length} stops`)
      if (!(day.minutes > 0) || !(day.cost >= 0)) problems.push(`${where}: minutes or cost`)
      for (const [i, s] of day.stops.entries()) {
        const near = s.latitude > 42.1 && s.latitude < 42.6 && s.longitude > -71.4 && s.longitude < -70.8
        if (!near) problems.push(`${where}: ${s.name} isn't near Boston`)
        if (i === 0 ? s.travel !== null : !MODES.includes(s.travel)) problems.push(`${where}: how you get to ${s.name}`)
      }
    }
  }
  const pairs = FINISHES.map((f) => `${f.who}>${f.of}/${f.day ?? 0}`)
  for (const [i, pair] of pairs.entries()) {
    if (pairs.indexOf(pair) !== i) problems.push(`${pair}: reviewed twice`)
    if (FINISHES[i].who === FINISHES[i].of) problems.push(`${pair}: reviews their own`)
  }
  if (problems.length) fail(`The data has mistakes:\n  ${problems.join('\n  ')}`)
}
checkData()
if (DRY_RUN) {
  const days = ALL.flatMap((p) => p.days)
  console.log(`${ALL.length} people, ${days.length} itineraries, ${days.reduce((n, d) => n + d.stops.length, 0)} stops, ${FINISHES.length} reviews. Nothing was sent.`)
  process.exit(0)
}

// ---------------------------------------------------------------------------
// Supabase admin (service role): creating the accounts only
// ---------------------------------------------------------------------------

/** New secret keys (sb_secret_…) go only in `apikey`; a legacy service_role JWT also goes in Authorization. */
const serviceHeaders = SERVICE.startsWith('sb_secret_') ? { apikey: SERVICE } : { apikey: SERVICE, authorization: `Bearer ${SERVICE}` }

async function admin(path, init = {}) {
  const res = await fetch(`${SUPABASE_URL}${path}`, {
    ...init,
    headers: { ...serviceHeaders, 'content-type': 'application/json', ...(init.headers ?? {}) },
  })
  const body = await res.text()
  if (!res.ok) throw new Error(`${init.method ?? 'GET'} ${path} → ${res.status} ${body.slice(0, 200)}`)
  return body ? JSON.parse(body) : null
}

const emailOf = (p) => `${p.username}@example.com`

/**
 * Fixed account ids, so a re-run finds each person by id. (Listing every user fails on
 * staging: Auth can't read the hackathon demo accounts a migration inserted by hand.)
 */
const accountId = (index) => `5eed0000-0000-4000-8000-${String(index + 1).padStart(12, '0')}`

async function ensureAccount(person, index) {
  const password = randomBytes(24).toString('base64url')
  const metadata = { display_name: person.name, avatar_url: avatar(person.key) }
  const id = accountId(index)
  const found = await admin(`/auth/v1/admin/users/${id}`).catch((e) => (/→ 404/.test(e.message) ? null : Promise.reject(e)))
  if (found) {
    await admin(`/auth/v1/admin/users/${id}`, { method: 'PUT', body: JSON.stringify({ password, user_metadata: metadata }) })
  } else {
    await admin('/auth/v1/admin/users', { method: 'POST', body: JSON.stringify({ id, email: emailOf(person), password, email_confirm: true, user_metadata: metadata }) })
  }
  // The profile row (name and avatar) comes from the signup trigger, from user_metadata.

  /** Signs in, waiting when Auth says there were too many sign-ins (it allows about 30 in 5 minutes). */
  async function signIn() {
    for (let attempt = 0; ; attempt++) {
      const res = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=password`, {
        method: 'POST',
        headers: { apikey: PUBLISHABLE, 'content-type': 'application/json' },
        body: JSON.stringify({ email: emailOf(person), password }),
      })
      const body = await res.json().catch(() => ({}))
      if (res.ok) return body.access_token
      if (res.status !== 429 || attempt >= 10) throw new Error(`sign in as ${person.username} → ${res.status} ${JSON.stringify(body).slice(0, 200)}`)
      console.log('  waiting a minute: too many sign-ins')
      await sleep(60_000)
    }
  }
  // Tokens last an hour and a full run can take longer, so sign in again before they run out.
  let token = await signIn()
  let since = Date.now()
  const getAccessToken = async () => {
    if (Date.now() - since > 45 * 60_000) {
      token = await signIn()
      since = Date.now()
    }
    return token
  }
  return { id, api: createApiClient({ baseUrl: API_URL, getAccessToken }) }
}

// ---------------------------------------------------------------------------
// Wikipedia / Wikimedia Commons: coordinates and a credited photo for each stop
// ---------------------------------------------------------------------------

async function getJson(url) {
  for (let attempt = 0; attempt < 5; attempt++) {
    const res = await fetch(url, { headers: { 'user-agent': UA, accept: 'application/json' } })
    if (res.status === 429 || res.status >= 500) {
      await sleep(2000 * (attempt + 1))
      continue
    }
    if (!res.ok) return null
    return res.json()
  }
  return null
}

const stripHtml = (s) => (s ?? '').replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim()

/** A Commons file at a sensible size with its credit, or null. */
async function commonsPhoto(file) {
  await sleep(1200)
  const info = await getJson(
    `https://commons.wikimedia.org/w/api.php?action=query&format=json&prop=imageinfo&iiprop=url|extmetadata|mime&iiurlwidth=1400&titles=${encodeURIComponent(`File:${file}`)}`,
  )
  const page = info && Object.values(info.query?.pages ?? {})[0]
  const ii = page?.imageinfo?.[0]
  if (!ii?.thumburl) return null
  const artist = stripHtml(ii.extmetadata?.Artist?.value) || 'Unknown'
  const license = stripHtml(ii.extmetadata?.LicenseShortName?.value) || 'see Wikimedia Commons'
  return { url: ii.thumburl, credit: `Photo: ${artist}, ${license}, via Wikimedia Commons`.slice(0, 300) }
}

/** { latitude, longitude, photo: { url, credit } | null } from the article, or nulls. */
async function wikiFacts(title) {
  await sleep(1200)
  const summary = await getJson(`https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title)}`)
  const latitude = summary?.coordinates?.lat ?? null
  const longitude = summary?.coordinates?.lon ?? null
  const file = summary?.originalimage?.source ? decodeURIComponent(summary.originalimage.source.split('?')[0].split('/').pop()).replace(/^\d+px-/, '') : null
  return { latitude, longitude, photo: file ? await commonsPhoto(file) : null }
}

async function download(url) {
  await sleep(800)
  const res = await fetch(url, { headers: { 'user-agent': UA } })
  if (!res.ok) return null
  const type = res.headers.get('content-type') ?? 'image/jpeg'
  if (!/^image\/(jpeg|png|webp)/.test(type)) return null
  const bytes = await res.arrayBuffer()
  return bytes.byteLength <= 5 * 1024 * 1024 ? new Blob([bytes], { type }) : null
}

// ---------------------------------------------------------------------------
// The run
// ---------------------------------------------------------------------------

console.log(`Seeding test people on staging (${STAGING_REF}) through ${API_URL}`)
const feed = await createApiClient({ baseUrl: API_URL }).getTrails()

const people = {}
for (const [index, person] of ALL.entries()) {
  const account = await ensureAccount(person, index)
  await account.api.updateMyProfile({ username: person.username, displayName: person.name, bio: person.bio }).catch((e) => console.warn(`  profile ${person.username}: ${e.message}`))
  people[person.key] = { ...person, ...account }
  console.log(`✓ @${person.username}`)
}

/** The feed says who made a trail, its title and its places: enough to tell a day that's already there. */
const isThere = (p, day) =>
  feed.find((t) => t.creator?.id === p.id && t.title === day.title && t.firstStopName === day.stops[0].name && t.lastStopName === day.stops.at(-1).name)

for (const p of Object.values(people)) {
  p.trailIds = []
  for (const day of p.days) {
    const there = isThere(p, day)
    if (there) {
      p.trailIds.push(there.id)
      console.log(`· ${p.name}: ${day.stops.map((s) => s.name).join(', ')} (already there)`)
      continue
    }
    const stops = []
    for (const s of day.stops) stops.push(s.wiki ? { ...s, ...(await wikiFacts(s.wiki)) } : { ...s, photo: s.photo ? await commonsPhoto(s.photo) : null })
    const { id } = await p.api.createTrail({
      title: day.title,
      category: day.category,
      status: 'published',
      neighborhood: day.neighborhood,
      estimated_cost: day.cost,
      estimated_duration_minutes: day.minutes,
      stops: stops.map((s, i) => ({
        place_name: s.name,
        address: s.address,
        latitude: s.latitude,
        longitude: s.longitude,
        travel_mode_to_stop: i === 0 ? null : (s.travel ?? 'walk'),
        crumb: s.note,
      })),
    })
    p.trailIds.push(id)
    const detail = await p.api.getTrail(id)
    for (const [i, s] of stops.entries()) {
      if (!s.photo) continue
      const image = await download(s.photo.url)
      if (image) await p.api.addTrailPhoto(id, image, { stopId: detail.stops[i].id, caption: s.photo.credit }).catch((e) => console.warn(`  photo ${s.name}: ${e.message}`))
      else console.warn(`  couldn't get the photo for ${s.name}`)
    }
    console.log(`✓ ${p.name}: ${day.stops.map((s) => s.name).join(', ')}`)
  }
}

for (const [key, list] of Object.entries(FOLLOWS)) {
  for (const other of list) await people[key].api.setFollowing(people[other].id, true)
}
console.log('✓ follows')

for (const f of FINISHES) {
  const who = people[f.who]
  const trailId = people[f.of].trailIds[f.day ?? 0]
  const { status } = await who.api.getMyProgress(trailId)
  if (status !== 'completed') {
    if (status !== 'in_progress') await who.api.trailAction(trailId, 'start')
    await who.api.trailAction(trailId, 'finish')
  }
  // Rates again when an earlier run left the old four scores, so reruns move to answers.
  if (!(await who.api.getMyRating(trailId))?.verdict) {
    await who.api.rateTrail(trailId, { verdict: f.verdict, review: f.review })
  }
}
console.log('✓ finishes and reviews')

if (FOLLOW_ME) {
  const found = (await people.maya.api.searchPeople(FOLLOW_ME, 20)).find((x) => x.username === FOLLOW_ME)
  if (!found) console.warn(`  no staging profile @${FOLLOW_ME}; nobody follows you yet`)
  else {
    for (const p of Object.values(people)) await p.api.setFollowing(found.id, true)
    console.log(`✓ the test people follow @${FOLLOW_ME}. Follow some back in the app to see their posts on Home.`)
  }
}
console.log('\nDone.')
