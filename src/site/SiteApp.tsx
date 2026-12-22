import { lazy, memo, Suspense, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Route, Router, Switch, useLocation, useSearch, type BaseLocationHook } from 'wouter'
import { useAuthActions } from './core/auth/clerkAuth'
import { useAccountState } from './account/accountState'
import { leaveBoot } from './core/boot'
import { getChannel, type SyntaxChannel } from './core/channel'
import { hasDevHome } from './core/dev/devHome'
import { LogViewer, shouldShowLogViewer } from './core/dev/LogViewer'
import { logInfo } from './core/log'
import { useAppEnvironment } from './core/useAppEnvironment'
import { useSitePreferences } from './core/useSitePreferences'
import { finishedLessonCount, useSiteCourses } from './courses'
import {
  defaultResolveCourseName,
  movedAddress,
  NOT_HERE,
  parseSiteRoute,
  profileTabOf,
  type RouteState,
} from './frame/routeState'
import { registerPageFiles } from './frame/routePreload'
import { KeepAlivePane } from './frame/KeepAlivePane'
import { useKeptPages, type KeptPage } from './frame/keptPages'
import { useRouteEffects } from './frame/useRouteEffects'
import { usePageDepth } from './frame/usePageDepth'
import type { ProfileMenuModel } from './frame/ProfileMenu'
import { hasWindowToItself, Shell } from './shell/Shell'
import { useGo } from './shell/lessonDoor'
import { goBack, parentOf, useSitePlace, useUnderPlace, type NavigateOptions } from './shell/place'
import { siteCourseToLibraryCourse } from './library/libraryData'
import { LibraryPage } from './library/LibraryPage'
import { DevSemaSizes, SEMA_ON } from './semaSwitch'
import { NotHerePage } from './pages/Placeholders'
import { useDoings } from './search/useDoings'
import type { CatalogStatus } from './settings/AddPage'
import { notify } from './notice/notify'
import { WelcomeGate } from './welcome/WelcomeGate'
import { applyEntryAfterLoad, useWelcomeHold } from './welcome/welcomeStore'
import { OnboardingFlow } from './onboarding/OnboardingFlow'
import { stepOf } from './onboarding/flow'

import { lazyPage, preloadWhenIdle } from './lazyPage'
import { COMMUNITY } from './community/communityPath'
import { CREATE_ADDRESS, OPEN_TO_ALL } from './create/createPlace'
import { PageWait } from './ui/loading'
import { whenCalm } from './core/whenCalm'
import { keptMakes } from './create/makesKept'

// Pages off the first screen load in their own chunks, so the first paint
// carries only Home, Library and the frame. See lazyPage.ts. Every split page
// is listed for the tests; pagesToPreload says which are fetched when calm.
// Builders' States, on a Dev page only: a Beta or public build folds this to null and has none of it.
const DevStatePanel = import.meta.env.VITE_SYNTAX_DEV_HOME === '1' ? lazy(() => import('./core/dev/DevStatePanel')) : null
if (import.meta.env.VITE_SYNTAX_DEV_HOME === '1') void import('./core/dev/devCreatePresets')
// A state that shows a pop-up presses through to it once the page is up (devPresses.ts).
if (import.meta.env.VITE_SYNTAX_DEV_HOME === '1') void import('./core/dev/devPresses').then(mod => mod.runDevPresses())
const States = () =>
  DevStatePanel && hasDevHome() ? (
    <Suspense fallback={null}>
      <DevStatePanel />
    </Suspense>
  ) : null

const ProfilePage = lazyPage('Profile', () => import('./profile/ProfilePage').then(mod => mod.ProfilePage))
const MakerProfilePage = lazyPage('Profile', () => import('./profile/MakerProfilePage').then(mod => mod.MakerProfilePage))
const SettingsPage = lazyPage('Settings', () => import('./settings/tabs/SettingsPage').then(mod => mod.SettingsPage))
const WhatsNewPage = lazyPage("What's New", () => import('./whatsNew/WhatsNewPage').then(mod => mod.WhatsNewPage))
const CommunityPage = lazyPage('Community', () => import('./community/CommunityPage').then(mod => mod.CommunityPage))
const GetPage = lazyPage('Adding', () => import('./library/GetPage').then(mod => mod.GetPage))
const AddPage = lazyPage('Add', () => import('./settings/AddPage').then(mod => mod.AddPage))
const CourseRemakePage = lazyPage('Course', () => import('./pages/CourseRemakePage').then(mod => mod.CourseRemakePage))
const UiKitPage = lazyPage('UI kit', () => import('./core/dev/UiKitPage').then(mod => mod.UiKitPage))
const PopupsPage = lazyPage('Pop-ups', () => import('./core/dev/PopupsPage').then(mod => mod.PopupsPage))
const DevPlanetsPage = lazyPage('Planets', () => import('./pages/DevPlanetsPage').then(mod => mod.DevPlanetsPage))
const DevBarPage = lazyPage('The bar', () => import('./pages/DevBarPage').then(mod => mod.DevBarPage))
const CreateApp = lazyPage('Create', () => import('./create/CreateApp').then(mod => mod.CreateApp))
// Syntax Create's workspace is under the AGPL-3.0 and is mounted only here, through its index (DECISIONS N169).
const CreateWorkspace = lazyPage('Edit Course', () => import('./create/workspace').then(mod => mod.CreateWorkspace))
const ConnectPage = lazyPage('Connect', () => import('./connect/ConnectPage').then(mod => mod.ConnectPage))
const FlowDevPage = lazyPage('Every page', () => import('./create/flow/FlowDevPage').then(mod => mod.FlowDevPage))
const AiWindowDevPage = lazyPage('AI Window', () => import('./create/aiWindow/AiWindowDevPage').then(mod => mod.AiWindowDevPage))
const DevPartsPage = lazyPage('Questions', () => import('./pages/DevPartsPage').then(mod => mod.DevPartsPage))
const AskMakes = lazy(() => import('./create/useMakes'))
export const SPLIT_PAGES = [ProfilePage, SettingsPage, AddPage, CourseRemakePage, CreateApp, CommunityPage] as const

registerPageFiles({
  profile: [ProfilePage],
  maker: [MakerProfilePage],
  settings: [SettingsPage],
  community: [CommunityPage],
  add: [SettingsPage, AddPage],
  search: [AddPage],
  'whats-new': [WhatsNewPage],
  course: [CourseRemakePage],
  create: [CreateApp],
  'create-edit': [CreateWorkspace],
  get: [GetPage],
  connect: [ConnectPage],
})

/**
 * Only the primary sibling pages warm up calmly after boot; heavier secondary pages
 * (Create, Settings, Add, Course) preload on pointer hover or keyboard focus via routePreloadProps.
 */
function pagesToPreload() {
  return [CommunityPage, ProfilePage]
}

const MemoLibraryPage = memo(LibraryPage)
const MemoProfilePage = memo(ProfilePage)
const MemoCommunityPage = memo(CommunityPage)

export interface SiteAppProps {
  channelOverride?: SyntaxChannel
  routerHook?: BaseLocationHook
  startedWithoutExtensions?: boolean
  catalogStatusOverride?: CatalogStatus
  isOfflineOverride?: boolean
  preloadLibraryOnIdle?: boolean
}

function ErrorPreviewThrower(): null {
  throw new Error('Preview error: course manifest could not be parsed')
}

const rawBase = (import.meta.env.BASE_URL ?? '/').replace(/\/+$/, '')
const ROUTER_BASE = rawBase && rawBase !== '/' ? rawBase : undefined

function SiteAppInner({
  channelOverride,
  startedWithoutExtensions = false,
  catalogStatusOverride,
  isOfflineOverride,
  preloadLibraryOnIdle = import.meta.env.MODE !== 'test',
}: Omit<SiteAppProps, 'routerHook'>) {
  const [location, setLocation] = useLocation()
  const searchString = useSearch()
  const { account } = useAccountState()
  const auth = useAuthActions()
  const {
    courses: siteCourses,
    allKnown: allKnownCourses,
    waiting: libraryWaiting,
    refresh: refreshCourses,
  } = useSiteCourses()

  const installedCourses = useMemo(
    () => siteCourses.map(siteCourseToLibraryCourse),
    [siteCourses],
  )

  const {
    colorMode,
    resolvedTheme,
    setColorMode,
    prefs,
    showSema,
    patchPrefs,
    soundOn,
    updateSound,
    resetAllSettings,
  } = useSitePreferences(installedCourses.length)

  useEffect(() => preloadWhenIdle(pagesToPreload()), [])
  // Once on a device, in a quiet moment: which of its two pages Create opens on.
  const [asking, setAsking] = useState(false)
  const stopAsking = useCallback(() => setAsking(false), [])
  const signedIn = Boolean(account)
  useEffect(() => (signedIn && import.meta.env.MODE !== 'test' && keptMakes() === null ? whenCalm(() => setAsking(true)) : undefined), [signedIn])

  const channel = channelOverride ?? getChannel()
  const isOffline = useAppEnvironment(channel, isOfflineOverride)

  const resolveCourseName = useCallback(
    (courseId: string) => {
      const matched = allKnownCourses.find(item => item.id === courseId)
      return matched?.name ?? defaultResolveCourseName(courseId)
    },
    [allKnownCourses],
  )

  const isDevBuild = Boolean(import.meta.env.DEV || channel === 'dev')

  const parsedRoute = useMemo(
    () => parseSiteRoute(location, resolveCourseName, isDevBuild),
    [location, resolveCourseName, isDevBuild],
  )

  // The courses in this Library. Any other known course opens only as a preview of its course page,
  // which leads with "Add and start", never as a lesson.
  const libraryCourseIds = useMemo(() => new Set(siteCourses.map(course => course.id)), [siteCourses])

  const matchedRouteCourse = useMemo(() => {
    if (!parsedRoute.courseId) return null
    return allKnownCourses.find(item => item.id === parsedRoute.courseId) ?? null
  }, [allKnownCourses, parsedRoute.courseId])

  const route = useMemo(() => {
    if (!libraryWaiting && (parsedRoute.area === 'course' || parsedRoute.area === 'lesson') && !matchedRouteCourse) {
      return { ...NOT_HERE, cleanPath: parsedRoute.cleanPath }
    }
    if (parsedRoute.area === 'lesson' && matchedRouteCourse && !matchedRouteCourse.enabled) {
      return {
        ...parsedRoute,
        area: 'course' as const,
      }
    }
    return parsedRoute
  }, [parsedRoute, matchedRouteCourse, libraryWaiting])

  // The address of something taken out opens the nearest page still here.
  useLayoutEffect(() => {
    const moved = movedAddress(location)
    if (!moved) return
    logInfo('app', 'app.address_moved', 'Opened an address of something taken out of Syntax.', { from: location, to: moved })
    setLocation(moved, { replace: true })
  }, [location, setLocation])

  // What the page part of the shell shows: the address, or on the way Home the departed page and query frozen in place.
  const under = useUnderPlace()
  const leavingToHome = Boolean(under && route.cleanPath === '/')
  const page = leavingToHome ? parseSiteRoute(under!.path, resolveCourseName, isDevBuild) : route
  const pageSearch = leavingToHome ? under!.search : searchString

  useRouteEffects({
    route,
    channel,
    installedCourses,
    matchedRouteCourse,
  })

  const locationRef = useRef(location)
  locationRef.current = location

  const navigate = useCallback(
    (path: string, options?: NavigateOptions) => {
      // The memory router of the tests keeps the old question mark part unless it is told there is none.
      const target = path.includes('?') || !window.location.search ? path : `${path}?`
      if (target === locationRef.current) return
      // Another press can arrive before the router renders this location.
      locationRef.current = path.split('?')[0] || '/'
      setLocation(target, options)
    },
    [setLocation],
  )

  const travelling = useGo(navigate, route.cleanPath, allKnownCourses)
  // Signed out only Community is here; everywhere else is the sign-in screen, which nothing moves into.
  const go = account ? travelling : navigate
  const back = useCallback(() => goBack(() => go(parentOf(route.cleanPath), { replace: true })), [go, route.cleanPath])

  const pushNotice = useCallback((message: string, onUndo?: () => void, actionLabel?: string) => {
    notify(message, onUndo ? { action: { label: actionLabel ?? 'Undo', onPress: onUndo } } : {})
  }, [])

  // A notice carries at most one action (map section 2): "Undo", "Start" or "See it".
  const pushActionNotice = useCallback(
    (message: string, action?: { label: string; onPress: () => void }) => {
      if (action) pushNotice(message, action.onPress, action.label)
      else pushNotice(message)
    },
    [pushNotice],
  )

  const handleSignOut = useCallback(() => {
    void auth.signOut().then(done => {
      if (!done) pushNotice('Could not sign you out. Check your connection, then try again.')
    })
  }, [auth, pushNotice])

  const doings = useDoings({ soundOn, colorMode, resolvedTheme, isSignedIn: Boolean(account), updateSound, setColorMode, onSignOut: handleSignOut })

  // The menus count what Profile counts: finished lessons of the courses that are on.
  const learned = useMemo(() => {
    const onCourses = siteCourses.filter(course => course.enabled !== false)
    return { lessons: onCourses.reduce((sum, course) => sum + finishedLessonCount(course), 0) }
  }, [siteCourses])

  const siteMenu = useMemo(
    () => ({
      colorMode,
      onColorMode: setColorMode,
      soundOn,
      onSound: updateSound,
      showLogs: shouldShowLogViewer(channel),
      showStates: hasDevHome(),
    }),
    [colorMode, setColorMode, soundOn, updateSound, channel],
  )

  const profileMenu = useMemo<ProfileMenuModel>(() => {
    return {
      stats: learned,
      onSignOut: handleSignOut,
    }
  }, [learned, handleSignOut])

  const firstName = account
    ? account.firstName || account.displayName.trim().split(/\s+/)[0] || null
    : null

  const [showErrorPreview, setShowErrorPreview] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false
    return new URLSearchParams(window.location.search).get('errorPreview') === '1'
  })

  const handleRetryError = useCallback(() => {
    setShowErrorPreview(false)
  }, [])

  const inCommunity = COMMUNITY.parse(page.cleanPath) !== null
  const kept: KeptPage | null = page.cleanPath === '/library' ? 'library' : inCommunity ? 'community' : profileTabOf(page.cleanPath) ? 'profile' : null
  const mounted = useKeptPages(kept, preloadLibraryOnIdle && Boolean(account) && !hasWindowToItself(route))
  usePageDepth(kept, page.cleanPath, page.pageKey)

  // Community stands where it was left. Opened from elsewhere at another address it is built anew, so nobody sees the old one go.
  const [community, setCommunity] = useState({ path: inCommunity ? page.cleanPath : COMMUNITY.place('discover'), open: inCommunity, visit: 0 })
  if (community.open !== inCommunity || (inCommunity && community.path !== page.cleanPath)) {
    const path = inCommunity ? page.cleanPath : community.path
    setCommunity({ path, open: inCommunity, visit: community.visit + (!community.open && path !== community.path ? 1 : 0) })
  }

  const handleProfileNotice = useCallback(
    (msg: string) => {
      pushNotice(msg)
    },
    [pushNotice],
  )

  // Setting up an account, after signing up, or opened again from States: #/welcome, with ?step= for one screen.
  const welcomeStep = useMemo(() => {
    const qIdx = location.indexOf('?')
    const rawSearch = searchString || (qIdx >= 0 ? location.slice(qIdx + 1) : '')
    return stepOf(new URLSearchParams(rawSearch).get('step'))
  }, [searchString, location])

  if (route.cleanPath === '/welcome') {
    // Setting up an account is its own full-screen experience: no site bar, no tabs, nothing over it.
    return (
      <>
        <OnboardingFlow
          // A new address or step starts cleanly on the requested onboarding screen.
          key={welcomeStep ?? ''}
          initialStep={welcomeStep}
          showSema={showSema}
          onFinished={target => navigate(target)}
        />
        <States />
      </>
    )
  }

  if (isDevBuild && (route.cleanPath === '/dev/ai-window' || route.pageKey === 'dev-ai-window')) {
    return (
      <AiWindowDevPage
        initialTheme={colorMode === 'dark' ? 'dark' : 'light'}
        onChangeTheme={theme => setColorMode(theme)}
      />
    )
  }


  const routedContent = (
    <>
      {showErrorPreview && <ErrorPreviewThrower />}
      {mounted.library && (
        <KeepAlivePane
          tab="library"
          active={kept === 'library'}
        >
          <MemoLibraryPage
            onNavigate={go}
            onNotice={pushNotice}
          />
        </KeepAlivePane>
      )}

      {mounted.profile && (
        <KeepAlivePane
          tab="profile"
          active={kept === 'profile'}
        >
          <Suspense fallback={<PageWait />}>
            <MemoProfilePage
              prefs={prefs}
              onNavigate={go}
              onNotice={handleProfileNotice}
            />
          </Suspense>
        </KeepAlivePane>
      )}

      {mounted.community && (
        <KeepAlivePane tab="community" active={kept === 'community'}>
          <MemoCommunityPage key={community.visit} path={community.path} signedIn={Boolean(account)} onNavigate={go} onNotice={pushNotice} />
        </KeepAlivePane>
      )}

      {kept === null && page.cleanPath !== '/' && (
        <div
          key={page.pageKey}
        >
          <Suspense fallback={<PageWait />}>
            <Switch location={leavingToHome ? under!.path : undefined}>

              <Route path={/^\/(settings(\/(general|labs|about|courses|extensions))?|add)$/}>
                <SettingsPage
                  section={
                    page.settingsTab === 'courses' ||
                    page.settingsTab === 'labs' ||
                    page.settingsTab === 'about'
                      ? page.settingsTab
                      : 'general'
                  }
                  channel={channel}
                  colorMode={colorMode}
                  onChangeColorMode={setColorMode}
                  soundOn={soundOn}
                  onChangeSound={updateSound}
                  prefs={prefs}
                  onPatchPrefs={patchPrefs}
                  onResetAllSettings={resetAllSettings}
                  onNotice={pushNotice}
                  onNavigate={go}
                  addOpen={page.cleanPath === '/add'}
                  onAddOpen={open => go(open ? '/add' : '/settings/courses')}
                  addSheet={
                    <AddPage
                      catalogStatus={catalogStatusOverride ?? 'ready'}
                      isOffline={isOffline}
                      onRetryCatalog={refreshCourses}
                      onNavigate={go}
                      onNotice={pushActionNotice}
                    />
                  }
                />
              </Route>

              <Route path="/course/:courseId/*?">
                {() => {
                  // Until the account says what is in its Library, a course neither opens nor is called missing.
                  if (libraryWaiting) return <PageWait />
                  // An unknown lesson inside a known course opens the course page's own
                  // "Back to course" recovery state, not the generic Not here page.
                  if (!page.courseId || !matchedRouteCourse) {
                    return <NotHerePage path={page.cleanPath} onNavigate={go} />
                  }
                  return (
                    <CourseRemakePage
                      courseId={page.courseId}
                      lessonId={page.lessonId}
                      course={matchedRouteCourse}
                      onNavigate={go}
                      onBack={back}
                      onNotice={pushActionNotice}
                      inLibrary={libraryCourseIds.has(page.courseId)}
                      showSema={showSema}
                      soundOn={soundOn}
                      onSoundChange={next => {
                        const prev = soundOn
                        updateSound(next)
                        logInfo('settings', 'settings.sound_changed', `Sounds turned ${next ? 'on' : 'off'}.`, {
                          soundOn: next,
                          source: 'lesson',
                        })
                        pushNotice(next ? 'Sounds are on' : 'Sounds are off', () => updateSound(prev))
                      }}
                    />
                  )
                }}
              </Route>

              {isDevBuild && SEMA_ON && (
                <Route path="/dev/sema">
                  <DevSemaSizes colorMode={colorMode} onChangeColorMode={setColorMode} />
                </Route>
              )}
              {isDevBuild && (
                <Route path="/dev/ui">
                  <UiKitPage colorMode={colorMode} onChangeColorMode={setColorMode} />
                </Route>
              )}

              {isDevBuild && <Route path="/dev/popups"><PopupsPage /></Route>}
              {isDevBuild && (
                <Route path="/dev/planets">
                  <DevPlanetsPage />
                </Route>
              )}
              {isDevBuild && (
                <Route path="/dev/bar">
                  <DevBarPage />
                </Route>
              )}
              {isDevBuild && (
                <Route path="/dev/parts">
                  <DevPartsPage />
                </Route>
              )}
              {isDevBuild && (
                <Route path="/dev/flow">
                  <FlowDevPage />
                </Route>
              )}
              {isDevBuild && (
                <Route path="/dev/ai-window">
                  <AiWindowDevPage
                    initialTheme={colorMode === 'dark' ? 'dark' : 'light'}
                    onChangeTheme={theme => setColorMode(theme)}
                  />
                </Route>
              )}

              <Route path="/whats-new">
                <WhatsNewPage channel={channel} />
              </Route>

              <Route path="/get/:kind/:id">
                {params => (
                  <GetPage
                    kind={params.kind === 'bundle' ? 'bundle' : 'course'}
                    id={decodeURIComponent(params.id)}
                    onNavigate={go}
                  />
                )}
              </Route>

              <Route path={/^\/community(\/.*)?$/}>
                <CommunityPage path={page.cleanPath} signedIn={Boolean(account)} onNavigate={go} onNotice={pushNotice} />
              </Route>

              <Route path={CREATE_ADDRESS}>
                <CreateApp onNavigate={go} location={page.cleanPath} search={pageSearch} />
              </Route>
              <Route path="/create/edit/:id">
                {params => <CreateWorkspace key={params.id} courseId={decodeURIComponent(params.id)} onNavigate={go} />}
              </Route>
              <Route path="/connect">
                <ConnectPage />
              </Route>
              <Route path="/maker/:id">
                {params => <MakerProfilePage makerId={decodeURIComponent(params.id)} onNavigate={go} />}
              </Route>

              <Route>
                <NotHerePage path={page.cleanPath} onNavigate={go} />
              </Route>
            </Switch>
          </Suspense>
        </div>
      )}
    </>
  )

  return (
    <Shell
      route={route}
      account={account}
      firstName={firstName}
      channel={channel}
      menu={siteMenu}
      profileMenu={profileMenu}
      doings={doings}
      startedWithoutExtensions={startedWithoutExtensions}
      onNavigate={go}
      onBack={back}
      onRetryError={handleRetryError}
    >
      {routedContent}
      {asking && <Suspense fallback={null}><AskMakes onKnown={stopAsking} /></Suspense>}
      <States />
      <LogViewer channel={channel} />
    </Shell>
  )
}

export function SiteApp({
  channelOverride,
  routerHook,
  startedWithoutExtensions = false,
  catalogStatusOverride,
  isOfflineOverride,
  preloadLibraryOnIdle,
}: SiteAppProps) {
  const channel = channelOverride ?? getChannel()
  useState(() => {
    if (!routerHook) {
      // After the sign-in screen's fresh load, move to where it was going (welcomeStore).
      const entered = applyEntryAfterLoad()
      if (entered) logInfo('welcome', 'welcome.entered_after_load', 'Entered the site after sign-in.', { target: entered })
    }
    return null
  })
  // The first screen is drawn, under the start-up screen, which now goes.
  useEffect(() => void leaveBoot(), [])
  const accountState = useAccountState()
  const auth = useAuthActions()
  const welcomeHeld = useWelcomeHold()
  return (
      <Router hook={routerHook ?? useSitePlace} base={routerHook ? undefined : ROUTER_BASE}>
        {(welcomeHeld || !accountState.account) && refusedConnect() ? (
          // A refused AI sign-in needs no account to read: never make someone sign up to be told to go back.
          <Suspense fallback={null}>
            <main style={{ minHeight: "100dvh", display: "grid", placeItems: "center" }}>
              <ConnectPage />
            </main>
          </Suspense>
        ) : (
          <Entrance
            open={!welcomeHeld && Boolean(accountState.account)}
            gate={<SignedOutGateWithDevTools channel={channel} signIn={accountState.signIn} isClerkActive={auth.isClerkActive} />}
          >
            <SiteAppInner
              channelOverride={channelOverride}
              startedWithoutExtensions={startedWithoutExtensions}
              catalogStatusOverride={catalogStatusOverride}
              isOfflineOverride={isOfflineOverride}
              preloadLibraryOnIdle={preloadLibraryOnIdle}
            />
          </Entrance>
        )}
      </Router>
  )
}

/** Syntax with an account. Without one, Community, which anyone can look around in, and what Create is and how it is connected. */
function Entrance({ open, gate, children }: { open: boolean; gate: ReactNode; children: ReactNode }) {
  const [location] = useLocation()
  const search = useSearch()
  return open || COMMUNITY.parse(location) || (OPEN_TO_ALL.test(location) && !/(course|publish)=/.test(search)) ? children : gate
}

/** The connect screen was opened to say the AI app's request was refused (server/src/oauth.ts). */
const refusedConnect = () => window.location.pathname === '/connect' && new URLSearchParams(window.location.search).has('problem')

function SignedOutGateWithDevTools({
  channel,
  signIn,
  isClerkActive,
}: {
  channel: SyntaxChannel
  signIn: ReturnType<typeof useAccountState>['signIn']
  isClerkActive: boolean
}) {
  return (
    <>
      <WelcomeGate
        signIn={signIn}
        isClerkActive={isClerkActive}
      />
      <States />
      <LogViewer channel={channel} />
    </>
  )
}
