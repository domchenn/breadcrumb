/**
 * Breadcrumb design tokens for React Native, copied from docs/styles/tokens.css (the
 * source of truth; React Native can't read CSS variables). `npm run lint` runs
 * scripts/check-tokens.mjs, which fails if a colour here drifts from tokens.css.
 * Sizes are in points (1rem = 16).
 */
export const colors = {
  paper: '#F7F6F2',
  white: '#FFFFFF',
  sand: '#EFEDE6',
  ink: '#1B1916',
  ink2: '#57534C',
  muted: '#736E66',
  line: '#E7E4DD',
  lineStrong: '#D6D2C8',
  crumb: '#E8552D',
  crumbStrong: '#C2410C',
  crumbDeep: '#9A3412',
  crumbTint: '#FDEDE6',
  blue: '#1D4ED8',
  green: '#15803D',
} as const

/** CSS variable name in tokens.css for each colour above (used by the drift check). */
export const cssNames: Record<keyof typeof colors, string> = {
  paper: '--color-paper',
  white: '--color-white',
  sand: '--color-sand',
  ink: '--color-ink',
  ink2: '--color-ink-2',
  muted: '--color-muted',
  line: '--color-line',
  lineStrong: '--color-line-strong',
  crumb: '--color-crumb',
  crumbStrong: '--color-crumb-strong',
  crumbDeep: '--color-crumb-deep',
  crumbTint: '--color-crumb-tint',
  blue: '--color-blue',
  green: '--color-green',
}

/** --text-* in tokens.css, in points. */
export const text = { xxs: 11, xs: 12, sm: 13, base: 15, md: 16, lg: 17, xl: 21, xxl: 28, xxxl: 32 } as const

/** --radius-sm / -md / -card / -sheet in tokens.css. */
export const radius = { small: 10, md: 14, card: 20, sheet: 24 } as const

/** --shadow-float in tokens.css: round buttons floating over content. */
export const floatShadow = {
  shadowColor: colors.ink,
  shadowOpacity: 0.14,
  shadowRadius: 7,
  shadowOffset: { width: 0, height: 4 },
  elevation: 4,
} as const

/** Inter, the style guide's typeface (--font-sans), loaded in src/app/_layout.tsx. */
export const fonts = {
  regular: 'Inter_400Regular',
  medium: 'Inter_500Medium',
  semibold: 'Inter_600SemiBold',
  bold: 'Inter_700Bold',
  extrabold: 'Inter_800ExtraBold',
} as const

/**
 * The App boards' type (docs: DECISIONS 2026-12-23): Familjen Grotesk for headlines
 * (loaded in src/app/_layout.tsx) over the system font (San Francisco) for everything
 * else. Screens move to these as their board is built; the rest still use Inter.
 */
export const display = {
  semibold: 'FamiljenGrotesk_600SemiBold',
  bold: 'FamiljenGrotesk_700Bold',
  /** The boards' -0.022em headline tracking, in points for a given size. */
  tracking: (size: number) => -0.022 * size,
} as const

/** The system font at the boards' two body weights. */
export const system = {
  regular: { fontFamily: 'System', fontWeight: '400' },
  semibold: { fontFamily: 'System', fontWeight: '600' },
} as const

/** Spacing steps (4-point grid). Screens use these instead of one-off numbers. */
export const space = { xxs: 4, xs: 8, sm: 12, md: 16, lg: 20, xl: 24, xxl: 32 } as const

/** A card resting on the paper background: a soft, wide shadow instead of a border. */
export const cardShadow = {
  shadowColor: colors.ink,
  shadowOpacity: 0.07,
  shadowRadius: 14,
  shadowOffset: { width: 0, height: 4 },
  elevation: 2,
} as const

/**
 * Motion: one press scale and one eased timing for everything that moves, so the app
 * moves the same way everywhere. No springs: nothing overshoots or bounces (owner,
 * 2026-12-02). Durations are in milliseconds and kept short. Reduce Motion is
 * respected by the components that use these (see components/PressableScale).
 */
export const motion = {
  pressScale: 0.97,
  /** Presses and switches: quick, eased out, no overshoot. */
  settle: 200,
  fast: 160,
  base: 240,
} as const
