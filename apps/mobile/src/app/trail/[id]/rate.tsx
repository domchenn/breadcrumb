/**
 * Rate (or re-rate) a trail you finished, opened by "I did this" / "Rate it" on its page.
 * Loads the trail, then shows RateTrail full screen (the board has its own Cancel, so no
 * header); Cancel goes back. The database only accepts ratings of finished, not-your-own trails.
 */
import { useEffect, useState } from 'react'
import { Stack, useLocalSearchParams, useRouter } from 'expo-router'
import type { TrailDetail } from '@breadcrumb/contracts'
import { StateView } from '@/components/StateView'
import { RateTrail } from '@/features/trail/RateTrail'
import { api } from '@/lib/api'

type State = { status: 'loading' } | { status: 'ready'; trail: TrailDetail } | { status: 'error' }

export default function RateScreen() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const router = useRouter()
  const [state, setState] = useState<{ id: string; value: State } | null>(null)

  useEffect(() => {
    if (!api) return
    let cancelled = false
    api.getTrail(id).then(
      (trail) => !cancelled && setState({ id, value: trail ? { status: 'ready', trail } : { status: 'error' } }),
      () => !cancelled && setState({ id, value: { status: 'error' } }),
    )
    return () => {
      cancelled = true
    }
  }, [id])

  const current = state?.id === id ? state.value : { status: 'loading' as const }
  return (
    <>
      <Stack.Screen options={{ title: 'Rate it', headerShown: current.status !== 'ready' }} />
      {current.status === 'loading' ? (
        <StateView kind="loading" />
      ) : current.status === 'error' ? (
        <StateView kind="message" title="Couldn’t load this trail" body="Check your connection and try again." />
      ) : (
        <RateTrail trail={current.trail} onCancel={() => router.back()} />
      )}
    </>
  )
}
