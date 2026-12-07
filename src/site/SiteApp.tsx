import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Route, Router, Switch, useLocation, type BaseLocationHook } from 'wouter'
import { useHashLocation } from 'wouter/use-hash-location'
import { useAccount } from '../core/account'
import { useAuthActions } from '../core/clerkAuth'
import {
  fetchCommunityCatalog,
  getInitialCommunityCatalog,
  type CommunityCatalogState,
} from '../core/community'
import { HostSlotsProvider, useHostSlots } from '../core/hostSlots'
import { loadPrefs, savePrefs, type SyntaxPrefs } from '../mpm2d/storage'
import { CourseStageHost } from '../stages/CourseStageHost'
import { getChannel, getChannelLabel, logChannelStartup, type SyntaxChannel } from './channel'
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
import { recordCourseOpened } from './library/libraryData'
import { LibraryPage } from './library/LibraryPage'
import {
  AddPlaceholder,
  ExtensionsPlaceholder,
  HomePlaceholder,
  NotHerePage,
  ProfilePlaceholder,
  SettingsPlaceholder,
} from './pages/Placeholders'
import { useColorMode } from './theme/colorMode'

export interface SiteAppProps {
  channelOverride?: SyntaxChannel
  routerHook?: BaseLocationHook
  startedWithoutExtensions?: boolean
  homeFixture?: HomeStateFixture
}

function readSoundPreference(): boolean {
  try {
    return localStorage.getItem('mpm2d-brilliant-sound-v1') !== 'false'
  } catch {
    return true
  }
}

function SiteAppInner({
  channelOverride,
  startedWithoutExtensions = false,
  homeFixture,
}: Omit<SiteAppProps, 'routerHook'>) {
  const [location, setLocation] = useLocation()
  const account = useAccount()
  const auth = useAuthActions()
  const { isFullscreenLesson } = useHostSlots()
  const { preference: colorMode, resolved: resolvedTheme, setPreference: setColorMode } =
    useColorMode()

  const [prefs, setPrefs] = useState<SyntaxPrefs>(loadPrefs)
  const [soundOn] = useState<boolean>(readSoundPreference)
  const [catalog, setCatalog] = useState<CommunityCatalogState>(getInitialCommunityCatalog)
  const [searchValue, setSearchValue] = useState('')
  const [globalSearchSignal, setGlobalSearchSignal] = useState(0)
  const [librarySearchAction, setLibrarySearchAction] = useState<{
    kind: 'enter' | 'down'
    seq: number
  } | null>(null)
  const [settingsOrigin, setSettingsOrigin] = useState<SettingsOrigin>(DEFAULT_SETTINGS_ORIGIN)
  const catalogAbortRef = useRef<AbortController | null>(null)

  const channel = channelOverride ?? getChannel()

  useEffect(() => {
    logChannelStartup()
  }, [])

  useEffect(() => {
    savePrefs(prefs)
  }, [prefs])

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

  useEffect(() => {
    setSettingsOrigin(prev => nextSettingsOrigin(prev, route))
    if ((route.area === 'course' || route.area === 'lesson') && route.courseId) {
      recordCourseOpened(route.courseId)
    }
  }, [route])

  // Clear search text when leaving Library (unless opening a course and coming back) or Add
  const prevCleanPathRef = useRef(route.cleanPath)
  useEffect(() => {
    const prev = prevCleanPathRef.current
    if (prev !== route.cleanPath) {
      if (prev === '/add') {
        setSearchValue('')
      } else if (prev === '/library' && !route.cleanPath.startsWith('/course/')) {
        setSearchValue('')
      } else if (prev.startsWith('/course/') && route.cleanPath !== '/library' && !route.cleanPath.startsWith('/course/')) {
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

  const handleSearchAllOfSyntax = useCallback(() => {
    setGlobalSearchSignal(s => s + 1)
  }, [])

  const handleLibrarySearchKey = useCallback((kind: 'enter' | 'down') => {
    setLibrarySearchAction(prev => ({ kind, seq: (prev?.seq ?? 0) + 1 }))
  }, [])

  const patchPrefs = useCallback((patch: Partial<SyntaxPrefs>) => {
    setPrefs(prev => ({ ...prev, ...patch, drawMode: false }))
  }, [])

  const firstName = account?.displayName?.trim().split(/\s+/)[0] || null
  const logoTargetPath = prefs.logoClickTarget === 'library' ? '/library' : '/'
  const resolvedHomeFixture = useMemo(() => {
    if (homeFixture) return homeFixture
    if (import.meta.env.DEV && typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search)
      return getDevHomePreviewFixture(params.get('homePreview'))
    }
    return undefined
  }, [homeFixture])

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
    >
      <Switch>
        <Route path="/">
          <HomePage
            firstName={firstName}
            signedIn={Boolean(account)}
            catalogPackages={catalog.items}
            onNavigate={navigate}
            fixture={resolvedHomeFixture}
          />
        </Route>

        <Route path="/welcome">
          <HomePlaceholder firstName={firstName} onNavigate={navigate} />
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
          <SettingsPlaceholder colorMode={colorMode} onChangeColorMode={setColorMode} />
        </Route>

        <Route path="/settings/extensions">
          <ExtensionsPlaceholder />
        </Route>

        <Route path="/add">
          <AddPlaceholder />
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
}: SiteAppProps) {
  return (
    <Router hook={routerHook}>
      <HostSlotsProvider>
        <SiteAppInner
          channelOverride={channelOverride}
          startedWithoutExtensions={startedWithoutExtensions}
          homeFixture={homeFixture}
        />
      </HostSlotsProvider>
    </Router>
  )
}
