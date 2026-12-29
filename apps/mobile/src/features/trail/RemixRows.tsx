/**
 * Remixing on the itinerary page: RemixRow, under someone else's stops, opens Make with
 * those stops to change and post as yours; RemixCredit, under the heading of a remix,
 * says whose it started from and opens it (the API leaves the source out when you can't
 * see the original). Used by TrailPage; whoseItinerary is also Make's "Remixing …" line.
 */
import { Pressable, StyleSheet, View } from 'react-native'
import { useRouter } from 'expo-router'
import { ChevronRight, Shuffle } from 'lucide-react-native'
import type { TrailRemixSource } from '@breadcrumb/contracts'
import { AppText } from '@/components/AppText'
import { colors, fonts } from '@/theme/tokens'
import { displayName } from './PhotoViewer'

/** "@jules’s itinerary", or "another itinerary" when its creator's account is gone. */
export const whoseItinerary = (creator: TrailRemixSource['creator']) =>
  creator ? `${creator.username ? `@${creator.username}` : displayName(creator)}’s itinerary` : 'another itinerary'

export function RemixRow({ onPress }: { onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
      <Shuffle size={20} strokeWidth={2} color={colors.ink} />
      <View style={styles.flex}>
        <AppText style={styles.title}>Remix it</AppText>
        <AppText style={styles.line}>Start with these stops and change what you want.</AppText>
      </View>
      <ChevronRight size={18} strokeWidth={2.2} color={colors.muted} />
    </Pressable>
  )
}

export function RemixCredit({ source, userId }: { source: TrailRemixSource; userId: string | null }) {
  const router = useRouter()
  const whose = source.creator !== null && source.creator.id === userId ? 'your itinerary' : whoseItinerary(source.creator)
  return (
    <Pressable accessibilityRole="link" onPress={() => router.push(`/trail/${source.id}`)} hitSlop={8} style={({ pressed }) => [styles.credit, pressed && styles.pressed]}>
      <Shuffle size={15} strokeWidth={2} color={colors.ink2} />
      <AppText style={styles.creditText} numberOfLines={1}>
        Remixed from <AppText style={styles.creditName}>{whose}</AppText>
      </AppText>
    </Pressable>
  )
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  pressed: { opacity: 0.7 },
  row: {
    marginHorizontal: 20,
    minHeight: 64,
    paddingVertical: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.lineStrong,
  },
  title: { fontFamily: fonts.semibold, fontSize: 16, lineHeight: 21, color: colors.ink },
  line: { fontFamily: fonts.regular, fontSize: 14, lineHeight: 19, color: colors.ink2 },
  credit: { flexDirection: 'row', alignItems: 'center', gap: 7, marginTop: 8 },
  creditText: { flex: 1, fontFamily: fonts.regular, fontSize: 15, lineHeight: 20, color: colors.ink2 },
  creditName: { fontFamily: fonts.semibold, fontSize: 15, lineHeight: 20, color: colors.ink },
})
