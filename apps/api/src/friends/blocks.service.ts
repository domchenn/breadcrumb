/**
 * Blocking (M21a): block or unblock someone and list the people you blocked, run as
 * the caller. The database enforces what a block does (both people hidden from each
 * other, follows removed, no following across it; migration add_user_blocking).
 * Blocking yourself is a 422; an unknown person is a 404. Repeating either is fine.
 */
import { Injectable, NotFoundException, UnprocessableEntityException } from '@nestjs/common'
import type { BlockedPeople } from '@breadcrumb/contracts'
import type { AuthUser } from '../auth/auth-user.js'
import { SupabaseClients } from '../supabase/supabase-clients.js'

type DbError = { code?: string; message?: string }
type BlockedRow = { user_id: string; username: string | null; display_name: string | null; avatar_url: string | null; blocked_at: string }

function fail(error: DbError): never {
  throw Object.assign(new Error(error.message ?? 'database error'), { code: error.code })
}

@Injectable()
export class BlocksService {
  constructor(private readonly clients: SupabaseClients) {}

  /** Block (idempotent) or unblock. */
  async setBlocked(userId: string, on: boolean, user: AuthUser): Promise<boolean> {
    if (userId === user.id) throw new UnprocessableEntityException('You can’t block yourself.')
    const db = this.clients.forUser(user)
    const { error } = on
      ? await db.from('blocks').insert({ blocker_id: user.id, blocked_id: userId })
      : await db.from('blocks').delete().eq('blocker_id', user.id).eq('blocked_id', userId)
    if (!error || error.code === '23505') return on
    if (error.code === '23503') throw new NotFoundException('This person isn’t on Breadcrumb anymore.')
    fail(error)
  }

  async blockedPeople(user: AuthUser): Promise<BlockedPeople['people']> {
    const { data, error } = await this.clients.forUser(user).rpc('my_blocked_people')
    if (error) fail(error)
    return ((data ?? []) as BlockedRow[]).map((r) => ({
      id: r.user_id,
      username: r.username,
      display_name: r.display_name,
      avatar_url: r.avatar_url,
      blockedAt: r.blocked_at,
    }))
  }
}
