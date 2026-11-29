/**
 * HTTP tests for blocking with the data layer stubbed: sign-in required, uuid
 * validation, routing to the service with the verified user, the response shapes, and
 * the 422 (yourself) / 404 (unknown person) messages. What a block does is tested in
 * the database (supabase/tests/database/23_user_blocking.test.sql).
 */
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { NotFoundException, UnprocessableEntityException } from '@nestjs/common'
import type { NestFastifyApplication } from '@nestjs/platform-fastify'
import { BlocksService } from '../src/friends/blocks.service.js'
import { startFakeSupabase, USER_ID, type FakeSupabase } from './support/fake-supabase.js'
import { startTestApp } from './support/test-app.js'

const OTHER = '5eed0000-0000-4000-8000-0000000000f1'
let supabase: FakeSupabase
let app: NestFastifyApplication
let service: BlocksService
let token: string

beforeAll(async () => {
  supabase = await startFakeSupabase()
  app = await startTestApp({ SUPABASE_URL: supabase.url })
  service = app.get(BlocksService)
  token = await supabase.token()
})
afterEach(() => vi.restoreAllMocks())
afterAll(async () => {
  await app.close()
  await supabase.close()
})

type Method = 'GET' | 'PUT' | 'DELETE'
const call = (method: Method, url: string, signedIn = true) =>
  app.inject({ method, url, headers: signedIn ? { authorization: `Bearer ${token}` } : {} })
const me = expect.objectContaining({ id: USER_ID })

describe('blocks', () => {
  it.each([
    ['GET', '/v1/me/blocks'],
    ['PUT', `/v1/me/blocks/${OTHER}`],
    ['DELETE', `/v1/me/blocks/${OTHER}`],
  ] as const)('%s %s requires sign-in', async (method, url) => {
    expect((await call(method, url, false)).statusCode).toBe(401)
  })

  it('rejects an id that isn’t a uuid', async () => {
    expect((await call('PUT', '/v1/me/blocks/not-a-uuid')).statusCode).toBe(400)
  })

  it('blocks and unblocks as the signed-in user', async () => {
    const set = vi.spyOn(service, 'setBlocked').mockImplementation(async (_id, on) => on)
    const blocked = await call('PUT', `/v1/me/blocks/${OTHER}`)
    expect(blocked.statusCode).toBe(200)
    expect(blocked.json()).toEqual({ blocked: true })
    expect((await call('DELETE', `/v1/me/blocks/${OTHER}`)).json()).toEqual({ blocked: false })
    expect(set).toHaveBeenNthCalledWith(1, OTHER, true, me)
    expect(set).toHaveBeenNthCalledWith(2, OTHER, false, me)
  })

  it('lists the people you blocked', async () => {
    const person = { id: OTHER, username: 'sam', display_name: 'Sam', avatar_url: null, blockedAt: '2026-11-28T12:00:00Z' }
    const list = vi.spyOn(service, 'blockedPeople').mockResolvedValue([person])
    expect((await call('GET', '/v1/me/blocks')).json()).toEqual({ people: [person] })
    expect(list).toHaveBeenCalledWith(me)
  })

  it('explains blocking yourself (422) and an unknown person (404)', async () => {
    vi.spyOn(service, 'setBlocked').mockRejectedValueOnce(new UnprocessableEntityException('You can’t block yourself.'))
    const self = await call('PUT', `/v1/me/blocks/${OTHER}`)
    expect(self.statusCode).toBe(422)
    expect(self.json().message).toBe('You can’t block yourself.')
    vi.spyOn(service, 'setBlocked').mockRejectedValueOnce(new NotFoundException('This person isn’t on Breadcrumb anymore.'))
    expect((await call('PUT', `/v1/me/blocks/${OTHER}`)).statusCode).toBe(404)
  })

  it('refuses to block yourself before asking the database', async () => {
    await expect(service.setBlocked(USER_ID, true, { id: USER_ID } as never)).rejects.toBeInstanceOf(UnprocessableEntityException)
  })
})
