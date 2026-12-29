/**
 * Saved (canvas board "Saved", owner 2026-12-28): the title, then Itineraries · Places
 * tabs you can also swipe between, each with its own list. Itineraries are written like
 * Home's days ("Jules went to Rowes Wharf, the Harborwalk, then the ICA", with places you
 * saved in orange) and the day you saved them (features/saved/ItinerariesTab). Places are
 * single places, as a list or a map (features/saved/PlacesTab); while the map shows, you
 * can't swipe between tabs, so dragging moves the map. What you did and made is on You.
 */
import { useRef, useState, type ComponentRef } from 'react'
import { Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native'
import { useRouter } from 'expo-router'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { AppText } from '@/components/AppText'
import { StateView } from '@/components/StateView'
import { ItinerariesTab } from '@/features/saved/ItinerariesTab'
import { PlacesTab } from '@/features/saved/PlacesTab'
import { useSavedPlaces } from '@/features/saved/useSavedPlaces'
import { tapLight } from '@/lib/haptics'
import { useSession } from '@/lib/session'
import { colors, display, fonts } from '@/theme/tokens'

const TABS = ['Itineraries', 'Places'] as const

export default function SavedScreen() {
  const router = useRouter()
  const { session, loading } = useSession()
  if (loading) return <StateView kind="loading" />
  if (!session) {
    return (
      <StateView
        kind="message"
        title="Saved"
        body="Log in to keep the itineraries and places you save."
        action={{ label: 'Log in', onPress: () => router.push('/sign-in') }}
      />
    )
  }
  // Keyed by account, so nothing from a previous account shows.
  return <SavedView key={session.user.id} />
}

function SavedView() {
  const insets = useSafeAreaInsets()
  const { width } = useWindowDimensions()
  const places = useSavedPlaces()
  const [page, setPage] = useState(0)
  const [mapped, setMapped] = useState(false)
  const pager = useRef<ComponentRef<typeof ScrollView>>(null)

  const goTo = (next: number) => {
    if (next !== page) tapLight()
    pager.current?.scrollTo({ x: next * width, animated: true })
    setPage(next)
  }

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      <AppText style={styles.title} accessibilityRole="header">
        Saved
      </AppText>
      <View style={styles.tabs} accessibilityRole="tablist">
        {TABS.map((label, i) => (
          <Pressable
            key={label}
            accessibilityRole="tab"
            accessibilityState={{ selected: page === i }}
            onPress={() => goTo(i)}
            hitSlop={{ left: 10, right: 10 }}
            style={[styles.tab, page === i && styles.tabOn]}
          >
            <AppText style={[styles.tabText, page === i && styles.tabTextOn]}>{label}</AppText>
          </Pressable>
        ))}
      </View>
      <ScrollView
        ref={pager}
        horizontal
        pagingEnabled
        scrollEnabled={!(page === 1 && mapped && places.places?.length)}
        showsHorizontalScrollIndicator={false}
        onMomentumScrollEnd={(e) => setPage(Math.round(e.nativeEvent.contentOffset.x / width))}
        style={styles.flex}
      >
        <View style={{ width }}>
          <ItinerariesTab isSavedPlace={(place) => places.find(place) !== null} />
        </View>
        <View style={{ width }}>
          <PlacesTab saved={places} mapped={mapped} onMapped={setMapped} />
        </View>
      </ScrollView>
    </View>
  )
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  screen: { flex: 1, backgroundColor: colors.white },
  title: { paddingHorizontal: 20, paddingTop: 8, fontFamily: display.semibold, fontSize: 29, lineHeight: 38, letterSpacing: display.tracking(29), color: colors.ink },
  tabs: { flexDirection: 'row', gap: 22, paddingHorizontal: 20, paddingTop: 8, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.lineStrong },
  tab: { height: 44, justifyContent: 'center', borderBottomWidth: 2, borderBottomColor: 'transparent' },
  tabOn: { borderBottomColor: colors.ink },
  tabText: { fontFamily: fonts.medium, fontSize: 16, color: colors.muted },
  tabTextOn: { color: colors.ink },
})
