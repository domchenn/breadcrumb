#!/usr/bin/env node
/**
 * Test people for STAGING only, so Home and trail pages look lived-in while we build:
 * seven made-up accounts with cartoon avatars (DiceBear "notionists", CC0), each posting
 * one day out at real Boston places, with each stop's lead photo and coordinates from its
 * Wikipedia article (photos credited in their caption). They follow, finish and review each
 * other's days. Everything goes through the staging API as each test person, so the
 * usual rules (RLS, save_trail, photo cleaning) apply; the service role is used only to
 * create the accounts, add stop notes (the API has no field for them) and, with
 * SEED_FOLLOW_ME, make your account follow five of them.
 *
 * Refuses anything but the staging project (ref amedzumavcsjcaueldzs). Safe to re-run:
 * people, trails, photos, follows and reviews that exist are left alone.
 *
 *   npm run build -w @breadcrumb/contracts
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

const env = Object.fromEntries(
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
if (SUPABASE_URL !== `https://${STAGING_REF}.supabase.co`) fail(`apps/mobile/.env must point at staging (${STAGING_REF}); it points at ${SUPABASE_URL || 'nothing'}.`)
if (!API_URL || !PUBLISHABLE) fail('apps/mobile/.env needs EXPO_PUBLIC_API_URL and EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY.')
if (!SERVICE) fail('Set SEED_SERVICE_ROLE_KEY to the staging secret key (Supabase dashboard → breadcrumb-staging → Project Settings → API Keys → Secret keys).')
if (SERVICE.includes('xxxx')) fail('SEED_SERVICE_ROLE_KEY is the example value; paste the real staging secret key.')
// The staging API must also talk to staging, not production.
const meta = await fetch(`${API_URL}/v1/meta`).then((r) => r.json()).catch(() => null)
if (meta && JSON.stringify(meta).includes('gekcvmzpahocsxnvsdyy')) fail('That API talks to production. Stopping.')

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

// ---------------------------------------------------------------------------
// The test people and their days (real places; notes are the test person's own words)
// ---------------------------------------------------------------------------

const avatar = (seed) => `https://api.dicebear.com/9.x/notionists/png?seed=${encodeURIComponent(seed)}&size=256&backgroundColor=e7e4dd`

/** wiki = the English Wikipedia article, for the stop's coordinates and lead photo. */
/** daysAgo spreads the posts over two weeks, so Home's day lines read "Saturday", "Last Sunday"… */
const PEOPLE = [
  {
    key: 'maya', daysAgo: 1, name: 'Maya', username: 'maya_test', bio: 'Test account. Back Bay weekends.',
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
    key: 'gio', daysAgo: 4, name: 'Gio', username: 'gio_test', bio: 'Test account. Usually outside.',
    trail: {
      title: 'Trees, then the pond', category: 'outdoors', neighborhood: 'Jamaica Plain', minutes: 180, cost: 0,
      stops: [
        { name: 'Arnold Arboretum', wiki: 'Arnold_Arboretum', address: '125 Arborway, Boston, MA', note: 'Walk up Peters Hill for the view.' },
        { name: 'Jamaica Pond', wiki: 'Jamaica_Pond', address: 'Jamaicaway, Boston, MA', note: 'The loop is about an hour at an easy pace.' },
      ],
    },
  },
  {
    key: 'sam', daysAgo: 6, name: 'Sam', username: 'sam_test', bio: 'Test account. Downtown on Fridays.',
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
    key: 'jules', daysAgo: 9, name: 'Jules', username: 'jules_test', bio: 'Test account. Anything by the water.',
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
    key: 'leo', daysAgo: 12, name: 'Leo', username: 'leo_test', bio: 'Test account. Museums when it rains.',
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
    key: 'priya', daysAgo: 3, name: 'Priya', username: 'priya_test', bio: 'Test account. Mostly the North End.',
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
    key: 'theo', daysAgo: 5, name: 'Theo', username: 'theo_test', bio: 'Test account. Bookshops and shows in Cambridge.',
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

/** Who finished whose day, with their scores (price, time, enjoyment, memorability) and review. */
const FINISHES = [
  { who: 'sam', of: 'maya', scores: [5, 5, 5, 5], review: 'Took my parents. They still bring up the library.' },
  { who: 'gio', of: 'maya', scores: [5, 4, 5, 4], review: 'We skipped the church and got to the library earlier. Worked great.' },
  { who: 'leo', of: 'maya', scores: [4, 4, 4, 3], review: 'Lovely, but the Garden is cold in December.' },
  { who: 'maya', of: 'gio', scores: [5, 4, 4, 4], review: 'So pretty. Wear real shoes.' },
  { who: 'maya', of: 'jules', scores: [4, 5, 5, 5], review: 'Best date I’ve planned without planning.' },
  { who: 'leo', of: 'jules', scores: [4, 4, 5, 5], review: 'Go right before sunset.' },
  { who: 'jules', of: 'leo', scores: [3, 3, 5, 4], review: 'Loved both, but two museums is a lot for one day.' },
  { who: 'theo', of: 'leo', scores: [3, 4, 5, 5], review: 'The courtyard alone is worth it.' },
  { who: 'maya', of: 'priya', scores: [5, 5, 4, 4], review: 'Short and sweet. The cannoli line moves fast.' },
  { who: 'leo', of: 'theo', scores: [4, 4, 5, 5], review: 'Art, books, then music. All inside, perfect for a rainy day.' },
]

// ---------------------------------------------------------------------------
// Supabase admin (service role): accounts, stop notes, your follows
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
  // The profile row comes from the signup trigger; keep its name and avatar in step on re-runs.
  await admin(`/rest/v1/profiles?id=eq.${id}`, { method: 'PATCH', body: JSON.stringify({ display_name: person.name, avatar_url: metadata.avatar_url }) })

  const token = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=password`, {
    method: 'POST',
    headers: { apikey: PUBLISHABLE, 'content-type': 'application/json' },
    body: JSON.stringify({ email: emailOf(person), password }),
  }).then(async (r) => {
    const body = await r.json()
    if (!r.ok) throw new Error(`sign in as ${person.username} → ${r.status} ${JSON.stringify(body).slice(0, 200)}`)
    return body.access_token
  })
  return { id, api: createApiClient({ baseUrl: API_URL, getAccessToken: () => token }) }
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

/** { latitude, longitude, photo: { url, credit } | null } from the article, or nulls. */
async function wikiFacts(title) {
  await sleep(1200)
  const summary = await getJson(`https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title)}`)
  const latitude = summary?.coordinates?.lat ?? null
  const longitude = summary?.coordinates?.lon ?? null
  const file = summary?.originalimage?.source ? decodeURIComponent(summary.originalimage.source.split('?')[0].split('/').pop()).replace(/^\d+px-/, '') : null
  if (!file) return { latitude, longitude, photo: null }
  await sleep(1200)
  const info = await getJson(
    `https://commons.wikimedia.org/w/api.php?action=query&format=json&prop=imageinfo&iiprop=url|extmetadata|mime&iiurlwidth=1400&titles=${encodeURIComponent(`File:${file}`)}`,
  )
  const page = info && Object.values(info.query?.pages ?? {})[0]
  const ii = page?.imageinfo?.[0]
  if (!ii?.thumburl) return { latitude, longitude, photo: null }
  const artist = stripHtml(ii.extmetadata?.Artist?.value) || 'Unknown'
  const license = stripHtml(ii.extmetadata?.LicenseShortName?.value) || 'see Wikimedia Commons'
  const credit = `Photo: ${artist}, ${license}, via Wikimedia Commons`.slice(0, 300)
  return { latitude, longitude, photo: { url: ii.thumburl, credit } }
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
for (const [index, person] of PEOPLE.entries()) {
  const account = await ensureAccount(person, index)
  await account.api.updateMyProfile({ username: person.username, displayName: person.name, bio: person.bio }).catch((e) => console.warn(`  profile ${person.username}: ${e.message}`))
  people[person.key] = { ...person, ...account }
  console.log(`✓ @${person.username}`)
}

for (const p of Object.values(people)) {
  let trail = feed.find((t) => t.creator?.id === p.id && t.title === p.trail.title)
  if (!trail) {
    const stops = []
    for (const s of p.trail.stops) {
      const facts = await wikiFacts(s.wiki)
      stops.push({ ...s, ...facts })
    }
    const { id } = await p.api.createTrail({
      title: p.trail.title,
      category: p.trail.category,
      status: 'published',
      neighborhood: p.trail.neighborhood,
      estimated_cost: p.trail.cost,
      estimated_duration_minutes: p.trail.minutes,
      stops: stops.map((s, i) => ({
        place_name: s.name,
        address: s.address,
        latitude: s.latitude,
        longitude: s.longitude,
        travel_mode_to_stop: i === 0 ? null : 'walk',
      })),
    })
    const postedAt = new Date(Date.now() - p.daysAgo * 86_400_000).toISOString()
    await admin(`/rest/v1/sidequests?id=eq.${id}`, { method: 'PATCH', body: JSON.stringify({ created_at: postedAt }) })
    const detail = await p.api.getTrail(id)
    for (const [i, s] of stops.entries()) {
      const stop = detail.stops[i]
      await admin(`/rest/v1/sidequest_stops?id=eq.${stop.id}`, { method: 'PATCH', body: JSON.stringify({ notes: s.note }) })
      const image = s.photo ? await download(s.photo.url) : null
      if (image) await p.api.addTrailPhoto(id, image, { stopId: stop.id, caption: s.photo.credit }).catch((e) => console.warn(`  photo ${s.name}: ${e.message}`))
      else console.warn(`  no photo for ${s.name}`)
    }
    trail = { id }
    console.log(`✓ ${p.name}: ${p.trail.title}`)
  } else {
    console.log(`· ${p.name}: ${p.trail.title} (already there)`)
  }
  p.trailId = trail.id
}

for (const [key, list] of Object.entries(FOLLOWS)) {
  for (const other of list) await people[key].api.setFollowing(people[other].id, true)
}
console.log('✓ follows')

for (const f of FINISHES) {
  const who = people[f.who]
  const trailId = people[f.of].trailId
  const { status } = await who.api.getMyProgress(trailId)
  if (status !== 'completed') {
    if (status !== 'in_progress') await who.api.trailAction(trailId, 'start')
    await who.api.trailAction(trailId, 'finish')
  }
  if (!(await who.api.getMyRating(trailId))) {
    const [price, time, enjoyment, memorability] = f.scores
    await who.api.rateTrail(trailId, { price, time, enjoyment, memorability, review: f.review })
  }
}
console.log('✓ finishes and reviews')

if (FOLLOW_ME) {
  const [me] = await admin(`/rest/v1/profiles?username=eq.${encodeURIComponent(FOLLOW_ME)}&select=id`)
  if (!me) console.warn(`  no staging profile @${FOLLOW_ME}; skipped your follows`)
  else {
    const rows = ['maya', 'gio', 'sam', 'jules', 'leo'].map((k) => ({ follower_id: me.id, following_id: people[k].id }))
    await admin('/rest/v1/follows?on_conflict=follower_id,following_id', {
      method: 'POST',
      headers: { prefer: 'resolution=ignore-duplicates' },
      body: JSON.stringify(rows),
    })
    console.log(`✓ @${FOLLOW_ME} follows Maya, Gio, Sam, Jules and Leo (Priya and Theo show as locals)`)
  }
}
console.log('\nDone.')
