/**
 * Report a trail, review or photo (POST /v1/reports): an action sheet with the same
 * reasons as the website's ReportButton, then a thank-you or an error alert. Moderators
 * review reports on the website. One report per person per item; repeating is fine.
 * Callers send signed-out people to Log in first.
 */
import { ActionSheetIOS, Alert, Platform } from 'react-native'
import type { ReportReason, ReportTarget } from '@breadcrumb/contracts'
import { api } from '@/lib/api'

const REASONS: { value: ReportReason; label: string }[] = [
  { value: 'inappropriate', label: 'Offensive or inappropriate' },
  { value: 'unsafe', label: 'Unsafe or dangerous' },
  { value: 'wrong_info', label: 'Wrong or misleading info' },
  { value: 'spam', label: 'Spam or advertising' },
  { value: 'other', label: 'Something else' },
]

const NOUN: Record<ReportTarget, string> = { trail: 'trail', review: 'review', photo: 'photo' }

async function send(targetType: ReportTarget, targetId: string, reason: ReportReason) {
  if (!api) return
  try {
    await api.report({ targetType, targetId, reason })
    Alert.alert('Thanks for telling us', 'The team will take a look.')
  } catch {
    Alert.alert('Your report didn’t send', 'Check your connection and try again.')
  }
}

/** Asks why, then sends the report. */
export function reportContent(targetType: ReportTarget, targetId: string) {
  const title = `Report this ${NOUN[targetType]}`
  const message = 'Why are you reporting it?'
  if (Platform.OS === 'ios') {
    ActionSheetIOS.showActionSheetWithOptions(
      { title, message, options: [...REASONS.map((r) => r.label), 'Cancel'], cancelButtonIndex: REASONS.length },
      (i) => {
        const reason = REASONS[i]
        if (reason) void send(targetType, targetId, reason.value)
      },
    )
  } else {
    Alert.alert(title, message, [
      ...REASONS.map((r) => ({ text: r.label, onPress: () => void send(targetType, targetId, r.value) })),
      { text: 'Cancel', style: 'cancel' as const },
    ])
  }
}
