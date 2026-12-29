/**
 * Who is signed in, for the whole app. Reads the stored session at start, follows
 * sign-in / sign-out / token refreshes, and loads the profile fields (username) from
 * the API, so screens can send people without a username to onboarding. Email and
 * password, or Google (Supabase's Google provider in a secure in-app browser; the tokens
 * come back to breadcrumb://auth-callback). Sign in with Apple comes later. Messages
 * match the website's sign-in page.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { AppState } from 'react-native'
import * as Linking from 'expo-linking'
import * as WebBrowser from 'expo-web-browser'
import type { Session } from '@supabase/supabase-js'
import type { MyProfileFields } from '@breadcrumb/contracts'
import { api } from './api'
import { supabase } from './supabase'

export type AuthResult = { ok: true; needsConfirmation?: boolean } | { ok: false; message: string }

type SessionState = {
  /** True until the stored session has been read. */
  loading: boolean
  session: Session | null
  /** The caller's username and display name; null while loading or signed out. */
  profile: MyProfileFields | null
  /** True while a signed-in person's profile is still loading. */
  profileLoading: boolean
  signIn: (email: string, password: string) => Promise<AuthResult>
  signUp: (email: string, password: string) => Promise<AuthResult>
  /** Google sign-in; `cancelled` when you close the browser. */
  signInWithGoogle: () => Promise<AuthResult | { ok: false; cancelled: true }>
  /** Checks the current password, then sets the new one. */
  changePassword: (current: string, next: string) => Promise<AuthResult>
  signOut: () => Promise<void>
  refreshProfile: () => Promise<void>
}

const SessionContext = createContext<SessionState | null>(null)

/** The caller's profile fields from the API; null if it can't be read (never throws). */
async function readProfile(): Promise<MyProfileFields | null> {
  try {
    return api ? await api.getMyProfile() : null
  } catch {
    return null
  }
}

const NOT_SET_UP = 'The app isn’t set up for signing in yet.'
const NETWORK = 'We couldn’t reach Breadcrumb. Check your connection and try again.'

function friendly(error: { message?: string; code?: string; status?: number }): string {
  const code = error.code ?? ''
  if (code === 'invalid_credentials') return 'That email and password don’t match. Try again.'
  if (code === 'email_not_confirmed') return 'Confirm your email first: open the link we sent you, then log in.'
  if (code === 'user_already_exists' || code === 'email_exists') return 'There’s already an account with that email. Log in instead.'
  if (code === 'weak_password') return 'Use a longer password (at least 8 characters).'
  if (code === 'same_password') return 'That’s already your password. Choose a different one.'
  if (code === 'over_email_send_rate_limit' || code === 'over_request_rate_limit') return 'Too many tries. Wait a minute and try again.'
  if (!error.status) return NETWORK
  return error.message || 'Something went wrong. Please try again.'
}

export function SessionProvider({ children }: { children: ReactNode }) {
  const [loading, setLoading] = useState(Boolean(supabase))
  const [session, setSession] = useState<Session | null>(null)
  /** The profile and whose it is, so a stale profile is never shown for another account. */
  const [loaded, setLoaded] = useState<{ userId: string; fields: MyProfileFields | null } | null>(null)

  useEffect(() => {
    if (!supabase) return
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session)
      setLoading(false)
    })
    const { data } = supabase.auth.onAuthStateChange((_event, next) => setSession(next))
    // Refresh tokens only while the app is open (Supabase's guidance for React Native).
    const appState = AppState.addEventListener('change', (state) => {
      if (state === 'active') supabase?.auth.startAutoRefresh()
      else supabase?.auth.stopAutoRefresh()
    })
    return () => {
      data.subscription.unsubscribe()
      appState.remove()
    }
  }, [])

  const userId = session?.user.id ?? null

  useEffect(() => {
    if (!userId) return
    let cancelled = false
    readProfile().then((fields) => !cancelled && setLoaded({ userId, fields }))
    return () => {
      cancelled = true
    }
  }, [userId])

  const refreshProfile = useCallback(async () => {
    if (userId) setLoaded({ userId, fields: await readProfile() })
  }, [userId])

  const profile = userId && loaded?.userId === userId ? loaded.fields : null
  const profileLoading = Boolean(userId) && loaded?.userId !== userId

  const value = useMemo<SessionState>(
    () => ({
      loading,
      session,
      profile,
      profileLoading,
      refreshProfile,
      async signIn(email, password) {
        if (!supabase) return { ok: false, message: NOT_SET_UP }
        const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password })
        return error ? { ok: false, message: friendly(error) } : { ok: true }
      },
      async signUp(email, password) {
        if (!supabase) return { ok: false, message: NOT_SET_UP }
        const { data, error } = await supabase.auth.signUp({ email: email.trim(), password })
        if (error) return { ok: false, message: friendly(error) }
        // No session back means the project asks people to confirm their email first.
        return { ok: true, needsConfirmation: !data.session }
      },
      async signInWithGoogle() {
        if (!supabase) return { ok: false, message: NOT_SET_UP }
        const redirectTo = Linking.createURL('auth-callback')
        const { data, error } = await supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo, skipBrowserRedirect: true } })
        if (error || !data.url) return { ok: false, message: error ? friendly(error) : NOT_SET_UP }
        const result = await WebBrowser.openAuthSessionAsync(data.url, redirectTo)
        if (result.type !== 'success') return { ok: false, cancelled: true }
        // The tokens come back after "#" (Supabase's implicit flow); errors after "?" or "#".
        const params = new URLSearchParams(result.url.split('#')[1] ?? result.url.split('?')[1] ?? '')
        const accessToken = params.get('access_token')
        const refreshToken = params.get('refresh_token')
        if (!accessToken || !refreshToken) {
          return { ok: false, message: params.get('error_description') ?? 'Google sign-in didn’t finish. Try again.' }
        }
        const { error: sessionError } = await supabase.auth.setSession({ access_token: accessToken, refresh_token: refreshToken })
        return sessionError ? { ok: false, message: friendly(sessionError) } : { ok: true }
      },
      async changePassword(current, next) {
        const email = session?.user.email
        if (!supabase || !email) return { ok: false, message: NOT_SET_UP }
        const { error: wrong } = await supabase.auth.signInWithPassword({ email, password: current })
        if (wrong) return { ok: false, message: wrong.code === 'invalid_credentials' ? 'That isn’t your current password.' : friendly(wrong) }
        const { error } = await supabase.auth.updateUser({ password: next })
        return error ? { ok: false, message: friendly(error) } : { ok: true }
      },
      async signOut() {
        await supabase?.auth.signOut()
        setLoaded(null)
      },
    }),
    [loading, session, profile, profileLoading, refreshProfile],
  )

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>
}

export function useSession(): SessionState {
  const value = useContext(SessionContext)
  if (!value) throw new Error('useSession() must be used inside <SessionProvider> (see src/app/_layout.tsx)')
  return value
}
