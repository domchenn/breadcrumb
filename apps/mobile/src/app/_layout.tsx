/**
 * Root layout: loads Inter, provides the signed-in session to every screen, and keeps
 * the splash screen up until both are ready. You need an account (owner, 2026-12-02):
 * signed out, the only screens are the welcome and Log in; signed in, the tabs and the
 * screens over them (a trail's page, Rate, Set up your profile, Find your friends, Make
 * a trail, people). Stack.Protected switches between the two, so logging out or deleting
 * your account lands on the welcome. New accounts without a username go to onboarding,
 * and trails picked in the welcome are saved once you're in.
 */
import { useEffect, useRef } from 'react'
import { Stack, useRouter, useSegments } from 'expo-router'
import { StatusBar } from 'expo-status-bar'
import { GestureHandlerRootView } from 'react-native-gesture-handler'
import * as SplashScreen from 'expo-splash-screen'
import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
  Inter_800ExtraBold,
  useFonts,
} from '@expo-google-fonts/inter'
import { FamiljenGrotesk_600SemiBold, FamiljenGrotesk_700Bold } from '@expo-google-fonts/familjen-grotesk'
import { takePendingSaves } from '@/features/welcome/taste'
import { api } from '@/lib/api'
import { SessionProvider, useSession } from '@/lib/session'
import { stackScreenOptions } from '@/theme/navigation'

void SplashScreen.preventAutoHideAsync()

/** Sends a signed-in person without a username to onboarding (once their profile has loaded). */
function OnboardingGate() {
  const { session, profile } = useSession()
  const segments = useSegments()
  const router = useRouter()
  const needsUsername = Boolean(session && profile && !profile.username)
  const skip = segments[0] === 'onboarding' || segments[0] === 'find-friends'
  // Once per account, so a second copy can never open over the first.
  const sentFor = useRef<string | null>(null)
  const userId = session?.user.id ?? null
  useEffect(() => {
    if (!needsUsername || skip || !userId || sentFor.current === userId) return
    sentFor.current = userId
    router.push('/onboarding')
  }, [needsUsername, skip, userId, router])
  return null
}

/** Saves the trails picked in the welcome ("Save my trails") once the account exists. */
function PendingSaves() {
  const userId = useSession().session?.user.id ?? null
  useEffect(() => {
    if (!userId || !api) return
    const client = api
    for (const id of takePendingSaves()) void client.saveTrail(id).catch(() => undefined)
  }, [userId])
  return null
}

function RootStack() {
  const { session, loading } = useSession()
  const signedIn = session !== null

  useEffect(() => {
    if (!loading) void SplashScreen.hideAsync()
  }, [loading])

  // The splash screen stays up until we know whether you're signed in.
  if (loading) return null
  return (
    <>
      <OnboardingGate />
      <PendingSaves />
      <Stack screenOptions={stackScreenOptions}>
        <Stack.Protected guard={signedIn} redirectTo="/welcome">
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen name="trail/[id]/index" options={{ headerShown: false }} />
          <Stack.Screen name="trail/[id]/rate" options={{ presentation: 'modal', title: 'Rate trail' }} />
          <Stack.Screen name="onboarding" options={{ presentation: 'fullScreenModal', headerShown: false, gestureEnabled: false }} />
          <Stack.Screen name="find-friends" options={{ presentation: 'modal', headerShown: false, gestureEnabled: false }} />
          <Stack.Screen name="make" options={{ presentation: 'fullScreenModal', headerShown: false }} />
          <Stack.Screen name="search" options={{ headerShown: false }} />
          <Stack.Screen name="find-people" />
          <Stack.Screen name="person/[id]/index" />
          <Stack.Screen name="person/[id]/[kind]" />
        </Stack.Protected>
        <Stack.Protected guard={!signedIn} redirectTo="/">
          <Stack.Screen name="welcome" options={{ headerShown: false, animation: 'fade' }} />
          <Stack.Screen name="sign-in" options={{ presentation: 'modal', title: 'Log in' }} />
        </Stack.Protected>
      </Stack>
    </>
  )
}

export default function RootLayout() {
  const [fontsLoaded] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
    Inter_800ExtraBold,
    FamiljenGrotesk_600SemiBold,
    FamiljenGrotesk_700Bold,
  })

  if (!fontsLoaded) return null

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SessionProvider>
        <StatusBar style="dark" />
        <RootStack />
      </SessionProvider>
    </GestureHandlerRootView>
  )
}
