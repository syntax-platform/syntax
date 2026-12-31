import { lazy, startTransition, Suspense, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Router, useLocation, useSearch, type BaseLocationHook } from 'wouter'
import { useAccountState } from './account/accountState'
import { COMMUNITY } from './community/communityPath'
import { useAuthActions } from './core/auth/clerkAuth'
import { leaveBoot } from './core/boot'
import { getChannel, hasPart, type SyntaxChannel } from './core/channel'
import { hasDevHome } from './core/dev/devHome'
import { devPlace } from './core/dev/page/devPlace'
import { logInfo } from './core/log'
import { useAppEnvironment } from './core/useAppEnvironment'
import { useSitePreferences } from './core/useSitePreferences'
import { whenIdle } from './core/whenIdle'
import { PageWait } from './ui/loading'
import { pileHost } from './ui/sheet/pileHost'
import { useCoursesForLesson } from './courses'
import { useLearned } from './courses/learned'
import { findSavedCourseByServerId } from './courses/saved'
import { defaultResolveCourseName, inAdmin, libraryAddress, movedAddress, NOT_HERE, parseSiteRoute } from './frame/routeState'
import { usePageDepth } from './frame/usePageDepth'
import { useRouteEffects } from './frame/useRouteEffects'
import { notify } from './notice/notify'
import { KeptPages } from './pages/keptPages'
import { NextPlace } from './pages/NextPlace'
import { AddCourseSheet, AdminPage, AiWindowDevPage, ConnectPage, NEXT_PAGES, SitePage, type PageProps } from './pages/sitePages'
import { drawAhead } from './pixelCards/stills'
import { useDoings } from './search/useDoings'
import { useGo } from './shell/lessonDoor'
import { goBack, parentOf, useSitePlace, useUnderPlace, type NavigateOptions } from './shell/place'
import { PLACES } from './shell/placeList'
import { Shell } from './shell/Shell'
import { WelcomeGate } from './welcome/WelcomeGate'
import { applyEntryAfterLoad, useWelcomeHold } from './welcome/welcomeStore'

export { SPLIT_PAGES } from './pages/sitePages'

// The Dev page and the way to it, on a Dev page only: a Beta or public build folds this to null and has none of it.
const DevRoom = import.meta.env.VITE_SYNTAX_DEV_HOME === '1' ? lazy(() => import('./core/dev/page/DevRoom')) : null
if (import.meta.env.VITE_SYNTAX_DEV_HOME === '1') void import('./core/dev/devCreatePresets')
// A state that shows a pop-up presses through to it once the page is up (devPresses.ts).
if (import.meta.env.VITE_SYNTAX_DEV_HOME === '1') void import('./core/dev/devPresses').then(mod => mod.runDevPresses())

/** The Dev page stands in the place of all of Syntax, signed in or not. */
function BesideDev({ children }: { children: ReactNode }) {
  const [location] = useLocation()
  if (!DevRoom || !hasDevHome()) return children
  return (
    <>
      {!devPlace(location) && children}
      <Suspense fallback={null}><DevRoom /></Suspense>
    </>
  )
}

export interface SiteAppProps {
  channelOverride?: SyntaxChannel
  routerHook?: BaseLocationHook
  isOfflineOverride?: boolean
}

function ErrorPreviewThrower(): null {
  throw new Error('Preview error: course manifest could not be parsed')
}

const IN_TEST = import.meta.env.MODE === 'test'
/** Drawn out of sight before anyone asks: the row's places, then those in your picture's menu. */
const AHEAD: readonly string[] = [...PLACES.map(({ path }) => path), '/settings', '/profile']

const alike = <T extends object>(a: T, b: T) => (Object.keys(b) as (keyof T)[]).every(name => Object.is(a[name], b[name]))

const pushNotice = (message: string, onUndo?: () => void, actionLabel?: string) =>
  void notify(message, onUndo ? { action: { label: actionLabel ?? 'Undo', onPress: onUndo } } : {})
// A notice carries at most one action (map section 2): "Undo", "Start" or "See it".
const pushActionNotice = (message: string, action?: { label: string; onPress: () => void }) => pushNotice(message, action?.onPress, action?.label)

function SiteAppInner({ channelOverride, isOfflineOverride }: Omit<SiteAppProps, 'routerHook'>) {
  const [location, setLocation] = useLocation()
  const search = useSearch()
  const { account } = useAccountState()
  const signedIn = Boolean(account)
  const auth = useAuthActions()
  const { courses, allKnown, state: coursesState } = useCoursesForLesson()
  const coursesComing = coursesState === 'coming'
  const lessonsFinished = useLearned().stats.lessonsFinished
  const settings = useSitePreferences(courses.length)
  const { colorMode, resolvedTheme, setColorMode, soundOn, updateSound } = settings
  const channel = channelOverride ?? getChannel()
  const isOffline = useAppEnvironment(channel, isOfflineOverride)
  const dev = Boolean(import.meta.env.DEV || channel === 'dev')

  useEffect(() => {
    if (IN_TEST) return
    const off = NEXT_PAGES.map(page => whenIdle(() => void page.preload()))
    return () => off.forEach(stop => stop())
  }, [])
  // Where pop-ups stand is made while nothing is asked of Syntax, so the first one opens like every other.
  useEffect(() => (IN_TEST ? undefined : whenIdle(() => void pileHost())), [])
  useEffect(() => (IN_TEST ? undefined : drawAhead(allKnown.map(({ id, cover }) => ({ id, ...cover })))), [allKnown])

  /** What an address says. A course that is not known is not here; one that is switched off opens its page and no lesson. */
  const routeOf = useCallback((address: string) => {
    const route = parseSiteRoute(address, id => allKnown.find(course => course.id === id)?.name ?? defaultResolveCourseName(id), dev)
    if (route.area !== 'course' && route.area !== 'lesson') return { route, course: null }
    const course = allKnown.find(item => item.id === route.courseId) ?? null
    if (!course) return { route: coursesComing ? route : { ...NOT_HERE, cleanPath: route.cleanPath }, course }
    return { route: route.area === 'lesson' && !course.enabled ? { ...route, area: 'course' as const } : route, course }
  }, [allKnown, coursesComing, dev])
  const { route, course } = useMemo(() => routeOf(location), [routeOf, location])

  // The address of something taken out opens the nearest page still here.
  useLayoutEffect(() => {
    const moved = movedAddress(location)
    if (!moved) return
    logInfo('app', 'app.address_moved', 'Opened an address of something taken out of Syntax.', { from: location, to: moved })
    setLocation(moved, { replace: true })
  }, [location, setLocation])
  useLayoutEffect(() => {
    const own = libraryAddress(location, id => (allKnown.some(course => course.id === id) ? undefined : findSavedCourseByServerId(id)?.id))
    if (own) setLocation(own, { replace: true })
  }, [location, setLocation, allKnown])

  useRouteEffects({ route, channel, courses })

  const locationRef = useRef(location)
  locationRef.current = location
  const navigate = useCallback((path: string, options?: NavigateOptions) => {
    // The memory router of the tests keeps the old question mark part unless it is told there is none.
    const target = path.includes('?') || !window.location.search ? path : `${path}?`
    if (target === locationRef.current) return
    // Another press can arrive before the router renders this location.
    locationRef.current = path.split('?')[0] || '/'
    setLocation(target, options)
  }, [setLocation])
  const travelling = useGo(navigate, route.cleanPath, allKnown)
  // Signed out only Community is here; everywhere else is the sign-in screen, which nothing moves into.
  const go = account ? travelling : navigate
  const back = useCallback(() => goBack(() => go(parentOf(locationRef.current), { replace: true })), [go])

  // Its lists answer at once, with no page to slide in. Leaving it leads to the page it was opened from.
  const goInAdmin = useCallback((path: string, options?: NavigateOptions) => (inAdmin(path) ? navigate : go)(path, options), [navigate, go])
  const beforeAdmin = useRef('/')
  if (!inAdmin(route.cleanPath)) beforeAdmin.current = route.cleanPath
  const leaveAdmin = useCallback((to?: string) => go(to ?? beforeAdmin.current), [go])

  const signOut = useCallback(() => {
    void auth.signOut().then(done => {
      if (!done) pushNotice('Could not sign you out. Check your connection, then try again.')
    })
  }, [auth])
  const doings = useDoings({ soundOn, colorMode, resolvedTheme, isSignedIn: signedIn, updateSound, setColorMode, onSignOut: signOut })
  const siteMenu = useMemo(
    () => ({ colorMode, onColorMode: setColorMode, soundOn, onSound: updateSound, showLogs: hasPart('logs', channel), showDev: hasDevHome() }),
    [colorMode, setColorMode, soundOn, updateSound, channel],
  )
  const profileMenu = useMemo(() => ({ stats: { lessons: lessonsFinished }, onSignOut: signOut }), [lessonsFinished, signOut])

  const [showErrorPreview, setShowErrorPreview] = useState(() => new URLSearchParams(window.location.search).get('errorPreview') === '1')
  const stopErrorPreview = useCallback(() => setShowErrorPreview(false), [])

  // The page under Home while it is on its way down is the one that was left, as it was.
  const under = useUnderPlace()
  const left = route.cleanPath === '/' ? under : null
  const page = left ? routeOf(left.path) : { route, course }
  usePageDepth(page.route.cleanPath, page.route.pageKey)
  const showingPage = page.route.cleanPath !== '/'
  // One after another.
  const [readyPlaces, setReadyPlaces] = useState(0)
  const placeReady = useCallback(() => startTransition(() => setReadyPlaces(n => n + 1)), [])
  const nextPlace = IN_TEST || !signedIn ? undefined : AHEAD[readyPlaces]
  /**
   * The page at an address. Asked again with nothing changed that it is given, it is the same one, so going back to a page
   * draws nothing, and a course that changes draws no page but its own.
   */
  const drawn = useRef(new Map<string, { given: PageProps; place: { key: string; page: ReactNode } }>())
  const drawAt = useCallback((path: string, search = '') => {
    const { route, course } = routeOf(path)
    const given: PageProps = {
      route,
      search,
      signedIn,
      channel,
      isOffline,
      settings,
      course,
      inLibrary: courses.some(item => item.id === course?.id),
      coursesComing,
      onNavigate: go,
      onBack: back,
      onNotice: pushNotice,
      onActionNotice: pushActionNotice,
    }
    const before = drawn.current.get(path + search)
    if (before && alike(before.given.route, route) && alike(before.given, { ...given, route: before.given.route })) return before.place
    const place = { key: route.pageKey, page: <SitePage key={route.pageKey} dev={dev} {...given} /> }
    drawn.current.set(path + search, { given, place })
    return place
  }, [routeOf, dev, signedIn, channel, isOffline, settings, courses, coursesComing, go, back])
  const ahead = useMemo(() => AHEAD.slice(0, readyPlaces).map(path => drawAt(path)), [drawAt, readyPlaces])

  // Out here and not in a page, which stays when it is left: the pop-up leaves with its address.
  const adds = route.cleanPath === '/add'
  const [addAsked, setAddAsked] = useState(adds)
  if (adds && !addAsked) setAddAsked(true)

  if (dev && route.cleanPath === '/dev/ai-window') return <AiWindowDevPage initialTheme={colorMode === 'dark' ? 'dark' : 'light'} onChangeTheme={setColorMode} />

  const shell = (
    <Shell
      route={route}
      account={account}
      channel={channel}
      menu={siteMenu}
      profileMenu={profileMenu}
      doings={doings}
      onNavigate={go}
      onBack={back}
      onRetryError={stopErrorPreview}
    >
      {showErrorPreview && <ErrorPreviewThrower />}
      <KeptPages pageKey={page.route.pageKey} showing={showingPage} ahead={ahead} drawAt={drawAt}>
        {showingPage ? (left ? drawAt(left.path, left.search) : drawAt(location, search)).page : null}
      </KeptPages>
      {addAsked && signedIn && (
        <AddCourseSheet open={adds} isOffline={isOffline} onClose={() => goBack(() => go('/settings/courses', { replace: true }))} onNavigate={go} onNotice={pushActionNotice} />
      )}
      {nextPlace && <NextPlace key={nextPlace} path={nextPlace} onReady={placeReady} />}
    </Shell>
  )
  if (!inAdmin(route.cleanPath)) return shell
  return <AdminPage path={route.cleanPath} onNavigate={goInAdmin} onLeave={leaveAdmin} notHere={shell} />
}

export function SiteApp({ routerHook, ...rest }: SiteAppProps) {
  useState(() => {
    if (routerHook) return
    // After the sign-in screen's fresh load, move to where it was going (welcomeStore).
    const entered = applyEntryAfterLoad()
    if (entered) logInfo('welcome', 'welcome.entered_after_load', 'Entered the site after sign-in.', { target: entered })
  })
  const { account, signIn } = useAccountState()
  const { isClerkActive } = useAuthActions()
  const held = useWelcomeHold()
  return (
    <Router hook={routerHook ?? useSitePlace}>
      <BesideDev>
      <Entrance
        open={!held && Boolean(account)}
        unknown={!account && signIn === 'loading'}
        gate={
          refusedConnect() ? (
            // A refused AI sign-in needs no account to read: never make someone sign up to be told to go back.
            <main style={{ minHeight: '100dvh', display: 'grid', placeItems: 'center' }}>
              <ConnectPage />
            </main>
          ) : (
            <WelcomeGate signIn={signIn} isClerkActive={isClerkActive} />
          )
        }
      >
        <SiteAppInner {...rest} />
      </Entrance>
      </BesideDev>
    </Router>
  )
}

/**
 * Syntax with an account. Without one, Community, which anyone can look around in, and for everything else the sign-in
 * screen, the only place that ever asks anyone to sign in (N232). While it is `unknown` who is here nobody is asked to sign in: the start-up screen stays until it is known.
 */
function Entrance({ open, unknown, gate, children }: { open: boolean; unknown: boolean; gate: ReactNode; children: ReactNode }) {
  const [location] = useLocation()
  const search = useSearch()
  const inside = open || Boolean(COMMUNITY.parse(location))
  const waits = !inside && unknown
  // The first screen is drawn, under the start-up screen, which now goes.
  useEffect(() => {
    if (!waits) void leaveBoot()
  }, [waits])
  if (waits) return <PageWait label="Opening Syntax" />
  return inside ? children : gate
}

/** The connect screen was opened to say the AI app's request was refused (server/src/oauth.ts). */
const refusedConnect = () => window.location.pathname === '/connect' && new URLSearchParams(window.location.search).has('problem')
