import { withDoc } from './courses/fromDoc'
import { memo, startTransition, Suspense, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Redirect, Route, Router, Switch, useLocation, useSearch, type BaseLocationHook, type BaseSearchHook } from 'wouter'
import { useHashLocation } from 'wouter/use-hash-location'
import { useSearch as useBrowserSearch } from 'wouter/use-browser-location'
import { useAuthActions } from './core/auth/clerkAuth'
import { useShownPicture } from './profile/profilePicture'
import {
  isDemoActive,
  isDemoAvailable,
  leaveDemo,
  setAccountChannel,
  startDemo,
  useAccountState,
  type AccountMode,
} from './account/accountState'
import { CLOUD_SYNC_APPLIED_EVENT, markCloudSyncDirty } from './core/sync/clerkSync'
import { getChannel, getChannelLabel, logChannelStartup, type SyntaxChannel } from './core/channel'
import { AgentationHost } from './core/dev/AgentationHost'
import { applyPendingDevState, closeDevAccolades, useDevStateSnapshot } from './core/dev/devStateStore'
import { shouldShowLogViewer } from './core/dev/LogViewer'
import { logError, logInfo, logWarn, setLogChannel, setLogRoute } from './core/log'
import { getDemoSchool, RENAMED_SCHOOL_IDS } from './student/demoData'
import { schoolIsOn } from './core/schoolSwitch'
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
  profileTabOf,
  type CourseOrigin,
  type PhoneTab,
  type SettingsOrigin,
} from './frame/routeState'
import { KeepAlivePane } from './frame/KeepAlivePane'
import { whenCalm } from './core/whenCalm'
import { SiteFrame } from './frame/SiteFrame'
import type { ProfileMenuModel } from './frame/ProfileMenu'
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
import { WelcomeGate } from './welcome/WelcomeGate'
import { applyEntryAfterLoad, useWelcomeHold } from './welcome/welcomeStore'
import { OnboardingFlow, parseOnboardingStepParam, type OnboardingEntry } from './onboarding/OnboardingFlow'
import {
  clearFriendAfterLessonPending,
  parseOnboardingEntry,
  readFriendAfterLessonPending,
} from './onboarding/arrivalLink'
import { DEMO_FRIEND_INVITES } from './student/demoData'
import { getUnitCircleStarterCourse, installOfficialCourseById } from './courses/installCourse'
import { realCourses } from './courses/realCourses'
import { getStudentState } from './student/studentStore'
import { markHasHadCourse, readHasEverHadCourse } from './welcome/hadCourse'
import { rememberReturn } from './frame/returnPath'

import { lazyPage, preloadWhenIdle } from './lazyPage'
import { CreateSheetHost } from './create/CreateSheetHost'
import { useCreateSheet } from './create/createSheetState'
import { registerOfflineShell } from './core/offline/registerSw'
import { PageSkeleton } from './ui/loading'

// Pages off the first screen load in their own chunks, so the first paint
// carries only Home, Library and the frame. See lazyPage.ts. Every split page
// is listed for the tests; pagesToPreload says which are fetched when calm.
const ProfilePage = lazyPage('Profile', () => import('./profile/ProfilePage').then(mod => mod.ProfilePage), 'profile')
const SettingsPage = lazyPage('Settings', () => import('./settings/tabs/SettingsPage').then(mod => mod.SettingsPage))
const WhatsNewPage = lazyPage("What's New", () => import('./whatsNew/WhatsNewPage').then(mod => mod.WhatsNewPage))
const GetPage = lazyPage('Adding', () => import('./library/GetPage').then(mod => mod.GetPage))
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
const SchoolPage = lazyPage('School', () => import('./deprecated/school/SchoolPage').then(mod => mod.SchoolPage))
const ClassPage = lazyPage('Class', () => import('./deprecated/school/ClassPage').then(mod => mod.ClassPage))
const DevAccoladesSheet = lazyPage('Accolades', () => import('./accolades/AccoladesSheet').then(mod => mod.AccoladesSheet))
export const SPLIT_PAGES = [ProfilePage, SettingsPage, AddPage, CourseRemakePage, CreateApp, SchoolPage, ClassPage, DevAccoladesSheet] as const

/**
 * The pages fetched in the first quiet moment: the ones a person opens next. Create is not one of
 * them: its file holds the maths engine (about 1.8 MB compressed), so it loads when the Create
 * pop-up opens instead (plan/blueprints/performance.md).
 */
function pagesToPreload() {
  return schoolIsOn()
    ? [ProfilePage, CourseRemakePage, SettingsPage, AddPage, SchoolPage, ClassPage]
    : [ProfilePage, CourseRemakePage, SettingsPage, AddPage]
}

/**
 * The page a visit starts on, when it lives in a file of its own. main.tsx starts that file at once, beside the
 * site's own, instead of after the whole site has started. `hold` says the start-up screen may stay up until the file
 * is in, so the page replaces it directly rather than through a second outline; the lesson keeps its own wait.
 * plan/blueprints/performance.md
 */
export function startPageFile(hash: string): { load: Promise<void>; hold: boolean } | null {
  const path = hash.replace(/^#/, '').split('?')[0] || '/'
  if (path === '/profile') return { load: ProfilePage.preload(), hold: true }
  if (path === '/add' || path === '/settings' || path.startsWith('/settings/')) return { load: SettingsPage.preload(), hold: true }
  if (path.startsWith('/course/')) return { load: CourseRemakePage.preload(), hold: false }
  return null
}

const MemoHomePage = memo(HomePage)
const MemoLibraryPage = memo(LibraryPage)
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
  return <PageSkeleton />
}

const useSiteHashLocation: BaseLocationHook = () => {
  const [hashLocation, setLocation] = useHashLocation()
  const qIdx = hashLocation.indexOf('?')
  const cleanLocation = qIdx >= 0 ? hashLocation.slice(0, qIdx) || '/' : hashLocation
  return [cleanLocation, setLocation]
}

const useSiteHashSearch: BaseSearchHook = () => {
  const browserSearch = useBrowserSearch()
  const [hashLocation] = useHashLocation()
  if (browserSearch) return browserSearch
  const qIdx = hashLocation.indexOf('?')
  return qIdx >= 0 ? hashLocation.slice(qIdx + 1) : ''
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
      const saved = setColorModeRaw(next)
      markCloudSyncDirty()
      return saved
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

  useEffect(() => preloadWhenIdle(pagesToPreload()), [])
  // Create's file starts loading as its pop-up opens, so it is there by the time a choice is made.
  const createRequest = useCreateSheet()
  useEffect(() => {
    if (createRequest) void CreateApp.preload()
  }, [createRequest])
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
      // The browser's own note that a size watcher skipped a frame: harmless, and not Syntax's error.
      if (/^ResizeObserver loop/.test(event.message ?? '')) return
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
        screenTitle: 'Not Here',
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
        screenTitle: 'Not Here',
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

  // Installed and Others were places of their own once. Their old links open the Library.
  useEffect(() => {
    const rawPath = (location.split('?')[0] ?? '').replace(/\/$/, '')
    if (rawPath === '/installed' || rawPath === '/others') {
      const q = searchString ? `?${searchString.replace(/^\?/, '')}` : ''
      setLocation(`/library${q}`, { replace: true })
    }
  }, [location, searchString, setLocation])

  // A school address from before a rename opens the school under its new name; an address for
  // a school Syntax does not know goes to Home calmly instead of an error.
  useEffect(() => {
    const schoolId = route.schoolId
    if (!schoolId) return
    if (!schoolIsOn()) {
      logInfo('app', 'app.school_put_away', 'Opened a school address while School is put away, so went Home.', { schoolId })
      setLocation('/', { replace: true })
      return
    }
    const renamed = RENAMED_SCHOOL_IDS[schoolId]
    if (renamed) {
      logInfo('app', 'app.school_address_renamed', 'Opened a school from its old address.', { from: schoolId, to: renamed })
      setLocation(route.cleanPath.replace(`/school/${encodeURIComponent(schoolId)}`, `/school/${encodeURIComponent(renamed)}`), { replace: true })
      return
    }
    if (!getDemoSchool(schoolId)) {
      logWarn('app', 'app.school_unknown', 'Opened a school Syntax does not know, so went Home.', { schoolId })
      setLocation('/', { replace: true })
    }
  }, [route.schoolId, route.cleanPath, setLocation])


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
    rememberReturn('create', route.cleanPath, route.screenTitle)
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
    const saved = writeSoundPreference(next)
    setSoundOn(next)
    markCloudSyncDirty()
    return saved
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
  }, [accountState.mode, auth, handleLeaveDemo])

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
        navigate('/settings/courses')
        return
      }
      if (action === 'open-add') {
        navigate('/add')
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
    [soundOn, colorMode, updateSound, setColorMode, pushNotice, navigate, handleSignOut],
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
    const merged = { ...prefsRef.current, ...patch }
    prefsRef.current = merged
    setPrefs(merged)
    const saved = saveSitePrefs(merged)
    markCloudSyncDirty()
    return saved
  }, [])

  // The menus count what Profile counts: finished lessons of the courses that are on.
  const learned = useMemo(() => {
    const onCourses = siteCourses.filter(course => course.enabled !== false)
    return { lessons: onCourses.reduce((sum, course) => sum + finishedLessonCount(course), 0), courses: onCourses.length }
  }, [siteCourses])

  const shown = useShownPicture(account)
  const photoUrl = shown.kind === 'photo' ? shown.url : null
  const siteMenu = useMemo(
    () => ({
      colorMode,
      onColorMode: setColorMode,
      soundOn,
      onSound: updateSound,
      showSema: prefs.showSema,
      onShowSema: (on: boolean) => patchPrefs({ showSema: on }),
      showLogs: shouldShowLogViewer(channel),
      person: accountMode !== 'signed-out' ? {
        name: account?.displayName?.trim() || 'Your Profile',
        line: accountMode === 'demo'
          ? `Demo Account · ${learned.lessons} Finished`
          : `${learned.lessons} ${learned.lessons === 1 ? 'Lesson' : 'Lessons'} Finished`,
        avatarUrl: photoUrl,
      } : null,
      leave: accountMode !== 'signed-out' ? { demo: accountMode === 'demo', onSelect: handleSignOut } : null,
    }),
    [colorMode, setColorMode, soundOn, updateSound, prefs.showSema, patchPrefs, channel, account, accountMode, photoUrl, learned.lessons, handleSignOut],
  )

  const profileMenu = useMemo<ProfileMenuModel>(() => {
    return {
      stats: learned,
      onSignOut: handleSignOut,
    }
  }, [learned, handleSignOut])

  const resetAllSettings = useCallback(() => {
    const colorSaved = setColorMode(DEFAULT_COLOR_MODE)
    const soundSaved = updateSound(DEFAULT_SOUND_ON)
    const prefsSaved = patchPrefs({ ...DEFAULT_SITE_PREFS })
    return colorSaved && soundSaved && prefsSaved
  }, [setColorMode, updateSound, patchPrefs])

  const firstName = account
    ? account.firstName || account.displayName.trim().split(/\s+/)[0] || null
    : null
  const logoTargetPath = prefs.logoClickTarget === 'library' ? '/library' : '/'

  const [showErrorPreview, setShowErrorPreview] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false
    return new URLSearchParams(window.location.search).get('errorPreview') === '1'
  })

  const handleRetryError = useCallback(() => {
    setShowErrorPreview(false)
  }, [])

  const activeKeepAliveTab: PhoneTab | null =
    route.cleanPath === '/'
      ? 'home'
      : route.cleanPath === '/library'
        ? 'library'
        : profileTabOf(route.cleanPath)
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

  // Full-screen onboarding (AGREED.md section 1):
  // - #/join/<schoolId>/<classId> -> Teacher's class link
  // - #/join/<schoolId> -> School-wide link
  // - #/invite/<inviteId> -> Friend's link (or expired recovery)
  // - #/welcome -> Plain visit (from first sign-up or Settings -> Show the Welcome Again)
  const devState = useDevStateSnapshot()
  const onboardingStepParam = useMemo(() => {
    const qIdx = location.indexOf('?')
    const rawSearch = searchString || (qIdx >= 0 ? location.slice(qIdx + 1) : '')
    const params = new URLSearchParams(rawSearch)
    return parseOnboardingStepParam(params.get('step'))
  }, [searchString, location])

  const onboardingEntry: OnboardingEntry | null = useMemo(() => {
    const entry = parseOnboardingEntry(route.cleanPath, onboardingStepParam)
    // While School is put away (DECISIONS N87), a school or class link opens the plain welcome.
    if (!schoolIsOn() && (entry?.kind === 'class-link' || entry?.kind === 'school')) return { kind: 'general' }
    return entry
  }, [route.cleanPath, onboardingStepParam])

  // Skip onboarding for already-joined class links and already-onboarded school students opening friend links,
  // and prompt once for school after leaving a friend-shared lesson with no school joined.
  useEffect(() => {
    if (onboardingEntry?.kind === 'class-link') {
      const st = getStudentState()
      if (st.onboardingDone && st.joinedClassIds.includes(onboardingEntry.classId)) {
        navigate(`/school/${encodeURIComponent(onboardingEntry.schoolId)}/class/${encodeURIComponent(onboardingEntry.classId)}`)
      }
      return
    }
    if (onboardingEntry?.kind === 'friend') {
      const st = getStudentState()
      const invite = DEMO_FRIEND_INVITES[onboardingEntry.inviteId]
      if (invite && st.onboardingDone && st.mode === 'school') {
        installOfficialCourseById(invite.courseId)
        const uc = getUnitCircleStarterCourse()
        const firstLesson =
          invite.courseId === uc.id ? uc.lessons[0]?.id : realCourses().get(invite.courseId)?.lessons[0]?.id
        navigate(
          firstLesson
            ? `/course/${encodeURIComponent(invite.courseId)}/lesson/${encodeURIComponent(firstLesson)}`
            : `/course/${encodeURIComponent(invite.courseId)}`,
        )
      }
      return
    }
    if (!onboardingEntry && route.area !== 'lesson') {
      const pendingFriendCourse = readFriendAfterLessonPending()
      if (pendingFriendCourse) {
        clearFriendAfterLessonPending()
        if (schoolIsOn() && getStudentState().joinedSchoolIds.length === 0) {
          navigate('/welcome?step=friend-after')
        }
      }
    }
  }, [onboardingEntry, route.area, navigate])

  const currentFullRoute = searchString ? `${route.cleanPath}?${searchString}` : route.cleanPath

  if (onboardingEntry) {
    // Setting up an account is its own full-screen experience: no site bar, no tabs, nothing over it.
    return (
      <SemaLookProvider shape={prefs.semaShape} tail={prefs.semaTail} expression={prefs.semaExpression}>
        <OnboardingFlow
          // A new address or step starts cleanly on the requested onboarding screen.
          key={`${route.cleanPath}?${onboardingStepParam ?? ''}`}
          entry={onboardingEntry}
          showSema={prefs.showSema}
          onFinished={target => navigate(target)}
        />
      </SemaLookProvider>
    )
  }

  return (
    <SemaLookProvider shape={prefs.semaShape} tail={prefs.semaTail} expression={prefs.semaExpression}>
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
      {mountedTabs.home && (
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
            onNotice={pushNotice}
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
            'sx-page-enter',
            route.courseId ? 'sx-course-load-host' : '',
          ]
            .filter(Boolean)
            .join(' ') || undefined}
        >
          <Suspense fallback={<RouteLoadingFallback />}>
            <Switch>

              {/* School and classes are put away for now (DECISIONS N87); their addresses go Home. */}
              {schoolIsOn() && [
                <Route key="school" path="/school/:schoolId">
                  {params => (
                    <SchoolPage
                      schoolId={decodeURIComponent(params.schoolId)}
                      showSema={prefs.showSema}
                      onNavigate={navigate}
                      onNotice={pushNotice}
                    />
                  )}
                </Route>,
                <Route key="class" path="/school/:schoolId/class/:classId">
                  {params => (
                    <ClassPage
                      schoolId={decodeURIComponent(params.schoolId)}
                      classId={decodeURIComponent(params.classId)}
                      onNavigate={navigate}
                      onNotice={pushNotice}
                    />
                  )}
                </Route>
              ]}

              <Route path={/^\/(settings(\/(classes|courses|ai|extensions|community(\/.*)?))?|add)$/}>
                <SettingsPage
                  section={route.settingsTab === 'classes' || route.settingsTab === 'courses' || route.settingsTab === 'community' || route.settingsTab === 'ai' ? route.settingsTab : 'general'}
                  colorMode={colorMode}
                  onChangeColorMode={setColorMode}
                  soundOn={soundOn}
                  onChangeSound={updateSound}
                  prefs={prefs}
                  onPatchPrefs={patchPrefs}
                  onResetAllSettings={resetAllSettings}
                  onNotice={pushNotice}
                  onNavigate={navigate}
                  samples={samplesOverride}
                  path={route.cleanPath}
                  addOpen={route.cleanPath === '/add'}
                  onAddOpen={open => navigate(open ? '/add' : '/settings/courses')}
                  addSheet={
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
                  }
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

              <Route path="/whats-new">
                <WhatsNewPage />
              </Route>

              <Route path="/get/:kind/:id">
                {params => (
                  <GetPage
                    kind={params.kind === 'bundle' ? 'bundle' : 'lesson'}
                    id={decodeURIComponent(params.id)}
                    samples={samplesOverride}
                    onNavigate={navigate}
                  />
                )}
              </Route>

              {/* Community is its own website now. Its old addresses here open the same page inside Settings. */}
              <Route path={/^\/community(\/.*)?$/}>
                <Redirect to={`/settings${route.cleanPath}`} replace />
              </Route>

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
      {devState.accoladesOpen && (
        <Suspense fallback={null}>
          <DevAccoladesSheet open={true} onClose={closeDevAccolades} />
        </Suspense>
      )}
      <AgentationHost
        channel={channel}
        currentRoute={currentFullRoute}
        fullscreen={false}
        onNavigate={navigate}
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
  const channel = channelOverride ?? getChannel()
  useState(() => {
    setAccountChannel(channel)
    if (typeof window === 'undefined') return null
    // After the sign-in screen's fresh load, move to where it was going (welcomeStore).
    if (!routerHook) {
      // A state picked in the States panel (Dev only) is set up here, before anything draws.
      applyPendingDevState(channel)
      const entered = applyEntryAfterLoad()
      if (entered) logInfo('welcome', 'welcome.entered_after_load', 'Entered the site after sign-in.', { target: entered })
    }
    const params = new URLSearchParams(window.location.search)
    if (params.get('homePreview') === 'forty-samples' && isDemoAvailable(channel)) {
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
    }
    return null
  })
  useEffect(() => {
    setAccountChannel(channel)
  }, [channel])
  const accountState = useAccountState()
  const auth = useAuthActions()
  const welcomeHeld = useWelcomeHold()
  const bypassGate = samplesOverride === true || Boolean(homeFixture)
  return (
    <Router hook={effectiveHook} searchHook={effectiveSearchHook}>
      {!bypassGate && (welcomeHeld || accountState.mode === 'signed-out') ? (
        <SignedOutGateWithDevTools
          channel={channel}
          signIn={accountState.signIn}
          demoAvailable={accountState.demoAvailable}
          channelLabel={getChannelLabel(channel)}
          isClerkActive={auth.isClerkActive}
        />
      ) : (
        <SiteAppInner
          channelOverride={channelOverride}
          startedWithoutExtensions={startedWithoutExtensions}
          homeFixture={homeFixture}
          catalogStatusOverride={catalogStatusOverride}
          isOfflineOverride={isOfflineOverride}
          samplesOverride={samplesOverride}
          preloadLibraryOnIdle={preloadLibraryOnIdle}
        />
      )}
    </Router>
  )
}

function SignedOutGateWithDevTools({
  channel,
  signIn,
  demoAvailable,
  channelLabel,
  isClerkActive,
}: {
  channel: SyntaxChannel
  signIn: ReturnType<typeof useAccountState>['signIn']
  demoAvailable: boolean
  channelLabel: string | null
  isClerkActive: boolean
}) {
  const [location, setLocation] = useLocation()
  const searchString = useSearch()
  const currentRoute = searchString ? `${location}?${searchString}` : location
  return (
    <>
      <WelcomeGate
        signIn={signIn}
        demoAvailable={demoAvailable}
        channelLabel={channelLabel}
        isClerkActive={isClerkActive}
      />
      <AgentationHost
        channel={channel}
        currentRoute={currentRoute}
        fullscreen={true}
        onNavigate={path => setLocation(path)}
      />
    </>
  )
}
