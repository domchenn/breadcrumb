/**
 * A place you can add while making an itinerary: its name, why it's there or its address,
 * and a + (a spinner while it's being looked up). Used by Make's suggestions and
 * PlacePicker.
 */
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native'
import { Plus } from 'lucide-react-native'
import { AppText } from '@/components/AppText'
import { colors, fonts } from '@/theme/tokens'

export function PlaceRow({ name, line, busy, disabled, onPress }: { name: string; line: string; busy: boolean; disabled: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Add ${name}. ${line}`}
      accessibilityState={{ busy, disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
    >
      <View style={styles.text}>
        <AppText style={styles.name} numberOfLines={1}>
          {name}
        </AppText>
        {line ? (
          <AppText style={styles.line} numberOfLines={1}>
            {line}
          </AppText>
        ) : null}
      </View>
      {busy ? <ActivityIndicator color={colors.muted} /> : <Plus size={21} strokeWidth={1.9} color={colors.ink} />}
    </Pressable>
  )
}

const styles = StyleSheet.create({
  row: { minHeight: 50, paddingVertical: 6, flexDirection: 'row', alignItems: 'center', gap: 12 },
  text: { flex: 1, minWidth: 0 },
  name: { fontFamily: fonts.semibold, fontSize: 17, lineHeight: 22, color: colors.ink },
  line: { fontFamily: fonts.regular, fontSize: 14, lineHeight: 18, color: colors.muted },
  pressed: { opacity: 0.6 },
})
