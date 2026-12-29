/**
 * Rate a finished trail (App board "Rate"): "How was Maya's Saturday?", then one answer,
 * "I'd do it again", "Good" or "Not for me" (owner decision 2026-12-24, replacing four
 * 1–5 scores), an optional note, and "Add to my profile". After saving, the board's
 * confirmation with the answer's crumbs, "See it on your profile" and "Back to Home". An earlier
 * rating pre-fills it and can be deleted. Opened by /trail/:id/rate.
 */
import { useEffect, useState } from 'react'
import { Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native'
import { useRouter } from 'expo-router'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { MAX_REVIEW_LENGTH, type TrailDetail, type Verdict } from '@breadcrumb/contracts'
import { AppText } from '@/components/AppText'
import { CrumbMark } from '@/components/Logo'
import { firstName } from '@/features/explore/HomePost'
import { api } from '@/lib/api'
import { tapLight, tapSuccess } from '@/lib/haptics'
import { VERDICTS, verdictOf } from '@/lib/verdict'
import { colors, display, fonts } from '@/theme/tokens'

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']

/** "How was Maya's Saturday?" (the day she posted it), or "How was it?" for Breadcrumb's own trails. */
function question(trail: TrailDetail): string {
  if (!trail.creator || trail.isCurated) return 'How was it?'
  return `How was ${firstName(trail.creator)}’s ${WEEKDAYS[new Date(trail.createdAt).getDay()]}?`
}

export function RateTrail({ trail, onCancel }: { trail: TrailDetail; onCancel: () => void }) {
  const insets = useSafeAreaInsets()
  const router = useRouter()
  const [verdict, setVerdict] = useState<Verdict | null>(null)
  const [note, setNote] = useState('')
  const [editing, setEditing] = useState(false)
  const [busy, setBusy] = useState(false)
  const [saved, setSaved] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Pre-fill an earlier answer, so this edits it. A rating from the old four scores
  // has no answer: the note carries over and you pick one.
  useEffect(() => {
    if (!api) return
    let cancelled = false
    api.getMyRating(trail.id).then(
      (rating) => {
        if (cancelled || !rating) return
        setVerdict(rating.verdict)
        setNote(rating.review ?? '')
        setEditing(true)
      },
      () => undefined,
    )
    return () => {
      cancelled = true
    }
  }, [trail.id])

  async function save() {
    if (!api || !verdict) return
    setBusy(true)
    setError(null)
    try {
      await api.rateTrail(trail.id, { verdict, review: note.trim() || null })
      tapSuccess()
      setSaved(true)
    } catch {
      setError('That didn’t save. Check your connection and try again.')
    } finally {
      setBusy(false)
    }
  }

  /** Asks first, then removes your answer and note from the trail. */
  function confirmDelete() {
    Alert.alert('Delete your rating?', 'Your answer and note are removed from this trail.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          if (!api) return
          setBusy(true)
          setError(null)
          try {
            await api.deleteMyRating(trail.id)
            onCancel()
          } catch {
            setError('Couldn’t delete it. Check your connection and try again.')
            setBusy(false)
          }
        },
      },
    ])
  }

  if (saved && verdict) {
    const creator = trail.creator && !trail.isCurated ? firstName(trail.creator) : null
    return (
      <View style={[styles.done, { paddingTop: insets.top + 14, paddingBottom: insets.bottom + 16 }]}>
        <View style={styles.doneBody}>
          <CrumbMark size={120} filled={verdictOf(verdict).crumbs} />
          <AppText style={styles.doneTitle} accessibilityRole="header">
            It’s on your profile, under Done.
          </AppText>
          {creator ? <AppText style={styles.doneText}>{creator} can see what you thought.</AppText> : null}
        </View>
        <Pressable accessibilityRole="button" style={styles.primary} onPress={() => router.navigate('/me?tab=itineraries')}>
          <AppText style={styles.primaryText}>See it on your profile</AppText>
        </Pressable>
        <Pressable accessibilityRole="button" style={styles.secondary} onPress={() => router.navigate('/')}>
          <AppText style={styles.secondaryText}>Back to Home</AppText>
        </Pressable>
      </View>
    )
  }

  return (
    <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView
        contentContainerStyle={{ paddingTop: insets.top + 10, paddingBottom: 32 }}
        keyboardShouldPersistTaps="handled"
      >
        <Pressable accessibilityRole="button" onPress={onCancel} style={styles.cancel} hitSlop={8}>
          <AppText style={styles.cancelText}>Cancel</AppText>
        </Pressable>
        <AppText style={styles.title} accessibilityRole="header">
          {question(trail)}
        </AppText>

        <View accessibilityRole="radiogroup" accessibilityLabel="Would you do it again?" style={styles.options}>
          {VERDICTS.map((v) => {
            const on = verdict === v.value
            return (
              <Pressable
                key={v.value}
                accessibilityRole="radio"
                accessibilityState={{ checked: on }}
                onPress={() => {
                  tapLight()
                  setVerdict(v.value)
                }}
                style={[styles.option, on && styles.optionOn]}
              >
                <CrumbMark size={44} filled={v.crumbs} />
                <AppText style={styles.optionLabel}>{v.label}</AppText>
                <AppText style={styles.picked}>{on ? 'Picked' : ''}</AppText>
              </Pressable>
            )
          })}
        </View>

        {verdict ? (
          <View style={styles.more}>
            <AppText style={styles.label} nativeID="note-label">
              Anything friends should know?
            </AppText>
            <TextInput
              accessibilityLabelledBy="note-label"
              value={note}
              onChangeText={setNote}
              maxLength={MAX_REVIEW_LENGTH}
              multiline
              style={styles.input}
              selectionColor={colors.crumbStrong}
            />
            {editing ? (
              <Pressable accessibilityRole="button" onPress={confirmDelete} disabled={busy} style={styles.delete} hitSlop={6}>
                <AppText style={styles.deleteText}>Delete my rating</AppText>
              </Pressable>
            ) : null}
          </View>
        ) : null}
      </ScrollView>

      <View style={[styles.bar, { paddingBottom: insets.bottom + 12 }]}>
        {error ? <AppText style={styles.error}>{error}</AppText> : null}
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ disabled: !verdict || busy, busy }}
          disabled={!verdict || busy}
          onPress={() => void save()}
          style={[styles.save, !verdict && styles.saveOff]}
        >
          <AppText style={[styles.saveText, !verdict && styles.saveTextOff]}>
            {busy ? 'Saving…' : editing ? 'Update my rating' : 'Add to my profile'}
          </AppText>
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  )
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.white },
  cancel: { height: 44, justifyContent: 'center', alignSelf: 'flex-start', paddingHorizontal: 20 },
  cancelText: { fontFamily: fonts.regular, fontSize: 17, color: colors.ink },
  title: {
    fontFamily: display.semibold,
    fontSize: 33,
    lineHeight: 37,
    letterSpacing: -0.04 * 36,
    color: colors.ink,
    marginTop: 10,
    marginHorizontal: 20,
    marginBottom: 20,
  },
  options: { borderBottomWidth: 1, borderBottomColor: colors.line },
  option: {
    height: 78,
    paddingHorizontal: 20,
    borderTopWidth: 1,
    borderTopColor: colors.line,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 18,
    backgroundColor: colors.white,
  },
  optionOn: { backgroundColor: colors.paper },
  optionLabel: { flex: 1, fontFamily: display.semibold, fontSize: 23, letterSpacing: display.tracking(23), color: colors.ink },
  picked: { fontFamily: fonts.semibold, fontSize: 15, color: colors.ink },
  more: { paddingTop: 22, paddingHorizontal: 20 },
  label: { fontFamily: fonts.semibold, fontSize: 15, color: colors.ink2 },
  input: {
    fontFamily: fonts.regular,
    fontSize: 17,
    color: colors.ink,
    minHeight: 46,
    paddingTop: 12,
    paddingBottom: 10,
    borderBottomWidth: 2,
    borderBottomColor: colors.ink,
  },
  delete: { marginTop: 24, alignSelf: 'flex-start' },
  deleteText: { fontFamily: fonts.semibold, fontSize: 15, color: colors.crumbDeep },
  bar: { paddingTop: 12, paddingHorizontal: 20, backgroundColor: colors.white, borderTopWidth: 1, borderTopColor: colors.line },
  error: { fontFamily: fonts.regular, fontSize: 14, color: colors.crumbDeep, marginBottom: 8 },
  save: { height: 52, borderRadius: 26, backgroundColor: colors.crumbStrong, alignItems: 'center', justifyContent: 'center' },
  saveOff: { backgroundColor: colors.line },
  saveText: { fontFamily: fonts.semibold, fontSize: 17, color: colors.white },
  saveTextOff: { color: colors.ink2 },
  done: { flex: 1, backgroundColor: colors.white, paddingHorizontal: 20 },
  doneBody: { flex: 1, justifyContent: 'center' },
  doneTitle: {
    fontFamily: display.semibold,
    fontSize: 35,
    lineHeight: 40,
    letterSpacing: -0.04 * 38,
    color: colors.ink,
    marginTop: 24,
  },
  doneText: { fontFamily: fonts.regular, fontSize: 17, color: colors.ink2, marginTop: 12 },
  primary: { height: 54, borderRadius: 27, backgroundColor: colors.crumbStrong, alignItems: 'center', justifyContent: 'center' },
  primaryText: { fontFamily: fonts.semibold, fontSize: 17, color: colors.white },
  secondary: { height: 48, marginTop: 6, alignItems: 'center', justifyContent: 'center' },
  secondaryText: { fontFamily: fonts.semibold, fontSize: 16, color: colors.ink },
})
