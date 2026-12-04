/**
 * Find friends from your contacts (DECISIONS 2026-12-03): asks for contacts access,
 * reads only the email addresses, hashes each one on the phone (SHA-256 of the trimmed,
 * lower-case address, the same as the database's match_contacts) and sends only those
 * hashes to the API, which returns members who match and allow it. Names, numbers and
 * the addresses themselves never leave the phone, and nothing is stored. Used by
 * src/app/find-friends.tsx.
 */
import * as Contacts from 'expo-contacts'
import * as Crypto from 'expo-crypto'
import type { TrailCreator } from '@breadcrumb/contracts'
import { api } from '@/lib/api'

/** The API takes up to this many hashes per call. */
const BATCH = 1000

export type ContactMatches = { status: 'ok'; people: TrailCreator[] } | { status: 'denied' } | { status: 'error' }

/** Whether contacts access is already allowed (no prompt). */
export async function contactsAllowed(): Promise<boolean> {
  const { status } = await Contacts.getPermissionsAsync()
  return status === 'granted'
}

export async function findContactsOnBreadcrumb(): Promise<ContactMatches> {
  if (!api) return { status: 'error' }
  const { status } = await Contacts.requestPermissionsAsync()
  if (status !== 'granted') return { status: 'denied' }
  try {
    const { data } = await Contacts.getContactsAsync({ fields: [Contacts.Fields.Emails] })
    const emails = new Set<string>()
    for (const contact of data) for (const e of contact.emails ?? []) if (e.email?.includes('@')) emails.add(e.email.trim().toLowerCase())
    const hashes = await Promise.all([...emails].map((email) => Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, email)))
    const found = new Map<string, TrailCreator>()
    for (let i = 0; i < hashes.length; i += BATCH) {
      for (const person of await api.matchContacts(hashes.slice(i, i + BATCH))) found.set(person.id, person)
    }
    return { status: 'ok', people: [...found.values()] }
  } catch {
    return { status: 'error' }
  }
}
