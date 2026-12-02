/**
 * Root layout: loads Inter (the splash screen stays up until it's ready), provides the
 * signed-in session to every screen, and stacks the tabs with the screens that open
 * over them: a trail's page (which also runs a started trail), Log in, the welcome, Set up
 * your profile (onboarding), Find your friends and Make a trail. A phone that isn't signed
 * in sees the welcome once; new accounts without a username are sent to onboarding.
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
import { welcomeSeen } from '@/features/welcome/taste'
import { SessionProvider, useSession } from '@/lib/session'
import { stackScreenOptions } from '@/theme/navigation'

void SplashScreen.preventAutoHideAsync()

/** Sends a signed-in person without a username to onboarding (once their profile has loaded). */
function OnboardingGate() {
  const { session, profile } = useSession()
  const segments = useSegments()
  const router = useRouter()
  const needsUsername = Boolean(session && profile && !profile.username)
  // The welcome sends its own new accounts on (after saving their picks), and Log in
  // closes first, so neither is interrupted.
  const skip = segments[0] === 'onboarding' || segments[0] === 'welcome' || segments[0] === 'sign-in' || segments[0] === 'find-friends'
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

/** Opens the welcome once on a phone that isn't signed in (checked once per launch). */
function WelcomeGate() {
  const { session, loading } = useSession()
  const router = useRouter()
  const checked = useRef(false)
  useEffect(() => {
    if (loading || checked.current) return
    checked.current = true
    if (session) return
    void welcomeSeen().then((seen) => {
      if (!seen) router.push('/welcome')
    })
  }, [loading, session, router])
  return null
}

export default function RootLayout() {
  const [fontsLoaded] = useFonts({ Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold, Inter_800ExtraBold })

  useEffect(() => {
    if (fontsLoaded) void SplashScreen.hideAsync()
  }, [fontsLoaded])

  if (!fontsLoaded) return null

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SessionProvider>
        <StatusBar style="dark" />
        <OnboardingGate />
        <WelcomeGate />
        <Stack screenOptions={stackScreenOptions}>
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen name="trail/[id]/index" options={{ headerShown: false }} />
          <Stack.Screen name="trail/[id]/rate" options={{ presentation: 'modal', title: 'Rate trail' }} />
          <Stack.Screen name="sign-in" options={{ presentation: 'modal', title: 'Log in' }} />
          <Stack.Screen name="welcome" options={{ presentation: 'fullScreenModal', headerShown: false, gestureEnabled: false }} />
          <Stack.Screen name="onboarding" options={{ presentation: 'fullScreenModal', headerShown: false, gestureEnabled: false }} />
          <Stack.Screen name="find-friends" options={{ presentation: 'modal', headerShown: false, gestureEnabled: false }} />
          <Stack.Screen name="make" options={{ presentation: 'fullScreenModal', headerShown: false }} />
        </Stack>
      </SessionProvider>
    </GestureHandlerRootView>
  )
}
