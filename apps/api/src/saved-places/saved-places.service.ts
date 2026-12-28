/**
 * Reads and writes the caller's saved places as the caller, so the database's rules (own
 * rows only; migration add_saved_places) apply. The unique index decides what counts as
 * the same place: on a repeat, the one already saved is returned.
 */
import { Injectable } from '@nestjs/common'
import type { SavedPlace, SavePlaceBody } from '@breadcrumb/contracts'
import type { AuthUser } from '../auth/auth-user.js'
import { SupabaseClients } from '../supabase/supabase-clients.js'

type DbError = { code?: string; message?: string }
type Row = {
  id: string
  name: string
  address: string | null
  latitude: number | null
  longitude: number | null
  neighborhood: string | null
  kind: string | null
  created_at: string
}

const COLUMNS = 'id, name, address, latitude, longitude, neighborhood, kind, created_at'
/** The most places returned, newest first. */
const MOST = 500

function fail(error: DbError): never {
  throw Object.assign(new Error(error.message ?? 'database error'), { code: error.code })
}

const toPlace = ({ created_at, ...row }: Row): SavedPlace => ({ ...row, savedAt: created_at })

@Injectable()
export class SavedPlacesService {
  constructor(private readonly clients: SupabaseClients) {}

  async list(user: AuthUser): Promise<SavedPlace[]> {
    const { data, error } = await this.clients
      .forUser(user)
      .from('saved_places')
      .select(COLUMNS)
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .limit(MOST)
    if (error) fail(error)
    return ((data ?? []) as Row[]).map(toPlace)
  }

  async save(body: SavePlaceBody, user: AuthUser): Promise<SavedPlace> {
    const db = this.clients.forUser(user)
    const { data, error } = await db
      .from('saved_places')
      .insert({
        user_id: user.id,
        name: body.name,
        address: body.address || null,
        latitude: body.latitude ?? null,
        longitude: body.longitude ?? null,
        neighborhood: body.neighborhood || null,
        kind: body.kind || null,
      })
      .select(COLUMNS)
      .single()
    if (!error) return toPlace(data as Row)
    if (error.code !== '23505') fail(error)
    return this.alreadySaved(body, user, error)
  }

  /** The saved place a repeat clashed with: same name, and the nearest pin (or none). */
  private async alreadySaved(body: SavePlaceBody, user: AuthUser, error: DbError): Promise<SavedPlace> {
    const name = body.name.trim().toLowerCase()
    const pinned = body.latitude != null && body.longitude != null
    const away = (p: SavedPlace) => (pinned ? Math.hypot(p.latitude! - body.latitude!, p.longitude! - body.longitude!) : 0)
    const same = (await this.list(user))
      .filter((p) => p.name.trim().toLowerCase() === name && (p.latitude !== null) === pinned)
      .sort((a, b) => away(a) - away(b))[0]
    return same ?? fail(error)
  }

  async remove(placeId: string, user: AuthUser): Promise<void> {
    const { error } = await this.clients.forUser(user).from('saved_places').delete().eq('id', placeId).eq('user_id', user.id)
    if (error) fail(error)
  }
}
