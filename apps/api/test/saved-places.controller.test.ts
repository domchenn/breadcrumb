/**
 * HTTP tests for saved places with the data layer stubbed: sign-in required, body and id
 * validation, and the verified user reaching the service; plus the service returning the
 * place already saved when the database says it's a repeat. Who can see what is tested in
 * the database (supabase/tests/database/30_saved_places.test.sql).
 */
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import type { NestFastifyApplication } from '@nestjs/platform-fastify'
import type { AuthUser } from '../src/auth/auth-user.js'
import { SavedPlacesService } from '../src/saved-places/saved-places.service.js'
import type { SupabaseClients } from '../src/supabase/supabase-clients.js'
import { startFakeSupabase, USER_ID, type FakeSupabase } from './support/fake-supabase.js'
import { startTestApp } from './support/test-app.js'

const PLACE_ID = '5eed0000-0000-4000-8000-0000000000a1'
const place = {
  id: PLACE_ID,
  name: 'Tatte',
  address: '70 Charles St, Boston',
  latitude: 42.3586,
  longitude: -71.0707,
  neighborhood: 'Beacon Hill',
  kind: 'Cafe',
  savedAt: '2026-12-28T12:00:00+00:00',
}
let supabase: FakeSupabase
let app: NestFastifyApplication
let service: SavedPlacesService
let token: string

beforeAll(async () => {
  supabase = await startFakeSupabase()
  app = await startTestApp({ SUPABASE_URL: supabase.url })
  service = app.get(SavedPlacesService)
  token = await supabase.token()
})
afterEach(() => vi.restoreAllMocks())
afterAll(async () => {
  await app.close()
  await supabase.close()
})

const call = (method: 'GET' | 'POST' | 'DELETE', url: string, payload?: object, signedIn = true) =>
  app.inject({ method, url, payload, headers: signedIn ? { authorization: `Bearer ${token}` } : {} })
const me = expect.objectContaining({ id: USER_ID })

describe('saved places', () => {
  it.each([
    ['GET', '/v1/me/saved-places', undefined],
    ['POST', '/v1/me/saved-places', { name: 'Tatte' }],
    ['DELETE', `/v1/me/saved-places/${PLACE_ID}`, undefined],
  ] as const)('%s %s requires sign-in', async (method, url, body) => {
    expect((await call(method, url, body, false)).statusCode).toBe(401)
  })

  it('lists, saves and removes as the signed-in user', async () => {
    const list = vi.spyOn(service, 'list').mockResolvedValue([place])
    const save = vi.spyOn(service, 'save').mockResolvedValue(place)
    const remove = vi.spyOn(service, 'remove').mockResolvedValue()
    expect((await call('GET', '/v1/me/saved-places')).json()).toEqual({ places: [place] })
    expect(list).toHaveBeenCalledWith(me)
    const saved = await call('POST', '/v1/me/saved-places', { name: ' Tatte ', latitude: 42.3586, longitude: -71.0707 })
    expect(saved.statusCode).toBe(200)
    expect(saved.json()).toEqual(place)
    expect(save).toHaveBeenCalledWith({ name: 'Tatte', latitude: 42.3586, longitude: -71.0707 }, me)
    expect((await call('DELETE', `/v1/me/saved-places/${PLACE_ID}`)).json()).toEqual({ removed: true })
    expect(remove).toHaveBeenCalledWith(PLACE_ID, me)
  })

  it.each([
    ['no name', { name: '  ' }],
    ['half a pin', { name: 'Tatte', latitude: 42.3586 }],
    ['a pin off the map', { name: 'Tatte', latitude: 142, longitude: -71 }],
    ['someone else’s id', { name: 'Tatte', user_id: PLACE_ID }],
  ])('rejects %s', async (_, body) => {
    const save = vi.spyOn(service, 'save')
    expect((await call('POST', '/v1/me/saved-places', body)).statusCode).toBe(400)
    expect(save).not.toHaveBeenCalled()
  })

  it('rejects an id that isn’t a uuid', async () => {
    expect((await call('DELETE', '/v1/me/saved-places/nope')).statusCode).toBe(400)
  })
})

describe('saving a place twice', () => {
  const user = { id: USER_ID } as AuthUser
  const { savedAt, ...rest } = place
  const row = { ...rest, created_at: savedAt }

  /** A database whose insert fails with `code` and whose list is `rows`. */
  function withDb(code: string, rows: object[]) {
    const query = { select: () => query, eq: () => query, order: () => query, limit: async () => ({ data: rows, error: null }) }
    const insert = () => ({ select: () => ({ single: async () => ({ data: null, error: { code, message: 'no' } }) }) })
    return new SavedPlacesService({ forUser: () => ({ from: () => ({ ...query, insert }) }) } as unknown as SupabaseClients)
  }

  it('returns the one already saved, not another branch', async () => {
    const other = { ...row, id: '5eed0000-0000-4000-8000-0000000000a2', latitude: 42.35, longitude: -71.08 }
    const found = await withDb('23505', [other, row]).save({ name: 'tatte', latitude: 42.35861, longitude: -71.07071 }, user)
    expect(found).toEqual(place)
  })

  it('passes other database errors on', async () => {
    await expect(withDb('42501', [row]).save({ name: 'Tatte' }, user)).rejects.toMatchObject({ code: '42501' })
  })
})
