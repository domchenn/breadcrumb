/**
 * Saved's Itineraries tab (canvas board "Saved"): who, "Jules went to A, B, then C" with
 * places you saved in orange, then its neighborhood, length and the day you saved it,
 * newest first. The team's own show the Breadcrumb logo instead of a face. The bookmark
 * unsaves. One you've started says so and has no bookmark, since unsaving would end it.
 * From GET /v1/me/saved-trails; an older API sends only the first and last stops, so the
 * ones between are counted instead of named. Used by the Saved screen.
 */
import { useCallback, useState } from 'react'
import { Alert, Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native'
import { useFocusEffect, useRouter } from 'expo-router'
import { Bookmark } from 'lucide-react-native'
import type { SavedTrail } from '@breadcrumb/contracts'
import { AppText } from '@/components/AppText'
import { CrumbMark } from '@/components/Logo'
import { Avatar } from '@/components/PersonRow'
import { StateView } from '@/components/StateView'
import { firstName } from '@/features/explore/HomePost'
import { api } from '@/lib/api'
import { tapLight } from '@/lib/haptics'
import type { Spot } from '@/lib/samePlace'
import { useSession } from '@/lib/session'
import { dayLabel, formatMinutes } from '@/lib/trailFormat'
import { colors } from '@/theme/tokens'
import { savedStyles } from './savedStyles'

type Stop = { text: string; place: Spot | null }

function stopsOf(trail: SavedTrail): Stop[] {
  if (trail.places) return trail.places.map((p) => ({ text: p.name, place: p }))
  const between = trail.stopCount - 2
  return [trail.firstStopName, between > 0 ? `${between} more` : null, trail.lastStopName].flatMap((text) => (text ? [{ text, place: null }] : []))
}

/** "Saved Sunday", "Saved Dec 14", "Saved today". */
function savedDay(iso: string): string {
  const day = dayLabel(iso)
  return `Saved ${/^(Today|Yesterday|Last )/.test(day) ? day.charAt(0).toLowerCase() + day.slice(1) : day}`
}

export function ItinerariesTab({ isSavedPlace }: { isSavedPlace: (place: Spot) => boolean }) {
  const [trails, setTrails] = useState<SavedTrail[] | null>(null)
  const [failed, setFailed] = useState(false)
  const [refreshing, setRefreshing] = useState(false)

  const load = useCallback(async () => {
    if (!api) return
    try {
      setTrails(await api.getSavedTrails())
      setFailed(false)
    } catch {
      setFailed(true) // what's already showing stays
    }
  }, [])

  useFocusEffect(
    useCallback(() => {
      void load()
    }, [load]),
  )

  async function unsave(trail: SavedTrail) {
    if (!api) return
    tapLight()
    setTrails((list) => list?.filter((t) => t.id !== trail.id) ?? null)
    try {
      await api.unsaveTrail(trail.id)
    } catch {
      setTrails((list) => (list ? [...list, trail].sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt)) : list))
      Alert.alert('Couldn’t remove that itinerary', 'Check your connection and try again.')
    }
  }

  if (!trails) {
    return failed ? (
      <StateView kind="message" title="Couldn’t load your itineraries" body="Check your connection and try again." action={{ label: 'Try again', onPress: () => void load() }} />
    ) : (
      <StateView kind="loading" />
    )
  }

  return (
    <ScrollView
      contentContainerStyle={savedStyles.list}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={async () => {
            setRefreshing(true)
            await load()
            setRefreshing(false)
          }}
          tintColor={colors.muted}
        />
      }
    >
      {trails.length === 0 ? (
        <View style={savedStyles.empty}>
          <AppText style={savedStyles.emptyTitle}>No itineraries saved yet</AppText>
          <AppText style={savedStyles.emptyBody}>Tap the bookmark on any itinerary to keep it here for later.</AppText>
        </View>
      ) : null}
      {trails.map((trail) => (
        <SavedItinerary key={trail.id} trail={trail} isSavedPlace={isSavedPlace} onUnsave={() => void unsave(trail)} />
      ))}
    </ScrollView>
  )
}

function SavedItinerary({ trail, isSavedPlace, onUnsave }: { trail: SavedTrail; isSavedPlace: (place: Spot) => boolean; onUnsave: () => void }) {
  const router = useRouter()
  const me = useSession().session?.user.id ?? null
  const { creator } = trail
  const person = creator ? { username: creator.username, display_name: creator.display_name ?? null, avatar_url: creator.avatar_url ?? null } : null
  const stops = stopsOf(trail)
  const started = trail.status === 'in_progress'
  // The team's own itineraries aren't a day someone had: just the stops.
  const team = trail.isCurated ?? creator?.username === 'breadcrumb'
  const who = person && !team ? (creator!.id !== undefined && creator!.id === me ? 'You' : firstName(person)) : null
  const day = started ? 'Started' : savedDay(trail.updatedAt)
  const line = [trail.neighborhood, trail.estimatedMinutes ? `${trail.neighborhood ? 'about' : 'About'} ${formatMinutes(trail.estimatedMinutes)}` : null, day].filter(Boolean).join(' · ')
  const label = `${who && stops.length > 0 ? `${who} went to ` : ''}${stops.map((s) => s.text).join(', ') || trail.title}. ${line}`

  return (
    <View style={savedStyles.row}>
      <Pressable accessibilityRole="link" accessibilityLabel={label} onPress={() => router.push(`/trail/${trail.id}`)} style={({ pressed }) => [styles.main, pressed && savedStyles.pressed]}>
        {team || !person ? (
          <View style={styles.logo}>
            <CrumbMark size={22} />
          </View>
        ) : (
          <Avatar person={person} size={40} />
        )}
        <View style={savedStyles.body}>
          <AppText style={savedStyles.name}>
            {stops.length === 0 ? trail.title : who ? `${who} went to ` : ''}
            {stops.map((s, i) => (
              <AppText key={`${i}-${s.text}`} style={savedStyles.name}>
                {i === 0 ? '' : i === stops.length - 1 ? ', then ' : ', '}
                <AppText style={[savedStyles.name, s.place !== null && isSavedPlace(s.place) && styles.hit]}>{s.text}</AppText>
              </AppText>
            ))}
          </AppText>
          <AppText style={savedStyles.line}>{line}</AppText>
        </View>
      </Pressable>
      {started ? null : (
        <Pressable accessibilityRole="button" accessibilityLabel="Remove from saved" accessibilityHint={label} hitSlop={6} onPress={onUnsave} style={savedStyles.bookmark}>
          <Bookmark size={21} strokeWidth={2} color={colors.ink} fill={colors.ink} />
        </Pressable>
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  main: { flex: 1, flexDirection: 'row', gap: 12 },
  logo: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.crumbTint, alignItems: 'center', justifyContent: 'center' },
  hit: { color: colors.crumbStrong },
})
