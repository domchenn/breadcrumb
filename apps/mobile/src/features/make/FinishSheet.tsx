/**
 * Make a trail's finish sheet (prototype Make board, step 2): the trail's map thumbnail,
 * its name (filled in from your stops until you type one), the summary, the category
 * (picked from your stops; Custom asks for a name), who can see it, "Add details", and
 * Save draft / Publish. Slides up over the map; tapping the dimmed map goes back to the
 * stops. Used by src/app/make.tsx, which owns the draft and saving.
 */
import { KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native'
import Animated, { Easing, FadeIn, FadeOut, SlideInDown, SlideOutDown } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { ChevronRight } from 'lucide-react-native'
import type { Category, TrailVisibility } from '@breadcrumb/contracts'
import { AppText } from '@/components/AppText'
import { PressableScale } from '@/components/PressableScale'
import { Segmented } from '@/components/Segmented'
import { TextField } from '@/components/TextField'
import { TrailThumb } from '@/components/TrailThumb'
import { CATEGORY_OPTIONS, MAX_CUSTOM_CATEGORY, type TrailDraft } from '@/features/make/draft'
import { colors, fonts, text } from '@/theme/tokens'

/** The board's three choices, as the database's visibilities (it has no "only you": that's a draft). */
export const VISIBILITY_CHOICES: { value: TrailVisibility; label: string }[] = [
  { value: 'public', label: 'Public' },
  { value: 'friends', label: 'Friends' },
  { value: 'close_friends', label: 'Close Friends' },
]

const PUBLISH_LABELS: Record<TrailVisibility, string> = {
  public: 'Publish',
  friends: 'Share with friends',
  close_friends: 'Share with Close Friends',
}

export function FinishSheet({
  draft,
  name,
  category,
  summary,
  published,
  busy,
  error,
  onName,
  onCategory,
  onCustomCategory,
  onVisibility,
  onDetails,
  onSaveDraft,
  onPublish,
  onBack,
}: {
  draft: TrailDraft
  /** The name shown: yours, or the one guessed from your stops. */
  name: string
  /** The category shown: yours, or the one guessed from your stops. */
  category: Category | null
  summary: string
  /** Editing a published trail: the button says Update and there's no Save draft. */
  published: boolean
  busy: 'draft' | 'published' | null
  error: string | null
  onName: (name: string) => void
  onCategory: (category: Category) => void
  onCustomCategory: (name: string) => void
  onVisibility: (visibility: TrailVisibility) => void
  onDetails: () => void
  onSaveDraft: () => void
  onPublish: () => void
  onBack: () => void
}) {
  const insets = useSafeAreaInsets()
  const places = draft.stops.map((s, i) => ({ latitude: s.latitude, longitude: s.longitude, travelModeToStop: i === 0 ? null : s.travelMode }))

  return (
    <View style={[StyleSheet.absoluteFill, styles.layer]}>
      <Animated.View entering={FadeIn} exiting={FadeOut} style={[StyleSheet.absoluteFill, styles.scrim]}>
        <Pressable accessibilityRole="button" accessibilityLabel="Back to stops" onPress={onBack} style={styles.fill} />
      </Animated.View>
      <KeyboardAvoidingView behavior="padding" style={styles.bottom} pointerEvents="box-none">
        <Animated.View
          entering={SlideInDown.duration(350).easing(Easing.bezier(0.2, 0.8, 0.2, 1))}
          exiting={SlideOutDown}
          accessibilityViewIsModal
          accessibilityLabel="Finish your trail"
          style={[styles.sheet, { paddingBottom: insets.bottom + 12 }]}
        >
          <View style={styles.handle} />
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content} bounces={false}>
            <View style={styles.head}>
              <TrailThumb id="make-draft" category={category} places={places} size={64} corner={14} />
              <View style={styles.headText}>
                <AppText style={styles.label}>NAME</AppText>
                <TextInput
                  value={name}
                  onChangeText={onName}
                  accessibilityLabel="Trail name"
                  maxLength={120}
                  style={styles.name}
                  selectTextOnFocus
                />
                <AppText style={styles.summary}>{summary}</AppText>
              </View>
            </View>

            <View style={styles.group}>
              <AppText style={styles.groupTitle}>
                Category <AppText style={styles.groupHint}>· picked from your stops</AppText>
              </AppText>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.pills}>
                {CATEGORY_OPTIONS.map((c) => {
                  const on = category === c.value
                  return (
                    <PressableScale
                      key={c.value}
                      accessibilityRole="button"
                      accessibilityState={{ selected: on }}
                      onPress={() => onCategory(c.value)}
                      style={[styles.pill, on && styles.pillOn]}
                    >
                      <AppText style={[styles.pillText, on && styles.pillTextOn]}>{c.label}</AppText>
                    </PressableScale>
                  )
                })}
              </ScrollView>
              {category === 'other' ? (
                <TextField
                  label="Your category"
                  value={draft.customCategory}
                  onChangeText={onCustomCategory}
                  maxLength={MAX_CUSTOM_CATEGORY}
                  placeholder="Bookshops"
                />
              ) : null}
            </View>

            <View style={styles.group}>
              <AppText style={styles.groupTitle}>Who can see it</AppText>
              <Segmented options={VISIBILITY_CHOICES} value={draft.visibility} onChange={onVisibility} />
            </View>

            <Pressable accessibilityRole="button" onPress={onDetails} style={({ pressed }) => [styles.details, pressed && styles.pressed]}>
              <View style={styles.fill}>
                <AppText style={styles.detailsTitle}>Add details</AppText>
                <AppText style={styles.summary}>Description, crumb ideas, cost · optional</AppText>
              </View>
              <ChevronRight size={18} strokeWidth={2.2} color={colors.lineStrong} />
            </Pressable>

            {error ? <AppText style={styles.error}>{error}</AppText> : null}

            <View style={styles.actions}>
              {!published ? (
                <PressableScale accessibilityRole="button" disabled={busy !== null} onPress={onSaveDraft} style={styles.draftButton}>
                  <AppText style={styles.draftText}>{busy === 'draft' ? 'Saving…' : 'Save draft'}</AppText>
                </PressableScale>
              ) : null}
              <PressableScale accessibilityRole="button" haptic disabled={busy !== null} onPress={onPublish} style={styles.publish}>
                <AppText style={styles.publishText}>
                  {busy === 'published' ? 'Saving…' : published ? 'Update trail' : PUBLISH_LABELS[draft.visibility]}
                </AppText>
              </PressableScale>
            </View>
          </ScrollView>
        </Animated.View>
      </KeyboardAvoidingView>
    </View>
  )
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  /** Above Make's stops sheet and search. */
  layer: { zIndex: 20 },
  scrim: { backgroundColor: 'rgba(27,25,22,0.32)' },
  bottom: { position: 'absolute', left: 0, right: 0, bottom: 0, top: 0, justifyContent: 'flex-end' },
  sheet: {
    maxHeight: '92%',
    backgroundColor: colors.white,
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    paddingTop: 8,
    shadowColor: colors.ink,
    shadowOpacity: 0.2,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: -10 },
  },
  handle: { alignSelf: 'center', width: 40, height: 5, borderRadius: 5, backgroundColor: colors.lineStrong, marginBottom: 18 },
  content: { paddingHorizontal: 20, gap: 18 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  headText: { flex: 1, minWidth: 0, gap: 4 },
  label: { fontFamily: fonts.bold, fontSize: text.xs, letterSpacing: 0.5, color: colors.muted },
  name: {
    paddingVertical: 2,
    fontFamily: fonts.extrabold,
    fontSize: 22,
    letterSpacing: -0.4,
    color: colors.ink,
    borderBottomWidth: 1.5,
    borderBottomColor: colors.line,
  },
  summary: { fontFamily: fonts.regular, fontSize: text.sm, color: colors.muted },
  group: { gap: 10 },
  groupTitle: { fontFamily: fonts.bold, fontSize: text.sm, color: colors.ink },
  groupHint: { fontFamily: fonts.medium, fontSize: text.sm, color: colors.muted },
  pills: { gap: 8 },
  pill: { height: 36, paddingHorizontal: 14, borderRadius: 999, backgroundColor: colors.sand, alignItems: 'center', justifyContent: 'center' },
  pillOn: { backgroundColor: colors.ink },
  pillText: { fontFamily: fonts.semibold, fontSize: 14, color: colors.ink },
  pillTextOn: { color: colors.white },
  details: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 12,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: colors.line,
  },
  pressed: { opacity: 0.6 },
  detailsTitle: { fontFamily: fonts.semibold, fontSize: text.base, color: colors.ink },
  error: { color: colors.crumbDeep, fontSize: text.sm },
  actions: { flexDirection: 'row', gap: 10 },
  draftButton: {
    height: 54,
    paddingHorizontal: 20,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.lineStrong,
    backgroundColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  draftText: { fontFamily: fonts.bold, fontSize: text.md, color: colors.ink },
  publish: { flex: 1, height: 54, borderRadius: 999, backgroundColor: colors.ink, alignItems: 'center', justifyContent: 'center' },
  publishText: { fontFamily: fonts.bold, fontSize: text.lg, color: colors.white },
})
