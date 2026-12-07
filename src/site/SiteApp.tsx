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
import {
  AddPlaceholder,
  ExtensionsPlaceholder,
  HomePlaceholder,
  LibraryPlaceholder,
  NotHerePage,
  ProfilePlaceholder,
  SettingsPlaceholder,
} from './pages/Placeholders'
import { useColorMode } from './theme/colorMode'

export interface SiteAppProps {
  channelOverride?: SyntaxChannel
  routerHook?: BaseLocationHook
  startedWithoutExtensions?: boolean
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

  // Translate legacy #lesson=<id> hashes cleanly to the MPM2D lesson route
  useEffect(() => {
    const checkLegacyHash = () => {
      const match = window.location.hash.match(/^#\/?lesson[=/]([a-z0-9-]+)$/i)
      if (match) {
        setLocation(`/course/mpm2d-analytic-geometry/lesson/${encodeURIComponent(match[1]!)}`, {
          replace: true,
        })
      }
    }
    checkLegacyHash()
    window.addEventListener('hashchange', checkLegacyHash)
    return () => window.removeEventListener('hashchange', checkLegacyHash)
  }, [setLocation])

  const resolveCourseName = useCallback(
    (courseId: string) => {
      const fromCatalog = catalog.items.find(item => item.id === courseId)?.name
      return fromCatalog ?? defaultResolveCourseName(courseId)
    },
    [catalog.items],
  )

  const route = useMemo(
    () => parseSiteRoute(location, resolveCourseName),
    [location, resolveCourseName],
  )

  useEffect(() => {
    setSettingsOrigin(prev => nextSettingsOrigin(prev, route))
  }, [route])

  // Clear search text when leaving Library or Add for another screen
  const prevCleanPathRef = useRef(route.cleanPath)
  useEffect(() => {
    if (prevCleanPathRef.current !== route.cleanPath) {
      if (prevCleanPathRef.current === '/library' || prevCleanPathRef.current === '/add') {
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
      if (path !== location) {
        setLocation(path)
      }
      window.scrollTo({ top: 0 })
    },
    [location, setLocation],
  )

  const patchPrefs = useCallback((patch: Partial<SyntaxPrefs>) => {
    setPrefs(prev => ({ ...prev, ...patch, drawMode: false }))
  }, [])

  const firstName = account?.displayName?.trim().split(/\s+/)[0] || null
  const logoTargetPath = prefs.logoClickTarget === 'library' ? '/library' : '/'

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
    >
      <Switch>
        <Route path="/">
          <HomePlaceholder firstName={firstName} onNavigate={navigate} />
        </Route>

        <Route path="/welcome">
          <HomePlaceholder firstName={firstName} onNavigate={navigate} />
        </Route>

        <Route path="/library">
          <LibraryPlaceholder searchValue={searchValue} onNavigate={navigate} />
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
}: SiteAppProps) {
  return (
    <Router hook={routerHook}>
      <HostSlotsProvider>
        <SiteAppInner
          channelOverride={channelOverride}
          startedWithoutExtensions={startedWithoutExtensions}
        />
      </HostSlotsProvider>
    </Router>
  )
}
