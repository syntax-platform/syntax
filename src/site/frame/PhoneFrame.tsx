import { useEffect, useState, type CSSProperties, type KeyboardEvent, type RefObject } from 'react'
import { m } from 'framer-motion'
import { ArrowLeft } from 'lucide-react'
import type { SyntaxChannel } from '../channel'
import { HomeTabIcon, LibraryTabIcon, ProfileTabIcon } from '../components/FrameIcons'
import { SearchField, type SiteSearchContext } from '../components/SearchField'
import { SyntaxMark } from '../components/SyntaxMark'
import { Part, Slot } from '../slots/Part'
import type { CourseOrigin, PhoneTab, RouteState, SettingsOrigin } from './routeState'
import { SiteMenu, type SiteMenuModel } from './SiteMenu'
import { pathToPhoneTab, useTabIntent } from './tabIntent'

export interface PhoneTopBarProps {
  route: RouteState
  settingsOrigin: SettingsOrigin
  courseOrigin?: CourseOrigin
  onCourseBack?: () => void
  searchRef: RefObject<HTMLInputElement>
  searchValue: string
  onSearchChange: (next: string) => void
  onNavigate: (path: string) => void
  channel: SyntaxChannel
  logoTargetPath: string
  globalSearchSignal?: number
  phoneFocusSignal?: number
  onLibrarySearchKey?: (action: 'enter' | 'down') => void
  searchContext?: SiteSearchContext
  menu?: SiteMenuModel
}

export interface PhoneBottomBarProps {
  route: RouteState
  settingsOrigin: SettingsOrigin
  hidden: boolean
  onNavigate: (path: string) => void
  onTabScrollTop: () => void
  pendingPath?: string | null
  onTabGo?: (path: string) => void
}

const PILL_SPRING = {
  type: 'spring' as const,
  stiffness: 480,
  damping: 38,
  mass: 0.8,
}

function handleTabArrowKeys(event: KeyboardEvent<HTMLElement>) {
  if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
  const tabs = Array.from(event.currentTarget.querySelectorAll<HTMLElement>('[data-nav-tab]'))
  if (tabs.length < 2) return
  const index = tabs.indexOf(document.activeElement as HTMLElement)
  if (index === -1) return
  event.preventDefault()
  const nextIndex =
    event.key === 'ArrowRight'
      ? (index + 1) % tabs.length
      : (index - 1 + tabs.length) % tabs.length
  tabs[nextIndex]?.focus()
}

export function PhoneTopBar({
  route,
  settingsOrigin,
  courseOrigin,
  onCourseBack,
  searchRef,
  searchValue,
  onSearchChange,
  onNavigate,
  channel,
  logoTargetPath,
  globalSearchSignal,
  phoneFocusSignal,
  onLibrarySearchKey,
  searchContext,
  menu,
}: PhoneTopBarProps) {
  const isPrimaryTop =
    !route.isNotHere &&
    (route.cleanPath === '/' ||
      route.cleanPath === '/welcome' ||
      route.cleanPath === '/library' ||
      route.cleanPath === '/profile')

  const isSettingsArea = route.area === 'settings'
  const isAdd = route.cleanPath === '/add'

  const backTarget = isSettingsArea
    ? settingsOrigin
    : route.area === 'course'
      ? {
          path: courseOrigin?.path ?? '/library',
          label: courseOrigin?.label ?? 'Library',
        }
      : { path: '/', label: 'Home' }

  const searchMode =
    route.cleanPath === '/library'
      ? 'library'
      : isAdd
        ? 'add'
        : 'global'

  return (
    <div
      className="sx-phone-header-shell"
      data-testid="phone-top-bar"
      data-is-add={isAdd ? 'true' : undefined}
    >
      <header className="sx-phone-top-bar">
        {isPrimaryTop ? (
          <>
            <SyntaxMark
              channel={channel}
              targetPath={logoTargetPath}
              onNavigate={onNavigate}
              compact={true}
            />
            <div className="sx-phone-search-slot">
              <SearchField
                inputRef={searchRef}
                value={searchValue}
                onChange={onSearchChange}
                mode={searchMode}
                showShortcutHint={false}
                onNavigate={onNavigate}
                globalOpenSignal={globalSearchSignal}
                focusSignal={phoneFocusSignal}
                collapsibleOnPhone={true}
                onLibraryKeyAction={onLibrarySearchKey}
                searchContext={searchContext}
              />
            </div>
            {menu && (
              <SiteMenu {...menu} onNavigate={onNavigate} path={route.cleanPath} placement="phone" />
            )}
            <Slot id="frame.bar.end@1" model={{}} className="sx-bar-end-slot" />
          </>
        ) : (
          <>
            <button
              type="button"
              className="sx-phone-back-btn sx-pressable"
              aria-label={`Back to ${backTarget.label}`}
              onClick={() => {
                if (route.area === 'course' && onCourseBack) {
                  onCourseBack()
                  return
                }
                onNavigate(backTarget.path)
              }}
            >
              <ArrowLeft size={20} strokeWidth={2} aria-hidden="true" />
            </button>

            <span className="sx-phone-top-title">{route.screenTitle}</span>

            {(isAdd || route.area === 'course') && (
              <div className="sx-phone-search-slot">
                <SearchField
                  inputRef={searchRef}
                  value={searchValue}
                  onChange={onSearchChange}
                  mode={isAdd ? 'add' : 'global'}
                  showShortcutHint={false}
                  onNavigate={onNavigate}
                  globalOpenSignal={globalSearchSignal}
                  focusSignal={phoneFocusSignal}
                  collapsibleOnPhone={true}
                  searchContext={searchContext}
                />
              </div>
            )}
          </>
        )}
      </header>

      {isSettingsArea && (
        <div className="sx-phone-settings-subbar">
          <nav
            className="sx-capsule sx-tab-capsule-full"
            aria-label="Settings sections"
            onKeyDown={handleTabArrowKeys}
          >
            {(
              [
                { id: 'settings', label: 'Settings', path: '/settings' },
                { id: 'extensions', label: 'Extensions', path: '/settings/extensions' },
                { id: 'add', label: 'Add', path: '/add' },
              ] as const
            ).map(tab => {
              const active = route.settingsTab === tab.id
              return (
                <a
                  key={tab.id}
                  href={`#${tab.path}`}
                  data-nav-tab={tab.id}
                  data-active={active || undefined}
                  aria-current={active ? 'page' : undefined}
                  className="sx-capsule-item sx-tab-item-equal"
                  onClick={event => {
                    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
                    event.preventDefault()
                    onNavigate(tab.path)
                  }}
                >
                  {active && (
                    <m.span
                      layoutId="phone-settings-pill"
                      className="sx-capsule-pill"
                      data-place="inside"
                      transition={PILL_SPRING}
                    />
                  )}
                  <span className="sx-capsule-label">{tab.label}</span>
                </a>
              )
            })}
          </nav>
        </div>
      )}
    </div>
  )
}

const PHONE_TABS: ReadonlyArray<{
  id: PhoneTab
  label: string
  path: string
  Icon: typeof HomeTabIcon
}> = [
  { id: 'home', label: 'Home', path: '/', Icon: HomeTabIcon },
  { id: 'library', label: 'Library', path: '/library', Icon: LibraryTabIcon },
  { id: 'profile', label: 'Profile', path: '/profile', Icon: ProfileTabIcon },
]

export function PhoneBottomBar({
  route,
  settingsOrigin,
  hidden,
  onNavigate,
  onTabScrollTop,
  pendingPath: controlledPendingPath,
  onTabGo,
}: PhoneBottomBarProps) {
  const localIntent = useTabIntent(route.cleanPath, onNavigate)
  const pendingPath = onTabGo ? (controlledPendingPath ?? null) : localIntent.pendingPath
  const go = onTabGo ?? localIntent.go

  // Enable the pill's CSS transform transition only after the first paint so
  // landing directly on /library or /profile never slides in from index 0.
  const [pillReady, setPillReady] = useState(false)
  useEffect(() => {
    if (typeof requestAnimationFrame !== 'function') {
      setPillReady(true)
      return
    }
    const frame = requestAnimationFrame(() => setPillReady(true))
    return () => cancelAnimationFrame(frame)
  }, [])

  if (hidden) return null

  const pendingTab = pathToPhoneTab(pendingPath)
  const activePhoneTab: PhoneTab | null =
    pendingTab ??
    (route.isNotHere ? null : route.area === 'settings' ? settingsOrigin.phoneTab : route.phoneTab)
  const activeIndex = activePhoneTab
    ? PHONE_TABS.findIndex(tab => tab.id === activePhoneTab)
    : -1

  return (
    <div className="sx-phone-bottom-dock" data-testid="phone-bottom-bar">
      <div className="sx-phone-bottom-fade" aria-hidden="true" />
      <Part
        id="frame.phone-nav@1"
        model={{ route, onNavigate, isPhone: true }}
        className="sx-part-token-scope"
      >
        <nav
          className="sx-phone-bottom-bar"
          aria-label="Main"
          onKeyDown={handleTabArrowKeys}
        >
          {activeIndex >= 0 && (
            <span
              className="sx-phone-tab-pill"
              data-testid="phone-active-pill"
              data-ready={pillReady ? 'true' : undefined}
              data-pill-index={activeIndex}
              aria-hidden="true"
              style={{ '--sx-pill-index': activeIndex } as CSSProperties}
            />
          )}
          {PHONE_TABS.map(({ id, label, path, Icon }) => {
            const active = activePhoneTab === id
            return (
              <a
                key={id}
                href={`#${path}`}
                data-nav-tab={id}
                data-active={active || undefined}
                aria-current={active ? 'page' : undefined}
                className="sx-phone-tab"
                onClick={event => {
                  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
                  event.preventDefault()
                  if (active && route.cleanPath === path) {
                    onTabScrollTop()
                    return
                  }
                  go(path)
                }}
              >
                <span className="sx-phone-tab-content">
                  <span className="sx-phone-tab-icon" aria-hidden="true">
                    <Icon filled={active} />
                  </span>
                  <span className="sx-phone-tab-label">{label}</span>
                </span>
              </a>
            )
          })}
        </nav>
      </Part>
    </div>
  )
}
