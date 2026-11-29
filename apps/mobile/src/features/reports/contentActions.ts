/**
 * The menu for someone else's trail, review or photo: Report it (reportContent) or
 * Block the person behind it. Blocking asks first (PUT /v1/me/blocks/:userId): it
 * hides each of you from the other everywhere and removes follows; they aren't told.
 * `onBlocked` lets the screen refresh or leave, since their content disappears.
 */
import { ActionSheetIOS, Alert, Platform } from 'react-native'
import type { ReportTarget, TrailCreator } from '@breadcrumb/contracts'
import { api } from '@/lib/api'
import { reportContent } from './reportContent'

const NOUN: Record<ReportTarget, string> = { trail: 'trail', review: 'review', photo: 'photo' }

/** "@sam", or their name, or "this person". */
export function personName(person: Pick<TrailCreator, 'username' | 'display_name'> | null): string {
  return person?.username ? `@${person.username}` : person?.display_name || 'this person'
}

/** Asks first, then blocks. */
export function confirmBlock(person: Pick<TrailCreator, 'id' | 'username' | 'display_name'>, onBlocked?: () => void) {
  const name = personName(person)
  Alert.alert(
    `Block ${name}?`,
    'You won’t see each other’s profiles, trails, reviews or photos, and you’ll stop following each other. They won’t be told. You can unblock them in Settings.',
    [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Block',
        style: 'destructive',
        onPress: async () => {
          if (!api) return
          try {
            await api.setBlocked(person.id, true)
            Alert.alert(`${name} is blocked`, undefined, [{ text: 'OK', onPress: onBlocked }])
          } catch {
            Alert.alert('Couldn’t block them', 'Check your connection and try again.')
          }
        },
      },
    ],
  )
}

/** Report this item, or block the person who posted it. */
export function showContentActions({
  target,
  id,
  person,
  onBlocked,
}: {
  target: ReportTarget
  id: string
  /** Who posted it; no Block option without one (e.g. curated trails). */
  person: Pick<TrailCreator, 'id' | 'username' | 'display_name'> | null
  onBlocked?: () => void
}) {
  const options = [`Report ${NOUN[target]}`, ...(person ? [`Block ${personName(person)}`] : []), 'Cancel']
  const pick = (i: number) => {
    if (i === 0) reportContent(target, id)
    else if (i === 1 && person) confirmBlock(person, onBlocked)
  }
  if (Platform.OS === 'ios') {
    ActionSheetIOS.showActionSheetWithOptions(
      { options, cancelButtonIndex: options.length - 1, destructiveButtonIndex: person ? 1 : undefined },
      pick,
    )
  } else {
    Alert.alert('', undefined, [
      ...options.slice(0, -1).map((text, i) => ({ text, onPress: () => pick(i) })),
      { text: 'Cancel', style: 'cancel' as const },
    ])
  }
}
