/**
 * The landing page's email form: POST /api/waitlist { email }. Saves the address with
 * join_waitlist() (migration add_app_waitlist), which nobody can read back through the
 * API. Answers 200 for new and already-listed addresses alike, 400 for a bad address,
 * and 503 when it couldn't be saved, so the page never claims a sign-up that didn't
 * happen. "website" is a hidden field only bots fill in: they get a 200 and aren't saved.
 *
 * Runs as a Vercel Edge Function. Env: VITE_SUPABASE_URL, VITE_SUPABASE_PUBLISHABLE_KEY
 * (already set in Vercel for the app). Never log the address.
 */
/// <reference types="node" />

export const config = { runtime: 'edge' }

const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s.]+$/

const answer = (status: number, body: object) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } })

export default async function handler(request: Request): Promise<Response> {
  if (request.method !== 'POST') return answer(405, { error: 'POST only' })
  // Only our own page may post here; browsers always send Origin with a POST.
  const origin = request.headers.get('origin')
  if (origin && origin !== new URL(request.url).origin) return answer(403, { error: 'wrong origin' })

  const body = (await request.json().catch(() => null)) as { email?: unknown; website?: unknown } | null
  if (body?.website) return answer(200, { ok: true })
  const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : ''
  if (email.length > 254 || !EMAIL.test(email)) return answer(400, { error: 'email' })

  const base = process.env.VITE_SUPABASE_URL
  const key = process.env.VITE_SUPABASE_PUBLISHABLE_KEY
  if (!base || !key) return answer(503, { error: 'unavailable' })
  const saved = await fetch(`${base}/rest/v1/rpc/join_waitlist`, {
    method: 'POST',
    headers: { apikey: key, Authorization: `Bearer ${key}`, 'content-type': 'application/json' },
    body: JSON.stringify({ p_email: email }),
  }).catch(() => null)
  return saved?.ok ? answer(200, { ok: true }) : answer(503, { error: 'unavailable' })
}
