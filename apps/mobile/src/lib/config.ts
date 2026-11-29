/**
 * App settings from EXPO_PUBLIC_ environment variables, which Expo builds into the app
 * (so only public values: the API address and the Supabase publishable key). Each must
 * be written out literally as process.env.EXPO_PUBLIC_…, or Expo won't fill it in.
 * Copy .env.example to .env.
 */
const apiUrl = process.env.EXPO_PUBLIC_API_URL?.trim() || null
const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL?.trim() || null
const supabasePublishableKey = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim() || null
const websiteUrl = (process.env.EXPO_PUBLIC_WEBSITE_URL?.trim() || 'https://breadcrumb.boston').replace(/\/$/, '')

export const config = {
  /** The Breadcrumb API (the staging API in development); null when not set. */
  apiUrl,
  /** Supabase, used only for signing in. */
  supabaseUrl,
  supabasePublishableKey,
  /** The website, for the privacy policy and terms (production unless set). */
  websiteUrl,
} as const
