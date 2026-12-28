/**
 * A trail's page, full screen above the tabs: loads the trail and shows TrailPage (route
 * map, numbered stops, ratings, Open in Maps), or a loading or error state with a back
 * button. Home and Search pass `hit` and `list` when one of the stops is also on a trail
 * you saved, so the page can say so. Reloads when shown again, so a review you
 * just posted shows up.
 */
import { useCallback, useState, type ReactNode } from 'react'
import { StyleSheet, View } from 'react-native'
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { ChevronLeft } from 'lucide-react-native'
import type { TrailDetail } from '@breadcrumb/contracts'
import { IconButton } from '@/components/IconButton'
import { StateView } from '@/components/StateView'
import { TrailPage } from '@/features/trail/TrailPage'
import { api } from '@/lib/api'
import { colors } from '@/theme/tokens'

type State =
  | { status: 'loading' }
  | { status: 'ready'; trail: TrailDetail }
  | { status: 'missing' }
  | { status: 'error' }

async function fetchTrail(id: string): Promise<State> {
  if (!api) return { status: 'error' }
  try {
    const trail = await api.getTrail(id)
    return trail ? { status: 'ready', trail } : { status: 'missing' }
  } catch {
    return { status: 'error' }
  }
}

export default function TrailScreen() {
  const { id, hit, list } = useLocalSearchParams<{ id: string; hit?: string; list?: string }>()
  const [state, setState] = useState<{ id: string; value: State } | null>(null)

  useFocusEffect(
    useCallback(() => {
      let cancelled = false
      fetchTrail(id).then((value) => {
        if (cancelled) return
        // A failed refresh keeps the trail already on screen.
        setState((prev) => (prev?.id === id && prev.value.status === 'ready' && value.status === 'error' ? prev : { id, value }))
      })
      return () => {
        cancelled = true
      }
    }, [id]),
  )

  /** Loads the trail again now (after blocking someone, their review goes). */
  const reload = () => void fetchTrail(id).then((value) => setState({ id, value }))

  const current = state?.id === id ? state.value : { status: 'loading' as const }
  if (current.status === 'ready') {
    return <TrailPage trail={current.trail} hit={hit && list ? { stop: hit, list } : null} onChanged={reload} />
  }
  return (
    <Plain>
      {current.status === 'loading' ? (
        <StateView kind="loading" />
      ) : current.status === 'missing' ? (
        <StateView kind="message" title="Itinerary not found" body="It may have been removed, or it isn’t shared with you." />
      ) : (
        <StateView kind="message" title="Couldn’t load this itinerary" body="Check your connection and try again." action={{ label: 'Try again', onPress: reload }} />
      )}
    </Plain>
  )
}

/** Loading and error states, with a round back button. */
function Plain({ children }: { children: ReactNode }) {
  const insets = useSafeAreaInsets()
  const router = useRouter()
  return (
    <View style={styles.screen}>
      {children}
      <View style={[styles.topRow, { top: insets.top + 6 }]}>
        <IconButton icon={ChevronLeft} label="Back" onPress={() => router.back()} />
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.white },
  topRow: { position: 'absolute', left: 16, right: 16, flexDirection: 'row' },
})
