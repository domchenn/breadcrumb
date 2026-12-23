/**
 * App shell shared by every page (docs/mockups/Web-Explore + Main). Desktop header:
 * logo, Explore / Map / Saved nav (trail pages count as Explore), search box,
 * orange "Make a trail" button (not on /make itself) and the account menu (your
 * profile and log out, via useSession()). Phones get a compact
 * header (logo, search toggle) plus the bottom tab bar: Explore · Map · + · Saved ·
 * You (your picture; log out is in your profile's settings). The tab bar is hidden
 * on /trails/:id pages, which have their own sticky Start trail bar.
 * Sign-in gate: signed-out visitors at / are sent to the landing page, a static
 * file outside the app (public/landing.html, served as /landing.html); otherwise
 * they only get /login, /signup, /privacy, /terms and a shared trail (/trails/:id, read-only with a "Sign up" banner); every other
 * page sends them to /login?next=…, and the header shows just the logo. On
 * /map the shell is exactly one screen tall and <main> has no padding, so the map
 * fills everything between the header and the tab bar.
 * Search sends you to Explore with ?q=… (keeping any Explore filters); the current route's page renders in <Outlet />.
 */

import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Bookmark, Compass, LogIn, LogOut, MapIcon, Plus, Search, User, X } from 'lucide-react'
import { Link, Navigate, NavLink, Outlet, useLocation, useMatch, useNavigate, useSearchParams } from 'react-router'
import { BrandLogo } from '@/components/BrandLogo'
import { cn } from '@/lib/utils'
import { useSession } from '@/lib/useSession'

const NAV = [
  { to: '/', label: 'Explore', icon: Compass, end: true },
  { to: '/map', label: 'Map', icon: MapIcon, end: false },
  { to: '/saved', label: 'Saved', icon: Bookmark, end: false },
] as const

/** Pages a signed-out visitor may open. Everything else needs an account. */
const SIGNED_OUT_PATHS = new Set(['/login', '/signup', '/privacy', '/terms'])
/** A shared trail link (not /go, /rate or /edit): readable without an account. */
const isSharedTrailPath = (pathname: string) => /^\/trails\/[^/]+\/?$/.test(pathname)
const isSignedOutPath = (pathname: string) => SIGNED_OUT_PATHS.has(pathname) || isSharedTrailPath(pathname)

/** Full page load to the static landing page (public/landing.html); it isn't a React route. */
function LandingRedirect() {
  useEffect(() => {
    window.location.replace('/landing.html')
  }, [])
  return null
}

/** Search trails by name, place or neighborhood; submits to Explore as /?q=… (keeping Explore's filters). */
function SearchBox({ id, autoFocus, onDone }: { id: string; autoFocus?: boolean; onDone?: () => void }) {
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const [params] = useSearchParams()
  const current = pathname === '/' ? (params.get('q') ?? '') : ''
  const [value, setValue] = useState(current)
  const [lastCurrent, setLastCurrent] = useState(current)

  // Keep the box in sync when the URL's query changes (back button, "Clear search").
  if (current !== lastCurrent) {
    setLastCurrent(current)
    setValue(current)
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    const q = value.trim()
    // On Explore, keep the filters that are already in the URL (?category=…) and only change q.
    const next = new URLSearchParams(pathname === '/' ? params : undefined)
    if (q) next.set('q', q)
    else next.delete('q')
    const query = next.toString()
    navigate(query ? `/?${query}` : '/')
    onDone?.()
  }

  return (
    <form role="search" onSubmit={handleSubmit} className="relative w-full">
      <label htmlFor={id} className="sr-only">
        Search trails
      </label>
      <Search aria-hidden className="pointer-events-none absolute top-1/2 left-3.5 size-[18px] -translate-y-1/2 text-muted-foreground" />
      <input
        id={id}
        type="search"
        value={value}
        autoFocus={autoFocus}
        onChange={(event) => setValue(event.target.value)}
        placeholder="Search trails, places, neighborhoods"
        className="h-11 w-full rounded-pill border border-line-strong bg-paper pr-4 pl-10.5 text-base text-ink outline-none placeholder:text-muted-foreground focus-visible:shadow-[var(--focus-ring)]"
      />
    </form>
  )
}

/** Two-letter initials for the avatar fallback. */
function initials(name: string) {
  const words = name.replace(/@.*/, '').split(/[\s._-]+/).filter(Boolean)
  return ((words[0]?.[0] ?? '') + (words[1]?.[0] ?? '')).toUpperCase() || '?'
}

/** Right side of the header: a Log in link, or an avatar that opens a small menu with Log out. */
function AccountMenu() {
  const { session, profile, loading, signOut } = useSession()
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const menuRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const close = (event: MouseEvent | KeyboardEvent) => {
      if (event instanceof KeyboardEvent ? event.key === 'Escape' : !menuRef.current?.contains(event.target as Node)) {
        setOpen(false)
      }
    }
    document.addEventListener('mousedown', close)
    document.addEventListener('keydown', close)
    return () => {
      document.removeEventListener('mousedown', close)
      document.removeEventListener('keydown', close)
    }
  }, [open])

  if (loading) return <div className="size-11 shrink-0" aria-hidden />

  if (!session) {
    return (
      <Link to="/login" className="btn btn--sm btn--secondary shrink-0">
        <LogIn aria-hidden />
        Log in
      </Link>
    )
  }

  const name = profile?.display_name || profile?.username || session.user.email || 'Account'

  async function handleSignOut() {
    setOpen(false)
    await signOut()
    navigate('/login')
  }

  return (
    <div ref={menuRef} className="relative shrink-0">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`Account menu for ${name}`}
        onClick={() => setOpen((v) => !v)}
        className="grid size-11 place-items-center overflow-hidden rounded-full bg-crumb-tint text-base font-extrabold text-crumb-strong outline-none focus-visible:shadow-[var(--focus-ring)]"
      >
        {profile?.avatar_url ? (
          <img src={profile.avatar_url} alt="" referrerPolicy="no-referrer" className="size-full object-cover" />
        ) : (
          initials(name)
        )}
      </button>
      {open ? (
        <div
          role="menu"
          className="absolute top-full right-0 z-30 mt-2 w-60 rounded-[var(--radius-md)] border border-line bg-white p-2 shadow-float"
        >
          <div className="px-3 py-2">
            <p className="truncate font-semibold text-ink">{name}</p>
            {profile?.username ? <p className="truncate text-sm text-muted-foreground">@{profile.username}</p> : null}
          </div>
          <Link
            role="menuitem"
            to="/me"
            onClick={() => setOpen(false)}
            className="flex h-10 items-center gap-2 rounded-[var(--radius-sm)] px-3 font-medium text-ink hover:bg-paper"
          >
            <User aria-hidden className="size-4" />
            Your profile
          </Link>
          <button
            role="menuitem"
            type="button"
            onClick={handleSignOut}
            className="flex h-10 w-full items-center gap-2 rounded-[var(--radius-sm)] px-3 text-left font-medium text-ink hover:bg-paper"
          >
            <LogOut aria-hidden className="size-4" />
            Log out
          </button>
        </div>
      ) : null}
    </div>
  )
}

/**
 * Phone-only bottom tab bar: Explore · Map · + · Saved · You (styled by .tabbar,
 * five even columns so + sits in the middle). "You" shows your profile picture
 * and opens your profile, where the settings gear has Log out; on phones the
 * header only keeps search.
 */
function TabBar() {
  const [explore, map, saved] = NAV
  const { profile, session } = useSession()
  const { pathname } = useLocation()
  const item = ({ to, label, icon: Icon, end }: (typeof NAV)[number]) => (
    <NavLink key={to} to={to} end={end} className="tabbar__item">
      <Icon aria-hidden />
      {label}
    </NavLink>
  )
  const name = profile?.display_name || profile?.username || session?.user.email || 'You'
  // Your own public profile (/u/<you>) counts as You too.
  const onMyProfile = profile?.username ? pathname === `/u/${profile.username}` : false
  return (
    <nav aria-label="App" className="tabbar fixed inset-x-0 bottom-0 z-20 md:hidden">
      {item(explore)}
      {item(map)}
      <Link to="/make" className="tabbar__fab" aria-label="Make a trail">
        <Plus aria-hidden />
      </Link>
      {item(saved)}
      <NavLink
        to="/me"
        className={({ isActive }) => cn('tabbar__item', (isActive || onMyProfile) && 'is-active')}
        aria-current={onMyProfile ? 'page' : undefined}
      >
        {({ isActive }) => (
          <>
            <span
              aria-hidden
              className={cn(
                'grid size-[22px] place-items-center overflow-hidden rounded-full bg-crumb-tint text-[11px] font-extrabold text-crumb-strong',
                (isActive || onMyProfile) && 'ring-2 ring-ink ring-offset-1',
              )}
            >
              {profile?.avatar_url ? (
                <img src={profile.avatar_url} alt="" referrerPolicy="no-referrer" className="size-full object-cover" />
              ) : (
                initials(name)
              )}
            </span>
            You
          </>
        )}
      </NavLink>
    </nav>
  )
}

/** Shown above a shared trail to signed-out visitors: what they can do once they have an account. */
function SignedOutTrailBanner() {
  const { pathname } = useLocation()
  const next = encodeURIComponent(pathname)
  return (
    <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-card border border-line bg-crumb-tint px-4 py-3">
      <p className="m-0 text-sm text-ink">
        <b>Someone shared a trail with you.</b> Sign up to start it, save it and find more trails around Boston.
      </p>
      <div className="flex gap-2">
        <Link to={`/signup?next=${next}`} className="btn btn--sm">
          Sign up
        </Link>
        <Link to={`/login?next=${next}`} className="btn btn--sm btn--secondary">
          Log in
        </Link>
      </div>
    </div>
  )
}

export function AppLayout() {
  const { session, loading } = useSession()
  const { pathname, search } = useLocation()
  const signedOut = !loading && !session
  const [searchOpen, setSearchOpen] = useState(false)
  // Trail pages have their own sticky Start trail bar on phones (Mobile-Detail mockup), so no tab bar there.
  const onTrailPage = useMatch('/trails/:id/*') !== null
  // The Map tab is a full-screen map, so no page padding or width limit there.
  const onMapPage = useMatch('/map') !== null
  const onMakePage = useMatch('/make') !== null
  // Hide the app's navigation until we know who's here, and for signed-out visitors.
  const showNav = !loading && !signedOut

  // Signed-out visitors at / get the landing page (a static page, without the app shell).
  if (signedOut && pathname === '/') return <LandingRedirect />

  if (signedOut && !isSignedOutPath(pathname)) {
    const next = pathname + search
    return <Navigate to={next === '/' ? '/login' : `/login?next=${encodeURIComponent(next)}`} replace />
  }

  return (
    <div className={cn('flex flex-col bg-paper', onMapPage ? 'h-dvh overflow-hidden' : 'min-h-dvh')}>
      <header className="sticky top-0 z-20 border-b border-line bg-white">
        <div className="mx-auto flex w-full max-w-[1360px] items-center gap-3 px-4 py-3 md:gap-6 md:px-6">
          <BrandLogo />

          <nav aria-label="Main" className={cn('hidden gap-1', showNav && 'md:flex')}>
            {NAV.map(({ to, label, end }) => (
              <NavLink
                key={to}
                to={to}
                end={end}
                className={({ isActive }) =>
                  cn(
                    'inline-flex h-10 items-center rounded-pill px-3.5 text-base font-medium text-ink-2 transition-colors hover:bg-paper hover:text-ink',
                    // Trail pages count as Explore, like the Web-Detail mockup.
                    (isActive || (to === '/' && onTrailPage)) && 'bg-sand font-bold text-ink hover:bg-sand',
                  )
                }
              >
                {label}
              </NavLink>
            ))}
          </nav>

          {showNav ? (
            <div className="ml-auto hidden max-w-[460px] flex-1 lg:block">
              <SearchBox id="header-search" />
            </div>
          ) : null}

          <div className={cn('ml-auto flex items-center gap-3', showNav && 'lg:ml-0')}>
            {showNav ? (
              <button
                type="button"
                className={cn('icon-btn lg:hidden', searchOpen && 'is-on')}
                aria-label={searchOpen ? 'Close search' : 'Search'}
                aria-expanded={searchOpen}
                aria-controls="mobile-search"
                onClick={() => setSearchOpen((v) => !v)}
              >
                {searchOpen ? <X aria-hidden /> : <Search aria-hidden />}
              </button>
            ) : null}
            {/* Icon-only between md and lg so the header fits on tablets. Not shown on Make a trail itself. */}
            {onMakePage || !showNav ? null : (
              <Link to="/make" aria-label="Make a trail" className="btn btn--sm hidden px-2.5 md:inline-flex lg:px-4">
                <Plus aria-hidden />
                <span className="hidden lg:inline">Make a trail</span>
              </Link>
            )}
            {/* Phones: your profile lives in the bottom tab bar ("You"), so the header keeps just search. */}
            <div className={cn(showNav && 'hidden md:block')}>
              <AccountMenu />
            </div>
          </div>
        </div>

        {searchOpen && showNav ? (
          <div id="mobile-search" className="mx-auto w-full max-w-[1360px] px-4 pb-3 md:px-6 lg:hidden">
            <SearchBox id="mobile-search-input" autoFocus onDone={() => setSearchOpen(false)} />
          </div>
        ) : null}
      </header>

      <main
        className={cn(
          onMapPage
            ? 'relative flex min-h-0 w-full flex-1 flex-col'
            : 'mx-auto w-full max-w-[1360px] flex-1 px-4 pt-5 md:px-6 md:pt-8 md:pb-12',
          !onMapPage && (onTrailPage ? 'pb-6' : 'pb-28'),
        )}
      >
        {signedOut && onTrailPage ? <SignedOutTrailBanner /> : null}
        <Outlet />
        {onMapPage ? null : (
          <footer className="mt-12 flex gap-4 border-t border-line pt-4 text-sm text-muted-foreground">
            <Link to="/privacy" className="hover:text-ink">
              Privacy
            </Link>
            <Link to="/terms" className="hover:text-ink">
              Terms
            </Link>
          </footer>
        )}
      </main>

      {onTrailPage || !showNav ? null : <TabBar />}
    </div>
  )
}
