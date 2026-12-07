import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Route, Router, Switch, useLocation, useSearch, type BaseLocationHook } from 'wouter'
import { useHashLocation } from 'wouter/use-hash-location'
import { useAccount } from '../core/account'
import { useAuthActions } from '../core/clerkAuth'
import {
  fetchCommunityCatalog,
  getInitialCommunityCatalog,
  type CommunityCatalogState,
} from '../core/community'
import { HostSlotsProvider, useHostSlots } from '../core/hostSlots'
import { savePrefs, type SyntaxPrefs } from '../mpm2d/storage'
import { CourseStageHost } from '../stages/CourseStageHost'
import { getChannel, getChannelLabel, logChannelStartup, type SyntaxChannel } from './channel'
import type { SiteSearchContext } from './components/SearchField'
import {
  DEFAULT_SETTINGS_ORIGIN,
  defaultResolveCourseName,
  nextSettingsOrigin,
  parseSiteRoute,
  type SettingsOrigin,
} from './frame/routeState'
import { SiteFrame } from './frame/SiteFrame'
import { resolveCatalogCourseTitle } from './home/homeData'
import { getDevHomePreviewFixture } from './home/homeFixtures'
import { HomePage, type HomeStateFixture } from './home/HomePage'
import { recordCourseOpened, useLibraryCourses } from './library/libraryData'
import { LibraryPage } from './library/LibraryPage'
import { NotHerePage, ProfilePlaceholder } from './pages/Placeholders'
import { AddPage } from './settings/AddPage'
import { ExtensionsPage } from './settings/ExtensionsPage'
import { SettingsPage } from './settings/SettingsPage'
import {
  DEFAULT_COLOR_MODE,
  DEFAULT_SETTINGS_PATCH,
  DEFAULT_SOUND_ON,
  loadSitePrefs,
} from './settings/settingsModel'
import {
  downloadSyntaxBackup,
  recordRecentSearch,
  useSearchIndex,
} from './search/searchData'
import type { SearchCatalogStatus, SearchSettingAction } from './search/searchModel'
import type { SiteNoticeData } from './search/SearchNotice'
import { useColorMode } from './theme/colorMode'
import { WelcomePage } from './welcome/WelcomePage'
import {
  decideRootScreen,
  markHasHadCourse,
  readHasEverHadCourse,
} from './welcome/welcomeRule'

export interface SiteAppProps {
  channelOverride?: SyntaxChannel
  routerHook?: BaseLocationHook
  startedWithoutExtensions?: boolean
  homeFixture?: HomeStateFixture
  catalogStatusOverride?: SearchCatalogStatus
  isOfflineOverride?: boolean
}

const SOUND_STORAGE_KEY = 'mpm2d-brilliant-sound-v1'

function readSoundPreference(): boolean {
  try {
    return localStorage.getItem(SOUND_STORAGE_KEY) !== 'false'
  } catch {
    return true
  }
}

function writeSoundPreference(next: boolean): void {
  try {
    localStorage.setItem(SOUND_STORAGE_KEY, next ? 'true' : 'false')
  } catch {
    // ignore storage errors
  }
}

function SiteAppInner({
  channelOverride,
  startedWithoutExtensions = false,
  homeFixture,
  catalogStatusOverride,
  isOfflineOverride,
}: Omit<SiteAppProps, 'routerHook'>) {
  const [location, setLocation] = useLocation()
  const searchString = useSearch()
  const account = useAccount()
  const auth = useAuthActions()
  const { isFullscreenLesson } = useHostSlots()
  const { preference: colorMode, resolved: resolvedTheme, setPreference: setColorMode } =
    useColorMode()
  const { courses: installedCourses } = useLibraryCourses()

  const [prefs, setPrefs] = useState<SyntaxPrefs>(loadSitePrefs)
  const [soundOn, setSoundOn] = useState<boolean>(readSoundPreference)
  const [catalog, setCatalog] = useState<CommunityCatalogState>(getInitialCommunityCatalog)
  const [searchValue, setSearchValue] = useState('')
  const [globalSearchSignal, setGlobalSearchSignal] = useState(0)
  const [librarySearchAction, setLibrarySearchAction] = useState<{
    kind: 'enter' | 'down'
    seq: number
  } | null>(null)
  const [settingsOrigin, setSettingsOrigin] = useState<SettingsOrigin>(DEFAULT_SETTINGS_ORIGIN)
  const [notice, setNotice] = useState<SiteNoticeData | null>(null)
  const [hasEverHadCourse, setHasEverHadCourse] = useState<boolean>(readHasEverHadCourse)
  const [browserOffline, setBrowserOffline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine === false : false,
  )
  const catalogAbortRef = useRef<AbortController | null>(null)
  const noticeSeqRef = useRef(0)

  const channel = channelOverride ?? getChannel()
  const isOffline = isOfflineOverride ?? browserOffline

  useEffect(() => {
    logChannelStartup()
  }, [])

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
    savePrefs(prefs)
  }, [prefs])

  useEffect(() => {
    if (installedCourses.length > 0 && !hasEverHadCourse) {
      markHasHadCourse()
      setHasEverHadCourse(true)
    }
  }, [installedCourses.length, hasEverHadCourse])

  useEffect(() => {
    const ac = new AbortController()
    catalogAbortRef.current = ac
    void fetchCommunityCatalog(ac.signal).then(res => {
      if (!ac.signal.aborted && res) {
        setCatalog(res)
      }
    })
    return () => ac.abort()
  }, [])

  // Translate legacy #lesson=<id> hashes and normalize hash-embedded query strings (e.g. #/library?show=...)
  useEffect(() => {
    const checkHashRoutes = () => {
      const match = window.location.hash.match(/^#\/?lesson[=/]([a-z0-9-]+)$/i)
      if (match) {
        setLocation(`/course/mpm2d-analytic-geometry/lesson/${encodeURIComponent(match[1]!)}`, {
          replace: true,
        })
        return
      }
      const rawHash = window.location.hash.replace(/^#\/?/, '')
      const qIdx = rawHash.indexOf('?')
      if (qIdx >= 0) {
        const pathPart = '/' + rawHash.slice(0, qIdx).replace(/^\/+/, '')
        const queryPart = rawHash.slice(qIdx + 1)
        setLocation(`${pathPart}?${queryPart}`, { replace: true })
      }
    }
    checkHashRoutes()
    window.addEventListener('hashchange', checkHashRoutes)
    return () => window.removeEventListener('hashchange', checkHashRoutes)
  }, [setLocation])

  const resolveCourseName = useCallback(
    (courseId: string) => {
      const fromCatalog = catalog.items.find(item => item.id === courseId)?.name
      return fromCatalog ?? resolveCatalogCourseTitle(courseId) ?? defaultResolveCourseName(courseId)
    },
    [catalog.items],
  )

  const route = useMemo(
    () => parseSiteRoute(location, resolveCourseName),
    [location, resolveCourseName],
  )

  const searchIndex = useSearchIndex({
    installedCourses,
    catalog,
    catalogStatus: catalogStatusOverride ?? 'ready',
    isOffline,
    soundOn,
    colorMode,
    resolvedTheme,
    isSignedIn: Boolean(account),
  })

  const installedCoursesRef = useRef(installedCourses)
  installedCoursesRef.current = installedCourses
  const lessonsRef = useRef(searchIndex.lessons)
  lessonsRef.current = searchIndex.lessons
  const lastRecordedRouteRef = useRef<string | null>(null)

  useEffect(() => {
    setSettingsOrigin(prev => nextSettingsOrigin(prev, route))
    if (lastRecordedRouteRef.current === route.cleanPath) return
    lastRecordedRouteRef.current = route.cleanPath
    if ((route.area === 'course' || route.area === 'lesson') && route.courseId) {
      recordCourseOpened(route.courseId)
      const matchedCourse = installedCoursesRef.current.find(c => c.id === route.courseId)
      if (route.area === 'lesson' && route.lessonId) {
        const matchedLesson = lessonsRef.current.find(
          l => l.courseId === route.courseId && l.id === route.lessonId,
        )
        if (matchedLesson) {
          recordRecentSearch({
            id: `lesson:${matchedLesson.courseId}:${matchedLesson.id}`,
            kind: 'lesson',
            title: matchedLesson.title,
            meta: `Lesson in ${matchedLesson.courseName}`,
            path: matchedLesson.path,
            hue: matchedCourse?.hue ?? 'blue',
            art: matchedCourse?.art ?? 'slope',
          })
        }
      } else if (route.area === 'course') {
        recordRecentSearch({
          id: route.courseId,
          kind: 'course',
          title: matchedCourse?.name ?? route.courseName ?? defaultResolveCourseName(route.courseId),
          meta: 'Course',
          path: `/course/${encodeURIComponent(route.courseId)}`,
          hue: matchedCourse?.hue ?? 'blue',
          art: matchedCourse?.art ?? 'slope',
        })
      }
    }
  }, [route])

  // Clear search text when leaving routes (preserve Library search only when opening a course and returning)
  const prevCleanPathRef = useRef(route.cleanPath)
  useEffect(() => {
    const prev = prevCleanPathRef.current
    if (prev !== route.cleanPath) {
      const keepLibrarySearch =
        (prev === '/library' && route.cleanPath.startsWith('/course/')) ||
        (prev.startsWith('/course/') && route.cleanPath === '/library')
      if (!keepLibrarySearch) {
        setSearchValue('')
      }
      prevCleanPathRef.current = route.cleanPath
    }
  }, [route.cleanPath])

  // Sync document title with current screen and channel
  useEffect(() => {
    const channelBadge = getChannelLabel(channel)
    const baseTitle =
      route.cleanPath === '/' || route.cleanPath === '/welcome'
        ? 'Syntax'
        : `${route.screenTitle} · Syntax`
    document.title = channelBadge ? `${baseTitle} (${channelBadge})` : baseTitle
  }, [route, channel])

  const navigate = useCallback(
    (path: string) => {
      const hasQuery = path.includes('?')
      const target =
        !hasQuery && typeof window !== 'undefined' && window.location.search
          ? `${path}?`
          : path
      if (target !== location || (typeof window !== 'undefined' && window.location.search && !hasQuery)) {
        setLocation(target)
      }
      window.scrollTo({ top: 0 })
    },
    [location, setLocation],
  )

  const pushNotice = useCallback((message: string, onUndo?: () => void) => {
    noticeSeqRef.current += 1
    setNotice({
      id: noticeSeqRef.current,
      message,
      undoLabel: onUndo ? 'Undo' : undefined,
      onUndo,
    })
  }, [])

  const updateSound = useCallback((next: boolean) => {
    writeSoundPreference(next)
    setSoundOn(next)
  }, [])

  const handleSearchSettingAction = useCallback(
    (action: SearchSettingAction) => {
      if (action === 'toggle-sound') {
        const prev = soundOn
        const next = !prev
        updateSound(next)
        pushNotice(next ? 'Sounds are on' : 'Sounds are off', () => updateSound(prev))
        return
      }
      if (action === 'set-dark') {
        const prev = colorMode
        setColorMode('dark')
        pushNotice('Dark mode is on', () => setColorMode(prev))
        return
      }
      if (action === 'set-light') {
        const prev = colorMode
        setColorMode('light')
        pushNotice('Light mode is on', () => setColorMode(prev))
        return
      }
      if (action === 'set-system') {
        const prev = colorMode
        setColorMode('system')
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
        auth.openSignIn()
        return
      }
      if (action === 'sign-out') {
        void auth.signOut()
        pushNotice('Signed out')
        return
      }
      if (action === 'download-backup') {
        if (downloadSyntaxBackup()) {
          pushNotice('Backup downloaded')
        }
      }
    },
    [soundOn, colorMode, updateSound, setColorMode, pushNotice, navigate, auth],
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

  const patchPrefs = useCallback((patch: Partial<SyntaxPrefs>) => {
    setPrefs(prev => ({ ...prev, ...patch, drawMode: false }))
  }, [])

  const resetAllSettings = useCallback(() => {
    setColorMode(DEFAULT_COLOR_MODE)
    updateSound(DEFAULT_SOUND_ON)
    setPrefs(prev => ({ ...prev, ...DEFAULT_SETTINGS_PATCH, drawMode: false }))
  }, [setColorMode, updateSound])

  const retryCatalog = useCallback(() => {
    catalogAbortRef.current?.abort()
    const ac = new AbortController()
    catalogAbortRef.current = ac
    void fetchCommunityCatalog(ac.signal).then(res => {
      if (!ac.signal.aborted && res) {
        setCatalog(res)
      }
    })
  }, [])

  const firstName = account?.displayName?.trim().split(/\s+/)[0] || null
  const logoTargetPath = prefs.logoClickTarget === 'library' ? '/library' : '/'
  const resolvedHomeFixture = useMemo(() => {
    if (homeFixture) return homeFixture
    if ((import.meta.env.DEV || channel === 'dev') && typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search)
      return getDevHomePreviewFixture(params.get('homePreview'))
    }
    return undefined
  }, [homeFixture, channel])
  const rootScreen = decideRootScreen({
    courseCount: installedCourses.length,
    hasEverHadCourse,
  })
  const seenAgainFromSettings = useMemo(() => {
    const clean = searchString.startsWith('?') ? searchString.slice(1) : searchString
    return new URLSearchParams(clean).get('from') === 'settings'
  }, [searchString])

  return (
    <SiteFrame
      route={route}
      settingsOrigin={settingsOrigin}
      isFullscreenLesson={isFullscreenLesson}
      searchValue={searchValue}
      onSearchChange={setSearchValue}
      onNavigate={navigate}
      account={account}
      channel={channel}
      logoTargetPath={logoTargetPath}
      startedWithoutExtensions={startedWithoutExtensions}
      globalSearchSignal={globalSearchSignal}
      onLibrarySearchKey={handleLibrarySearchKey}
      searchContext={searchContext}
      notice={notice}
      onDismissNotice={() => setNotice(null)}
    >
      <Switch>
        <Route path="/">
          {!resolvedHomeFixture && rootScreen === 'welcome' ? (
            <WelcomePage
              onNavigate={navigate}
              onOpenSignIn={() => auth.openSignIn()}
              isSignedIn={Boolean(account)}
              isOfflineOverride={isOfflineOverride}
            />
          ) : (
            <HomePage
              firstName={firstName}
              signedIn={Boolean(account)}
              catalogPackages={catalog.items}
              onNavigate={navigate}
              fixture={resolvedHomeFixture}
            />
          )}
        </Route>

        <Route path="/welcome">
          <WelcomePage
            onNavigate={navigate}
            onOpenSignIn={() => auth.openSignIn()}
            isSignedIn={Boolean(account)}
            isOfflineOverride={isOfflineOverride}
            seenAgainFromSettings={seenAgainFromSettings}
          />
        </Route>

        <Route path="/library">
          <LibraryPage
            searchValue={searchValue}
            onSearchChange={setSearchValue}
            onNavigate={navigate}
            onSearchAllOfSyntax={handleSearchAllOfSyntax}
            searchActionSignal={librarySearchAction}
          />
        </Route>

        <Route path="/profile">
          <ProfilePlaceholder onNavigate={navigate} />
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
            catalogItems={catalog.items}
            onNotice={msg => pushNotice(msg)}
          />
        </Route>

        <Route path="/add">
          <AddPage
            searchValue={searchValue}
            onSearchChange={setSearchValue}
            catalogItems={catalog.items}
            catalogStatus={catalogStatusOverride ?? 'ready'}
            isOffline={isOffline}
            onRetryCatalog={retryCatalog}
            onNavigate={navigate}
            onNotice={msg => pushNotice(msg)}
          />
        </Route>

        <Route path="/course/:courseId/*?">
          {() => {
            if (!route.courseId) {
              return <NotHerePage path={route.cleanPath} onNavigate={navigate} />
            }
            const courseId = route.courseId
            return (
              <CourseStageHost
                courseId={courseId}
                lessonId={route.lessonId}
                catalogPackages={catalog.items}
                theme={resolvedTheme}
                soundOn={soundOn}
                prefs={prefs}
                onPatchPrefs={patchPrefs}
                onBackToLibrary={() => navigate('/library')}
                onLessonRouteChange={nextLesson =>
                  navigate(
                    nextLesson
                      ? `/course/${encodeURIComponent(courseId)}/lesson/${encodeURIComponent(nextLesson)}`
                      : `/course/${encodeURIComponent(courseId)}`,
                  )
                }
                onProgressChanged={() => {
                  window.dispatchEvent(new CustomEvent('syntax:mpm2d-progress-changed'))
                }}
                onRequireSignIn={() => auth.openSignIn()}
              />
            )
          }}
        </Route>

        <Route>
          <NotHerePage path={route.cleanPath} onNavigate={navigate} />
        </Route>
      </Switch>
    </SiteFrame>
  )
}

export function SiteApp({
  channelOverride,
  routerHook = useHashLocation,
  startedWithoutExtensions = false,
  homeFixture,
  catalogStatusOverride,
  isOfflineOverride,
}: SiteAppProps) {
  return (
    <Router hook={routerHook}>
      <HostSlotsProvider>
        <SiteAppInner
          channelOverride={channelOverride}
          startedWithoutExtensions={startedWithoutExtensions}
          homeFixture={homeFixture}
          catalogStatusOverride={catalogStatusOverride}
          isOfflineOverride={isOfflineOverride}
        />
      </HostSlotsProvider>
    </Router>
  )
}
