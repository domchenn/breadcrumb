/**
 * Make's place search, full height with the keyboard up: suggestions for what comes next
 * before you type (useNextPlaces), Apple's results as you type, and "Add … as your own
 * place" for somewhere Apple doesn't know. Picking one adds it and closes. Only the typed
 * text and the search area go to Apple. Used by src/app/make.tsx.
 */
import { useState } from 'react'
import { ActivityIndicator, Alert, KeyboardAvoidingView, Modal, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native'
import { Plus, Search } from 'lucide-react-native'
import { AppText } from '@/components/AppText'
import { colors, fonts } from '@/theme/tokens'
import { PlaceRow } from './PlaceRow'
import { lookUp, type NextPlace } from './useNextPlaces'
import { usePlaceSearch, type FoundPlace, type SearchRow } from './usePlaceSearch'

type Picked = FoundPlace | { name: string }

export function PlacePicker({
  open,
  title,
  next,
  near,
  onPick,
  onClose,
}: {
  open: boolean
  /** Above the suggestions, e.g. "After Public Garden". */
  title: string
  next: NextPlace[]
  /** Where to search around: your last stop, or Boston when undefined. */
  near?: { latitude: number; longitude: number }
  onPick: (place: Picked) => void
  onClose: () => void
}) {
  return (
    <Modal visible={open} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      {open ? <Picker title={title} next={next} near={near} onPick={onPick} onClose={onClose} /> : null}
    </Modal>
  )
}

function Picker({ title, next, near, onPick, onClose }: Omit<Parameters<typeof PlacePicker>[0], 'open'>) {
  const [query, setQuery] = useState('')
  const [adding, setAdding] = useState<string | null>(null)
  const search = usePlaceSearch(query, near)
  const trimmed = query.trim()
  const typed = trimmed.length >= 2

  function done(place: Picked) {
    onPick(place)
    onClose()
  }

  async function pickResult(row: SearchRow) {
    setAdding(row.key)
    const place = await search.resolve(row)
    setAdding(null)
    if (place) done(place)
    else Alert.alert('Couldn’t find that place', 'Try another result, or add it as your own place.')
  }

  async function pickNext(item: NextPlace) {
    setAdding(item.key)
    done(await lookUp(item))
  }

  return (
    <KeyboardAvoidingView behavior="padding" style={styles.flex}>
      <View style={styles.bar}>
        <View style={styles.field}>
          <Search size={18} strokeWidth={2} color={colors.ink2} />
          <TextInput
            autoFocus
            value={query}
            onChangeText={setQuery}
            placeholder="Search places"
            placeholderTextColor={colors.muted}
            accessibilityLabel="Search for a place to add"
            returnKeyType="search"
            autoCorrect={false}
            clearButtonMode="while-editing"
            style={styles.input}
          />
        </View>
        <Pressable accessibilityRole="button" onPress={onClose} hitSlop={10}>
          <AppText style={styles.cancel}>Cancel</AppText>
        </Pressable>
      </View>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.list}>
        {!typed ? (
          <>
            {next.length > 0 ? <AppText style={styles.title}>{title}</AppText> : <AppText style={styles.empty}>Type a place, café or park.</AppText>}
            {next.map((item) => (
              <PlaceRow key={item.key} name={item.place.name} line={item.why} busy={adding === item.key} disabled={adding !== null} onPress={() => void pickNext(item)} />
            ))}
          </>
        ) : (
          <>
            {(search.rows ?? []).map((row) => (
              <PlaceRow key={row.key} name={row.title} line={row.subtitle} busy={adding === row.key} disabled={adding !== null} onPress={() => void pickResult(row)} />
            ))}
            {search.searching ? <ActivityIndicator color={colors.muted} style={styles.spinner} /> : null}
            {!search.searching && (search.rows ?? []).length === 0 ? <AppText style={styles.empty}>No places match “{trimmed}”.</AppText> : null}
            <Pressable accessibilityRole="button" disabled={adding !== null} onPress={() => done({ name: trimmed })} style={({ pressed }) => [styles.own, pressed && styles.pressed]}>
              <Plus size={18} strokeWidth={2} color={colors.ink2} />
              <AppText style={styles.ownText}>Add “{trimmed}” as your own place (no map pin)</AppText>
            </Pressable>
          </>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  )
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.white },
  bar: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 20, paddingTop: 20, paddingBottom: 10 },
  field: { flex: 1, height: 48, borderRadius: 24, backgroundColor: colors.sand, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16 },
  input: { flex: 1, fontFamily: fonts.regular, fontSize: 17, color: colors.ink },
  cancel: { fontFamily: fonts.regular, fontSize: 17, color: colors.ink },
  list: { paddingHorizontal: 20, paddingBottom: 32 },
  title: { fontFamily: fonts.semibold, fontSize: 14, color: colors.ink2, paddingTop: 10, paddingBottom: 4 },
  empty: { fontFamily: fonts.regular, fontSize: 15, lineHeight: 21, color: colors.ink2, paddingVertical: 14 },
  spinner: { paddingVertical: 14 },
  own: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 14 },
  ownText: { flex: 1, fontFamily: fonts.regular, fontSize: 15, lineHeight: 20, color: colors.ink2 },
  pressed: { opacity: 0.6 },
})
