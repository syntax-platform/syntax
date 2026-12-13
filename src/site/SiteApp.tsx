import { withDoc } from './courses/fromDoc'
import { memo, startTransition, Suspense, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Route, Router, Switch, useLocation, useSearch, type BaseLocationHook, type BaseSearchHook } from 'wouter'
import { useHashLocation } from 'wouter/use-hash-location'
import { useSearch as useBrowserSearch } from 'wouter/use-browser-location'
import { ACCOUNT_LOCAL_JOINED_EVENT, useAuthActions } from './core/auth/clerkAuth'
import {
  isDemoActive,
  demoWasLeft,
  isDemoAvailable,
  leaveDemo,
  setAccountChannel,
  startDemo,
  useAccountState,
  type AccountMode,
} from './account/accountState'
import { SignInWindow } from './account/SignInWindow'
import { openSignInWindow, recoverSignInHistory, useFrozenSiteRoute } from './account/signInWindowStore'
import { CLOUD_SYNC_APPLIED_EVENT, markCloudSyncDirty } from './core/sync/clerkSync'
import { getChannel, getChannelLabel, logChannelStartup, type SyntaxChannel } from './core/channel'
import { AgentationHost } from './core/dev/AgentationHost'
import { shouldShowLogViewer } from './core/dev/LogViewer'
import { logError, logInfo, setLogChannel, setLogRoute } from './core/log'
import type { SiteSearchContext } from './components/SearchField'
import { lessonToFinishFirst } from './course/courseReading'
import { finishedLessonCount, recordCourseProgressOpened, useSiteCourses, type SiteCourse } from './courses'
import {
  DEFAULT_COURSE_ORIGIN,
  DEFAULT_SETTINGS_ORIGIN,
  defaultResolveCourseName,
  nextCourseOrigin,
  nextSettingsOrigin,
  settingsOriginWithoutTab,
  parseSiteRoute,
  type CourseOrigin,
  type PhoneTab,
  type SettingsOrigin,
} from './frame/routeState'
import { KeepAlivePane } from './frame/KeepAlivePane'
import { whenCalm } from './core/whenCalm'
import { SiteFrame } from './frame/SiteFrame'
import { profileSummary, type ProfileMenuModel } from './frame/ProfileMenu'
import { getDevHomePreviewFixture } from './home/homeFixtures'
import { HomePage, type HomeStateFixture } from './home/HomePage'
import { siteCourseToLibraryCourse } from './library/libraryData'
import { LibraryPage } from './library/LibraryPage'
import { CourseLoading } from './pages/CourseLoading'
import { SemaLookProvider } from './sema/semaLook'
import { NotHerePage } from './pages/Placeholders'
import {
  downloadSyntaxBackup,
  recordRecentSearch,
  useSearchIndex,
} from './search/searchData'
import type { SearchCatalogStatus, SearchSettingAction } from './search/searchModel'
import { notify } from './notice/notify'
import { isOnboardingDone, type OnboardingState } from './onboarding/onboardingModel'
import {
  DEFAULT_COLOR_MODE,
  DEFAULT_SITE_PREFS,
  DEFAULT_SOUND_ON,
  loadSitePrefs,
  readSoundPreference,
  saveSitePrefs,
  writeSoundPreference,
  type SitePrefs,
} from './settings/settingsModel'
import { readColorModePreference, useColorMode } from './core/theme/colorMode'
import { WelcomePage } from './welcome/WelcomePage'
import {
  decideRootScreen,
  markHasHadCourse,
  readHasEverHadCourse,
} from './welcome/welcomeRule'
import { rememberCreateReturn } from './create/returnPath'

import { lazyPage, preloadWhenIdle } from './lazyPage'
import { CreateSheetHost } from './create/CreateSheetHost'
import { registerOfflineShell } from './core/offline/registerSw'
import { LoadingBlock } from './ui/state'

// Pages off the first screen load in their own chunks and are fetched while
// the browser is idle, so the first paint carries only Home, Library and the
// frame. See lazyPage.ts.
const ProfilePage = lazyPage('Profile', () => import('./profile/ProfilePage').then(mod => mod.ProfilePage))
const SettingsPage = lazyPage('Settings', () => import('./settings/SettingsPage').then(mod => mod.SettingsPage))
const ExtensionsPage = lazyPage('Courses and Tools', () => import('./settings/ExtensionsPage').then(mod => mod.ExtensionsPage))
const AddPage = lazyPage('Add', () => import('./settings/AddPage').then(mod => mod.AddPage))
const CourseRemakePage = lazyPage(
  'Course',
  () => import('./pages/CourseRemakePage').then(mod => mod.CourseRemakePage),
  CourseLoading,
)
const DevSemaPage = lazyPage('Sema sizes', () => import('./pages/DevSemaPage').then(mod => mod.DevSemaPage))
const UiKitPage = lazyPage('UI kit', () => import('./core/dev/UiKitPage').then(mod => mod.UiKitPage))
const DevPlanetsPage = lazyPage('Planets', () => import('./pages/DevPlanetsPage').then(mod => mod.DevPlanetsPage))
const CreateApp = lazyPage('Create', () => import('./create/CreateApp').then(mod => mod.CreateApp))
const FlowDevPage = lazyPage('Every page', () => import('./create/flow/FlowDevPage').then(mod => mod.FlowDevPage))
const DevPartsPage = lazyPage('Questions', () => import('./pages/DevPartsPage').then(mod => mod.DevPartsPage))
export const SPLIT_PAGES = [ProfilePage, SettingsPage, ExtensionsPage, AddPage, CourseRemakePage, CreateApp] as const

const MemoHomePage = memo(HomePage)
const MemoLibraryPage = memo(LibraryPage)
// TRIAL ONLY: Classes are not built yet, so the Library's two places for them are shown with stand-ins.
// ?libraryPreview=from-classes shows the Library as opened from Classes.
const trialFromClasses = new URLSearchParams(window.location.search).get('libraryPreview') === 'from-classes'
const trialAddClasses = trialFromClasses ? undefined : () => void notify('Adding classes is still being designed.', { id: 'trial-classes' })
const trialBackToClasses = trialFromClasses ? () => void notify('This goes back to Classes.', { id: 'trial-classes' }) : undefined
const MemoProfilePage = memo(ProfilePage)

export interface SiteAppProps {
  channelOverride?: SyntaxChannel
  routerHook?: BaseLocationHook
  startedWithoutExtensions?: boolean
  homeFixture?: HomeStateFixture
  catalogStatusOverride?: SearchCatalogStatus
  isOfflineOverride?: boolean
  samplesOverride?: boolean
  preloadLibraryOnIdle?: boolean
}

function ErrorPreviewThrower(): null {
  throw new Error('Preview error: course manifest could not be parsed')
}

function RouteLoadingFallback() {
  return (
    <div
      className="sx-page-loading"
      role="status"
      aria-busy="true"
      aria-label="Loading page"
      data-testid="page-loading"
    >
      <LoadingBlock height={36} width="32%" label="Loading title" />
      <LoadingBlock height={180} label="Loading content" />
    </div>
  )
}

const useSiteHashLocation: BaseLocationHook = () => {
  const [hashLocation, setLocation] = useHashLocation()
  const frozen = useFrozenSiteRoute()
  const rawLocation = frozen ?? hashLocation
  const qIdx = rawLocation.indexOf('?')
  const cleanLocation = qIdx >= 0 ? rawLocation.slice(0, qIdx) || '/' : rawLocation
  return [cleanLocation, setLocation]
}

const useSiteHashSearch: BaseSearchHook = () => {
  const browserSearch = useBrowserSearch()
  const [hashLocation] = useHashLocation()
  const frozen = useFrozenSiteRoute()
  const rawHash = frozen ?? hashLocation
  if (browserSearch) return browserSearch
  const qIdx = rawHash.indexOf('?')
  return qIdx >= 0 ? rawHash.slice(qIdx + 1) : ''
}

function SiteAppInner({
  channelOverride,
  startedWithoutExtensions = false,
  homeFixture,
  catalogStatusOverride,
  isOfflineOverride,
  samplesOverride,
  preloadLibraryOnIdle = import.meta.env.MODE !== 'test',
}: Omit<SiteAppProps, 'routerHook'>) {
  const [location, setLocation] = useLocation()
  const searchString = useSearch()
  const channelForDemo = channelOverride ?? getChannel()
  // The old preview link ?homePreview=forty-samples now signs in to the demo
  // account (Dev only), before the first paint, then leaves the URL.
  useState(() => {
    setAccountChannel(channelForDemo)
    if (typeof window === 'undefined' || !isDemoAvailable(channelForDemo)) return null
    const params = new URLSearchParams(window.location.search)
    if (params.get('homePreview') !== 'forty-samples') {
      // Owner, 2026-12-09: the Dev site opens in the demo so there is data to
      // see and test, until the person leaves the demo themselves. Tests start
      // clean, so this is off under the test runner.
      if (import.meta.env.MODE !== 'test' && !isDemoActive() && !demoWasLeft()) startDemo('dev-default')
      return null
    }
    if (!isDemoActive()) startDemo('link')
    params.delete('homePreview')
    const rest = params.toString()
    try {
      window.history.replaceState(
        window.history.state,
        '',
        `${window.location.pathname}${rest ? `?${rest}` : ''}${window.location.hash}`,
      )
    } catch {
      // Some embeds refuse history changes; the demo still runs.
    }
    return null
  })
  useEffect(() => {
    setAccountChannel(channelForDemo)
  }, [channelForDemo])
  const accountState = useAccountState()
  const account = accountState.account
  // A test's samplesOverride={true} stands in for the demo account.
  const accountMode: AccountMode =
    samplesOverride === true && accountState.mode === 'signed-out' ? 'demo' : accountState.mode
  const auth = useAuthActions()
  const { preference: colorMode, resolved: resolvedTheme, setPreference: setColorModeRaw } =
    useColorMode()
  const setColorMode = useCallback(
    (next: Parameters<typeof setColorModeRaw>[0]) => {
      setColorModeRaw(next)
      markCloudSyncDirty()
    },
    [setColorModeRaw],
  )
  const {
    courses: siteCourses,
    available: availableSiteCourses,
    allKnown: allKnownCourses,
    refresh: refreshCourses,
  } = useSiteCourses({ samples: samplesOverride })

  const installedCourses = useMemo(
    () => siteCourses.map(siteCourseToLibraryCourse),
    [siteCourses],
  )

  const [prefs, setPrefs] = useState<SitePrefs>(loadSitePrefs)
  const prefsRef = useRef<SitePrefs>(prefs)
  prefsRef.current = prefs

  useEffect(() => preloadWhenIdle(SPLIT_PAGES), [])
  const [soundOn, setSoundOn] = useState<boolean>(readSoundPreference)
  const [searchValue, setSearchValue] = useState('')
  const [globalSearchSignal, setGlobalSearchSignal] = useState(0)
  const [librarySearchAction, setLibrarySearchAction] = useState<{
    kind: 'enter' | 'down'
    seq: number
  } | null>(null)
  const [settingsOrigin, setSettingsOrigin] = useState<SettingsOrigin>(DEFAULT_SETTINGS_ORIGIN)
  const [courseOrigin, setCourseOrigin] = useState<CourseOrigin>(DEFAULT_COURSE_ORIGIN)
  const [openedLessonFromCourse, setOpenedLessonFromCourse] = useState(false)
  const [hasEverHadCourse, setHasEverHadCourse] = useState<boolean>(readHasEverHadCourse)
  const [browserOffline, setBrowserOffline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine === false : false,
  )

  const channel = channelOverride ?? getChannel()
  const isOffline = isOfflineOverride ?? browserOffline

  const resolvedHomeFixture = useMemo(() => {
    if (homeFixture) return homeFixture
    if ((import.meta.env.DEV || channel === 'dev') && typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search)
      return getDevHomePreviewFixture(params.get('homePreview'))
    }
    return undefined
  }, [homeFixture, channel])

  const effectiveKnownCourses = useMemo<SiteCourse[]>(() => {
    if (!resolvedHomeFixture) return allKnownCourses
    const byId = new Map<string, SiteCourse>()
    for (const c of allKnownCourses) byId.set(c.id, c)
    const fixtureItems = [
      ...(Array.isArray(resolvedHomeFixture.courses) ? resolvedHomeFixture.courses : []),
      ...(Array.isArray(resolvedHomeFixture.tryNext) ? resolvedHomeFixture.tryNext : []),
    ]
    for (const item of fixtureItems) {
      if (byId.has(item.id)) continue
      byId.set(item.id, withDoc({
        id: item.id,
        name: item.name,
        subject: item.subject ?? null,
        author: 'Syntax',
        quietLine: '',
        cover: {
          hue: item.hue,
          art: item.art,
          description: item.name,
        },
        lessons: [
          {
            id: item.nextLessonId,
            name: item.nextLessonTitle,
          },
        ],
        progress: {
          completedLessonIds: [],
          lastOpenedLessonId: item.hasOpenedLesson ? item.nextLessonId : null,
          lastOpenedAt: item.lastOpenedAt || null,
          finishedAt: null,
        },
        addedAt: item.installedAt,
        enabled: !item.disabled,
        isSample: true,
        needsConnection: Boolean(item.needsConnection),
      }))
    }
    return Array.from(byId.values())
  }, [allKnownCourses, resolvedHomeFixture])

  useEffect(() => {
    setLogChannel(channel)
    return () => setLogChannel(null)
  }, [channel])

  const initialDemoUrlRef = useRef<{ search: string; hash: string } | null>(null)
  if (initialDemoUrlRef.current === null && typeof window !== 'undefined') {
    initialDemoUrlRef.current = {
      search: window.location.search,
      hash: window.location.hash,
    }
  }

  useEffect(() => {
    logChannelStartup()
    void registerOfflineShell()
  }, [])

  useEffect(() => {
    const onWindowError = (event: ErrorEvent) => {
      logError('app', 'app.window_error', event.message || 'Unhandled window error.', {
        filename: event.filename,
        lineno: event.lineno,
        colno: event.colno,
      })
    }
    const onUnhandledRejection = (event: PromiseRejectionEvent) => {
      const reason =
        event.reason instanceof Error
          ? event.reason.message
          : typeof event.reason === 'string'
            ? event.reason
            : 'Unhandled promise rejection'
      logError('app', 'app.unhandled_rejection', reason)
    }
    window.addEventListener('error', onWindowError)
    window.addEventListener('unhandledrejection', onUnhandledRejection)
    return () => {
      window.removeEventListener('error', onWindowError)
      window.removeEventListener('unhandledrejection', onUnhandledRejection)
    }
  }, [])

  useEffect(() => {
    if (channel === 'stable') return
    const url = initialDemoUrlRef.current
    if (!url || !/[?&]mods=/.test(`${url.search}${url.hash}`)) return
    let cancelled = false
    let cleanup: (() => void) | undefined
    void import('./slots/demoMods').then(mod => {
      if (!cancelled) {
        cleanup = mod.installDevDemoMods(channel, url)
      }
    })
    return () => {
      cancelled = true
      cleanup?.()
    }
  }, [channel])

  useEffect(() => {
    const onOffline = () => setBrowserOffline(true)
    const onOnline = () => setBrowserOffline(false)
    window.addEventListener('offline', onOffline)
    window.addEventListener('online', onOnline)
    return () => {
      window.removeEventListener('offline', onOffline)
      window.removeEventListener('online', onOnline)
    }
  }, [])

  useEffect(() => {
    const onCloudApplied = () => {
      setPrefs(loadSitePrefs())
      setSoundOn(readSoundPreference())
      setColorModeRaw(readColorModePreference())
      setHasEverHadCourse(readHasEverHadCourse())
    }
    window.addEventListener(CLOUD_SYNC_APPLIED_EVENT, onCloudApplied)
    return () => window.removeEventListener(CLOUD_SYNC_APPLIED_EVENT, onCloudApplied)
  }, [setColorModeRaw])

  useEffect(() => {
    saveSitePrefs(prefs)
  }, [prefs])

  useEffect(() => {
    if (installedCourses.length > 0 && !hasEverHadCourse) {
      markHasHadCourse()
      setHasEverHadCourse(true)
    }
  }, [installedCourses.length, hasEverHadCourse])

  // Normalize hash-embedded query strings (for example #/library?show=...)
  useEffect(() => {
    const checkHashRoutes = () => {
      const rawHash = window.location.hash.replace(/^#\/?/, '')
      const qIdx = rawHash.indexOf('?')
      if (qIdx >= 0) {
        const pathPart = '/' + rawHash.slice(0, qIdx).replace(/^\/+/, '')
        const queryPart = rawHash.slice(qIdx + 1)
        if (queryPart.length > 0) {
          setLocation(`${pathPart}?${queryPart}`, { replace: true })
        }
      }
    }
    checkHashRoutes()
    window.addEventListener('hashchange', checkHashRoutes)
    return () => window.removeEventListener('hashchange', checkHashRoutes)
  }, [setLocation])

  const resolveCourseName = useCallback(
    (courseId: string) => {
      const matched = effectiveKnownCourses.find(item => item.id === courseId)
      return matched?.name ?? defaultResolveCourseName(courseId)
    },
    [effectiveKnownCourses],
  )

  const isDevBuild = Boolean(import.meta.env.DEV || channel === 'dev')

  const parsedRoute = useMemo(
    () => parseSiteRoute(location, resolveCourseName, isDevBuild),
    [location, resolveCourseName, isDevBuild],
  )

  // Courses on the list that this device does not have yet: their Course page leads with
  // "Add and start" (map journey 3). Home's "Try next" fixtures count as not yet added.
  const availableRouteCourseIds = useMemo(() => {
    const owned = new Set(siteCourses.map(course => course.id))
    const ids = new Set(availableSiteCourses.map(course => course.id))
    const tryNext = resolvedHomeFixture?.tryNext
    if (Array.isArray(tryNext)) {
      for (const item of tryNext) if (!owned.has(item.id)) ids.add(item.id)
    }
    return ids
  }, [siteCourses, availableSiteCourses, resolvedHomeFixture])

  const matchedRouteCourse = useMemo(() => {
    if (!parsedRoute.courseId) return null
    return effectiveKnownCourses.find(item => item.id === parsedRoute.courseId) ?? null
  }, [effectiveKnownCourses, parsedRoute.courseId])

  const matchedRouteLesson = useMemo(() => {
    if (!matchedRouteCourse || !parsedRoute.lessonId) return null
    return matchedRouteCourse.lessons.find(item => item.id === parsedRoute.lessonId) ?? null
  }, [matchedRouteCourse, parsedRoute.lessonId])

  const route = useMemo(() => {
    if (parsedRoute.area === 'course' && !matchedRouteCourse) {
      return {
        ...parsedRoute,
        area: 'main' as const,
        pageKey: 'not-here',
        screenTitle: 'Not here',
        phoneTab: 'home' as const,
        courseId: null,
        courseName: null,
        lessonId: null,
        isNotHere: true,
        showSearchInPhoneTop: false,
      }
    }
    if (parsedRoute.area === 'lesson' && !matchedRouteCourse) {
      return {
        ...parsedRoute,
        area: 'main' as const,
        pageKey: 'not-here',
        screenTitle: 'Not here',
        phoneTab: 'home' as const,
        courseId: null,
        courseName: null,
        lessonId: null,
        isNotHere: true,
        showSearchInPhoneTop: false,
      }
    }
    if (parsedRoute.area === 'lesson' && matchedRouteCourse && !matchedRouteCourse.enabled) {
      return {
        ...parsedRoute,
        area: 'course' as const,
      }
    }
    return parsedRoute
  }, [parsedRoute, matchedRouteCourse, matchedRouteLesson])

  const searchIndex = useSearchIndex({
    installedCourses,
    catalogStatus: catalogStatusOverride ?? 'ready',
    isOffline,
    soundOn,
    colorMode,
    resolvedTheme,
    isSignedIn: Boolean(account),
    samplesOverride,
  })

  const installedCoursesRef = useRef(installedCourses)
  installedCoursesRef.current = installedCourses
  const lessonsRef = useRef(searchIndex.lessons)
  lessonsRef.current = searchIndex.lessons
  const lastRecordedRouteRef = useRef<string | null>(null)

  useEffect(() => {
    setLogRoute(route.cleanPath)
    startTransition(() => {
      setSettingsOrigin(prev => nextSettingsOrigin(prev, route))
      setCourseOrigin(prev => nextCourseOrigin(prev, route, searchString))
    })
    if (lastRecordedRouteRef.current === route.cleanPath) return
    const prevRecorded = lastRecordedRouteRef.current
    lastRecordedRouteRef.current = route.cleanPath
    if (route.area === 'lesson') {
      setOpenedLessonFromCourse(Boolean(prevRecorded && prevRecorded.startsWith('/course/') && !prevRecorded.includes('/lesson/')))
    } else {
      setOpenedLessonFromCourse(false)
    }
    if ((route.area === 'course' || route.area === 'lesson') && route.courseId) {
      const matchedCourse = installedCoursesRef.current.find(c => c.id === route.courseId)
      if (matchedCourse && !matchedCourse.disabled) {
        if (route.area === 'lesson' && route.lessonId) {
          const matchedLesson = lessonsRef.current.find(
            l => l.courseId === route.courseId && l.id === route.lessonId,
          )
          // A locked lesson's address only says it is locked: opening it must not count as being in it.
          const locked = matchedRouteCourse && lessonToFinishFirst(matchedRouteCourse, route.lessonId)
          if (matchedLesson && !locked) {
            recordCourseProgressOpened(route.courseId, route.lessonId)
            recordRecentSearch({
              id: `lesson:${matchedLesson.courseId}:${matchedLesson.id}`,
              kind: 'lesson',
              title: matchedLesson.title,
              meta: `Lesson in ${matchedLesson.courseName}`,
              path: matchedLesson.path,
              hue: matchedCourse.hue ?? 'blue',
              art: matchedCourse.art ?? 'slope',
            })
          }
        } else if (route.area === 'course') {
          recordCourseProgressOpened(route.courseId)
          recordRecentSearch({
            id: route.courseId,
            kind: 'course',
            title: matchedCourse.name,
            meta: 'Course',
            path: `/course/${encodeURIComponent(route.courseId)}`,
            hue: matchedCourse.hue ?? 'blue',
            art: matchedCourse.art ?? 'slope',
          })
        }
      }
    }
  }, [route, searchString])

  // Clear search text when leaving routes (preserve Library search only when opening a course and returning)
  const prevCleanPathRef = useRef(route.cleanPath)
  useEffect(() => {
    const prev = prevCleanPathRef.current
    if (prev !== route.cleanPath) {
      logInfo('navigation', 'navigation.route_changed', `Navigated to ${route.cleanPath}.`, {
        from: prev,
        to: route.cleanPath,
        area: route.area,
        screenTitle: route.screenTitle,
      })
      const keepLibrarySearch =
        (prev === '/library' && route.cleanPath.startsWith('/course/')) ||
        (prev.startsWith('/course/') && route.cleanPath.startsWith('/course/')) ||
        (prev.startsWith('/course/') && route.cleanPath === '/library')
      if (!keepLibrarySearch) {
        setSearchValue('')
      }
      prevCleanPathRef.current = route.cleanPath
    }
  }, [route.cleanPath, route.area, route.screenTitle])

  useEffect(() => {
    if (!route.cleanPath.startsWith('/create')) {
      rememberCreateReturn(route.cleanPath, route.screenTitle)
    }
  }, [route.cleanPath, route.screenTitle])

  // Sync document title with current screen and channel
  useEffect(() => {
    const channelBadge = getChannelLabel(channel)
    const baseTitle =
      route.cleanPath === '/' || route.cleanPath === '/welcome'
        ? 'Syntax'
        : `${route.screenTitle} · Syntax`
    document.title = channelBadge ? `${baseTitle} (${channelBadge})` : baseTitle
  }, [route, channel])

  const locationRef = useRef(location)
  locationRef.current = location

  const navigate = useCallback(
    (path: string) => {
      const hasQuery = path.includes('?')
      const target =
        !hasQuery && typeof window !== 'undefined' && window.location.search
          ? `${path}?`
          : path
      if (target !== locationRef.current || (typeof window !== 'undefined' && window.location.search && !hasQuery)) {
        // Another tab press can arrive before the router renders this location.
        locationRef.current = path.split('?')[0] || '/'
        setLocation(target)
      }
    },
    [setLocation],
  )

  const handleSettingsEntryWithoutTab = useCallback(() => {
    setSettingsOrigin(settingsOriginWithoutTab)
  }, [])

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

  const updateSound = useCallback((next: boolean) => {
    writeSoundPreference(next)
    setSoundOn(next)
    markCloudSyncDirty()
  }, [])

  useState(() => {
    recoverSignInHistory()
    return null
  })

  const handleOpenSignIn = useCallback(() => {
    openSignInWindow('sign-in', 'profile')
  }, [])

  const handleLeaveDemo = useCallback(() => {
    leaveDemo('menu')
    pushNotice('Left the demo. Your own progress is back.')
  }, [pushNotice])

  const handleSignOut = useCallback(() => {
    if (accountState.mode === 'demo') {
      handleLeaveDemo()
      return
    }
    void auth.signOut()
    pushNotice('Signed out. Your progress stays on this device.')
  }, [accountState.mode, auth, pushNotice, handleLeaveDemo])

  // Signing in while this device had progress of its own: say where it went.
  useEffect(() => {
    const onJoined = () => notify('Your progress on this device is now in your account.', { tone: 'success' })
    window.addEventListener(ACCOUNT_LOCAL_JOINED_EVENT, onJoined)
    return () => window.removeEventListener(ACCOUNT_LOCAL_JOINED_EVENT, onJoined)
  }, [pushNotice])

  const handleCourseBack = useCallback(() => {
    navigate(courseOrigin.path)
  }, [courseOrigin.path, navigate])

  const handleSearchSettingAction = useCallback(
    (action: SearchSettingAction) => {
      if (action === 'toggle-sound') {
        const prev = soundOn
        const next = !prev
        updateSound(next)
        logInfo('settings', 'settings.sound_changed', `Sounds turned ${next ? 'on' : 'off'}.`, {
          soundOn: next,
          source: 'search',
        })
        pushNotice(next ? 'Sounds are on' : 'Sounds are off', () => updateSound(prev))
        return
      }
      if (action === 'set-dark') {
        const prev = colorMode
        setColorMode('dark')
        logInfo('settings', 'settings.color_mode_changed', 'Color mode changed to dark.', {
          colorMode: 'dark',
          source: 'search',
        })
        pushNotice('Dark mode is on', () => setColorMode(prev))
        return
      }
      if (action === 'set-light') {
        const prev = colorMode
        setColorMode('light')
        logInfo('settings', 'settings.color_mode_changed', 'Color mode changed to light.', {
          colorMode: 'light',
          source: 'search',
        })
        pushNotice('Light mode is on', () => setColorMode(prev))
        return
      }
      if (action === 'set-system') {
        const prev = colorMode
        setColorMode('system')
        logInfo('settings', 'settings.color_mode_changed', 'Color mode changed to system.', {
          colorMode: 'system',
          source: 'search',
        })
        pushNotice("Matching the device's color mode", () => setColorMode(prev))
        return
      }
      if (action === 'open-settings') {
        navigate('/settings')
        return
      }
      if (action === 'open-extensions') {
        navigate('/settings/extensions')
        return
      }
      if (action === 'open-add') {
        navigate('/add')
        return
      }
      if (action === 'sign-in') {
        handleOpenSignIn()
        return
      }
      if (action === 'sign-out') {
        handleSignOut()
        return
      }
      if (action === 'download-backup') {
        if (downloadSyntaxBackup()) {
          notify('Backup downloaded', { tone: 'success' })
        }
      }
    },
    [soundOn, colorMode, updateSound, setColorMode, pushNotice, navigate, handleOpenSignIn, handleSignOut],
  )

  const searchContext = useMemo<SiteSearchContext>(
    () => ({
      routePath: route.cleanPath,
      index: searchIndex,
      soundOn,
      onSettingAction: handleSearchSettingAction,
      onRecordRecent: recordRecentSearch,
    }),
    [route.cleanPath, searchIndex, soundOn, handleSearchSettingAction],
  )

  const handleSearchAllOfSyntax = useCallback(() => {
    setGlobalSearchSignal(s => s + 1)
  }, [])

  const handleLibrarySearchKey = useCallback((kind: 'enter' | 'down') => {
    setLibrarySearchAction(prev => ({ kind, seq: (prev?.seq ?? 0) + 1 }))
  }, [])

  const patchPrefs = useCallback((patch: Partial<SitePrefs>) => {
    setPrefs(prev => ({ ...prev, ...patch }))
    markCloudSyncDirty()
  }, [])

  const updateOnboarding = useCallback((next: OnboardingState): boolean => {
    const merged: SitePrefs = { ...prefsRef.current, onboarding: next }
    prefsRef.current = merged
    setPrefs(merged)
    const saved = saveSitePrefs(merged)
    markCloudSyncDirty()
    return saved
  }, [])

  const siteMenu = useMemo(
    () => ({
      colorMode,
      onColorMode: setColorMode,
      soundOn,
      onSound: updateSound,
      showSema: prefs.showSema,
      onShowSema: (on: boolean) => patchPrefs({ showSema: on }),
      showLogs: shouldShowLogViewer(channel),
    }),
    [colorMode, setColorMode, soundOn, updateSound, prefs.showSema, patchPrefs, channel],
  )

  // The profile dropdown (D1): its summary counts what Profile counts, finished lessons of the courses that are on.
  const profileMenu = useMemo<ProfileMenuModel>(() => {
    const onCourses = siteCourses.filter(course => course.enabled !== false)
    const lessons = onCourses.reduce((sum, course) => sum + finishedLessonCount(course), 0)
    return {
      summary: profileSummary(lessons, onCourses.length),
      stats: { lessons, courses: onCourses.length },
      semaShape: prefs.semaShape,
      semaTail: prefs.semaTail,
      semaExpression: prefs.semaExpression,
      onSignOut: handleSignOut,
    }
  }, [siteCourses, prefs.semaShape, prefs.semaTail, prefs.semaExpression, handleSignOut])

  const resetAllSettings = useCallback(() => {
    setColorMode(DEFAULT_COLOR_MODE)
    updateSound(DEFAULT_SOUND_ON)
    setPrefs(prev => ({ ...DEFAULT_SITE_PREFS, onboarding: prev.onboarding }))
    markCloudSyncDirty()
  }, [setColorMode, updateSound])

  const firstName = account
    ? account.firstName || account.displayName.trim().split(/\s+/)[0] || null
    : null
  const logoTargetPath = prefs.logoClickTarget === 'library' ? '/library' : '/'
  const rootScreen = decideRootScreen({
    courseCount: installedCourses.length,
    hasEverHadCourse,
    onboardingDone: isOnboardingDone(prefs.onboarding),
  })
  const showWelcomeAtRoot = !resolvedHomeFixture && rootScreen === 'welcome'
  const isWelcomeScreen =
    route.cleanPath === '/welcome' || (route.cleanPath === '/' && showWelcomeAtRoot)
  const firstPageKeyRef = useRef(route.pageKey)
  const seenAgainFromSettings = useMemo(() => {
    const clean = searchString.startsWith('?') ? searchString.slice(1) : searchString
    return new URLSearchParams(clean).get('from') === 'settings'
  }, [searchString])

  const [showErrorPreview, setShowErrorPreview] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false
    return new URLSearchParams(window.location.search).get('errorPreview') === '1'
  })

  const handleRetryError = useCallback(() => {
    setShowErrorPreview(false)
  }, [])

  const activeKeepAliveTab: PhoneTab | null =
    route.cleanPath === '/' && !showWelcomeAtRoot
      ? 'home'
      : route.cleanPath === '/library'
        ? 'library'
        : route.cleanPath === '/profile'
          ? 'profile'
          : null

  const [mountedTabs, setMountedTabs] = useState<Readonly<Record<PhoneTab, boolean>>>(() => ({
    home: activeKeepAliveTab === 'home',
    library: activeKeepAliveTab === 'library',
    profile: activeKeepAliveTab === 'profile',
  }))

  // Mark a keep-alive tab as mounted once visited so it stays mounted when hidden.
  useEffect(() => {
    if (!activeKeepAliveTab) return
    setMountedTabs(prev =>
      prev[activeKeepAliveTab] ? prev : { ...prev, [activeKeepAliveTab]: true },
    )
  }, [activeKeepAliveTab])

  // Pre-mount the other Dock tabs hidden while the page is calm, one at a
  // time (Library, then Profile), so the first switch to each is a style change
  // rather than a mount. The mount runs as a transition, so React builds the
  // page in small slices between frames instead of one long blocking task.
  const nextTabToPremount: PhoneTab | null = !mountedTabs.library
    ? 'library'
    : !mountedTabs.profile
      ? 'profile'
      : null
  useEffect(() => {
    if (!preloadLibraryOnIdle || activeKeepAliveTab === null || nextTabToPremount === null) return
    const tab = nextTabToPremount
    let cancelled = false
    const mount = () => {
      if (cancelled) return
      startTransition(() => {
        setMountedTabs(prev => (prev[tab] ? prev : { ...prev, [tab]: true }))
      })
    }
    // Profile lives in its own chunk: fetch it first so the hidden mount
    // renders the real page, not a loading frame.
    const mountTab = () => {
      if (tab === 'profile') void ProfilePage.preload().then(mount)
      else mount()
    }
    // The mount's commit cannot be split, so it waits for a calm moment and
    // never lands in the middle of a scroll.
    const cancelCalm = whenCalm(mountTab)
    return () => {
      cancelled = true
      cancelCalm()
    }
  }, [preloadLibraryOnIdle, activeKeepAliveTab, nextTabToPremount])

  // Per-tab scroll memory for Home, Library and Profile.
  // Track current scrollY in a passive listener so tab switches never force a
  // synchronous layout read (window.scrollY) right after KeepAlivePane toggles
  // content-visibility in useLayoutEffect (C60).
  const scrollByTabRef = useRef<Record<PhoneTab, number>>({
    home: 0,
    library: 0,
    profile: 0,
  })
  const lastScrollYRef = useRef<number>(0)
  const activeKeepAliveTabRef = useRef<PhoneTab | null>(activeKeepAliveTab)
  activeKeepAliveTabRef.current = activeKeepAliveTab
  const prevKeepAliveTabRef = useRef<PhoneTab | null>(activeKeepAliveTab)
  const prevRoutePageKeyRef = useRef<string>(route.pageKey)

  useEffect(() => {
    const onScroll = () => {
      const y = window.scrollY
      lastScrollYRef.current = y
      const currentTab = activeKeepAliveTabRef.current
      if (currentTab) {
        scrollByTabRef.current[currentTab] = y
      }
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  useLayoutEffect(() => {
    const prevTab = prevKeepAliveTabRef.current
    const prevKey = prevRoutePageKeyRef.current
    if (prevKey === route.pageKey) return

    if (prevTab && prevTab !== activeKeepAliveTab) {
      scrollByTabRef.current[prevTab] = lastScrollYRef.current
    }
    prevKeepAliveTabRef.current = activeKeepAliveTab
    prevRoutePageKeyRef.current = route.pageKey

    const targetTop = activeKeepAliveTab ? (scrollByTabRef.current[activeKeepAliveTab] ?? 0) : 0
    if (lastScrollYRef.current !== targetTop) {
      lastScrollYRef.current = targetTop
      window.scrollTo({ top: targetTop })
    }
  }, [activeKeepAliveTab, route.pageKey])

  const handleTabScrollTop = useCallback(() => {
    if (activeKeepAliveTab) {
      scrollByTabRef.current[activeKeepAliveTab] = 0
    }
    lastScrollYRef.current = 0
    if (typeof window === 'undefined') return
    const reduced =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    window.scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' })
  }, [activeKeepAliveTab])

  const handleProfileNotice = useCallback(
    (msg: string) => {
      pushNotice(msg)
    },
    [pushNotice],
  )

  return (
    <SemaLookProvider tail={prefs.semaTail}>
    <SiteFrame
      route={route}
      settingsOrigin={settingsOrigin}
      courseOrigin={courseOrigin}
      onCourseBack={handleCourseBack}
      isFullscreenLesson={false}
      searchValue={searchValue}
      onSearchChange={setSearchValue}
      onNavigate={navigate}
      onSettingsEntryWithoutTab={handleSettingsEntryWithoutTab}
      onTabScrollTop={handleTabScrollTop}
      account={account}
      channel={channel}
      logoTargetPath={logoTargetPath}
      startedWithoutExtensions={startedWithoutExtensions}
      globalSearchSignal={globalSearchSignal}
      onLibrarySearchKey={handleLibrarySearchKey}
      searchContext={searchContext}
      menu={siteMenu}
      profileMenu={profileMenu}
      onRetryError={handleRetryError}
    >
      {showErrorPreview && <ErrorPreviewThrower />}
      {mountedTabs.home && !showWelcomeAtRoot && (
        <KeepAlivePane
          tab="home"
          active={activeKeepAliveTab === 'home'}
          shouldAnimate={true}
        >
          <MemoHomePage
            firstName={firstName}
            signedIn={Boolean(account)}
            accountMode={accountMode}
            onNavigate={navigate}
            fixture={resolvedHomeFixture}
            samplesOverride={samplesOverride}
            showSema={prefs.showSema}
          />
        </KeepAlivePane>
      )}

      {mountedTabs.library && (
        <KeepAlivePane
          tab="library"
          active={activeKeepAliveTab === 'library'}
          shouldAnimate={true}
        >
          <MemoLibraryPage
            searchValue={searchValue}
            onSearchChange={setSearchValue}
            onNavigate={navigate}
            onSearchAllOfSyntax={handleSearchAllOfSyntax}
            searchActionSignal={librarySearchAction}
            samplesOverride={samplesOverride}
            onAddClasses={trialAddClasses}
            onBackToClasses={trialBackToClasses}
          />
        </KeepAlivePane>
      )}

      {mountedTabs.profile && (
        <KeepAlivePane
          tab="profile"
          active={activeKeepAliveTab === 'profile'}
          shouldAnimate={true}
        >
          <Suspense fallback={<RouteLoadingFallback />}>
            <MemoProfilePage
              prefs={prefs}
              onRequestSignIn={handleOpenSignIn}
              onNavigate={navigate}
              onNotice={handleProfileNotice}
              samplesOverride={samplesOverride}
            />
          </Suspense>
        </KeepAlivePane>
      )}

      {activeKeepAliveTab === null && (
        <div
          key={route.pageKey}
          className={[
            // The Welcome opened first replaces its boot skeleton, drawn in
            // the same place, so it skips the page fade (a blank frame between
            // the two); its card's content fades in instead.
            firstPageKeyRef.current === route.pageKey && isWelcomeScreen ? '' : 'sx-page-enter',
            route.courseId ? 'sx-course-load-host' : '',
          ]
            .filter(Boolean)
            .join(' ') || undefined}
        >
          <Suspense fallback={<RouteLoadingFallback />}>
            <Switch>
              <Route path="/">
                <WelcomePage
                  onNavigate={navigate}
                  onOpenSignIn={handleOpenSignIn}
                  isSignedIn={Boolean(account)}
                  onboarding={prefs.onboarding}
                  onUpdateOnboarding={updateOnboarding}
                  isOfflineOverride={isOfflineOverride}
                  samplesOverride={samplesOverride}
                  showSema={prefs.showSema}
                />
              </Route>

              <Route path="/welcome">
                <WelcomePage
                  onNavigate={navigate}
                  onOpenSignIn={handleOpenSignIn}
                  isSignedIn={Boolean(account)}
                  onboarding={prefs.onboarding}
                  onUpdateOnboarding={updateOnboarding}
                  isOfflineOverride={isOfflineOverride}
                  seenAgainFromSettings={seenAgainFromSettings}
                  samplesOverride={samplesOverride}
                  showSema={prefs.showSema}
                />
              </Route>

              <Route path="/settings">
                <SettingsPage
                  colorMode={colorMode}
                  onChangeColorMode={setColorMode}
                  soundOn={soundOn}
                  onChangeSound={updateSound}
                  prefs={prefs}
                  onPatchPrefs={patchPrefs}
                  onResetAllSettings={resetAllSettings}
                  onNavigate={navigate}
                />
              </Route>

              <Route path="/settings/extensions">
                <ExtensionsPage
                  onNavigate={navigate}
                  onNotice={msg => pushNotice(msg)}
                />
              </Route>

              <Route path="/add">
                <AddPage
                  searchValue={searchValue}
                  onSearchChange={setSearchValue}
                  catalogStatus={catalogStatusOverride ?? 'ready'}
                  isOffline={isOffline}
                  onRetryCatalog={refreshCourses}
                  onNavigate={navigate}
                  onNotice={pushActionNotice}
                  samplesOverride={samplesOverride}
                />
              </Route>

              <Route path="/course/:courseId/*?">
                {() => {
                  // An unknown lesson inside a known course opens the course page's own
                  // "Back to course" recovery state, not the generic Not here page.
                  if (!route.courseId || !matchedRouteCourse) {
                    return <NotHerePage path={route.cleanPath} onNavigate={navigate} />
                  }
                  return (
                    <CourseRemakePage
                      courseId={route.courseId}
                      lessonId={route.lessonId}
                      course={matchedRouteCourse}
                      origin={courseOrigin}
                      openedLessonFromCourse={openedLessonFromCourse}
                      onGoBack={handleCourseBack}
                      onNavigate={navigate}
                      onNotice={pushActionNotice}
                      isAvailableToAdd={availableRouteCourseIds.has(route.courseId)}
                      showSema={prefs.showSema}
                      courseLayout={prefs.courseLayout}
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

              {isDevBuild && (
                <Route path="/dev/sema">
                  <DevSemaPage colorMode={colorMode} onChangeColorMode={setColorMode} />
                </Route>
              )}
              {isDevBuild && (
                <Route path="/dev/ui">
                  <UiKitPage colorMode={colorMode} onChangeColorMode={setColorMode} />
                </Route>
              )}

              {isDevBuild && (
                <Route path="/dev/planets">
                  <DevPlanetsPage />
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

              <Route path="/create">
                <CreateApp onNavigate={navigate} showSema={prefs.showSema} />
              </Route>
              <Route path="/create/courses">
                <CreateApp onNavigate={navigate} showSema={prefs.showSema} />
              </Route>
              <Route path="/create/waiting/:id">
                <CreateApp onNavigate={navigate} showSema={prefs.showSema} />
              </Route>
              <Route path="/create/course/:id">
                <CreateApp onNavigate={navigate} showSema={prefs.showSema} />
              </Route>

              <Route>
                <NotHerePage path={route.cleanPath} onNavigate={navigate} />
              </Route>
            </Switch>
          </Suspense>
        </div>
      )}
      <CreateSheetHost />
      <AgentationHost channel={channel} />
      <SignInWindow
        signIn={accountState.signIn}
        demoAvailable={accountState.demoAvailable && accountState.mode === 'signed-out'}
        semaShape={prefs.semaShape}
        onDemoStarted={() => pushNotice("You're in the demo account. Nothing you do here is kept.")}
      />
    </SiteFrame>
    </SemaLookProvider>
  )
}

export function SiteApp({
  channelOverride,
  routerHook,
  startedWithoutExtensions = false,
  homeFixture,
  catalogStatusOverride,
  isOfflineOverride,
  samplesOverride,
  preloadLibraryOnIdle,
}: SiteAppProps) {
  const effectiveHook = routerHook ?? useSiteHashLocation
  const effectiveSearchHook = routerHook ? undefined : useSiteHashSearch
  return (
    <Router hook={effectiveHook} searchHook={effectiveSearchHook}>
      <SiteAppInner
        channelOverride={channelOverride}
        startedWithoutExtensions={startedWithoutExtensions}
        homeFixture={homeFixture}
        catalogStatusOverride={catalogStatusOverride}
        isOfflineOverride={isOfflineOverride}
        samplesOverride={samplesOverride}
        preloadLibraryOnIdle={preloadLibraryOnIdle}
      />
    </Router>
  )
}
