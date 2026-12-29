/**
 * The row, bookmark and empty message both Saved tabs share, so itineraries and places
 * look alike (canvas board "Saved"). Used by ItinerariesTab and PlacesTab.
 */
import { StyleSheet } from 'react-native'
import { colors, display, fonts } from '@/theme/tokens'

export const savedStyles = StyleSheet.create({
  /** Clears the floating tab bar. */
  list: { paddingBottom: 140 },
  row: { flexDirection: 'row', gap: 12, paddingHorizontal: 20, paddingVertical: 16, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.lineStrong },
  body: { flex: 1, minWidth: 0, gap: 4 },
  name: { fontFamily: display.semibold, fontSize: 18, lineHeight: 25, letterSpacing: display.tracking(18), color: colors.ink },
  line: { fontFamily: fonts.regular, fontSize: 14, lineHeight: 19, color: colors.muted },
  bookmark: { width: 36, height: 32, marginRight: -8, alignItems: 'center', justifyContent: 'flex-start', paddingTop: 2 },
  pressed: { opacity: 0.6 },
  empty: { paddingVertical: 56, paddingHorizontal: 40, alignItems: 'center', gap: 8 },
  emptyTitle: { fontFamily: display.semibold, fontSize: 18, lineHeight: 25, letterSpacing: display.tracking(18), color: colors.ink, textAlign: 'center' },
  emptyBody: { fontFamily: fonts.regular, fontSize: 15, lineHeight: 21, color: colors.ink2, textAlign: 'center' },
})
