import { memo, useEffect, useState, type CSSProperties, type KeyboardEvent, type RefObject } from 'react'
import { ArrowLeft } from 'lucide-react'
import type { SyntaxChannel } from '../core/channel'
import { HomeTabIcon, LibraryTabIcon, ProfileTabIcon } from '../components/FrameIcons'
import { SearchField, type SiteSearchContext } from '../components/SearchField'
import { SyntaxMark } from '../components/SyntaxMark'
import { Part, Slot } from '../slots/Part'
import { IconButton } from '../ui/action'
import type { CourseOrigin, PhoneTab, RouteState, SettingsOrigin, SettingsTab } from './routeState'
import { SiteMenu, type SiteMenuModel } from './SiteMenu'
import { CreateOpenButton, CreatePhoneBar } from '../create/CreateBar'
import { pathToPhoneTab, useTabIntent } from './tabIntent'

export interface PhoneTopBarProps {
  route: RouteState
  settingsOrigin: SettingsOrigin
  courseOrigin?: CourseOrigin
  onCourseBack?: () => void
  searchRef: RefObject<HTMLInputElement | null>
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
  onTabGo?: (path: string, onReselect?: () => void) => void
}

const SETTINGS_TABS: ReadonlyArray<{ id: SettingsTab; label: string; path: string }> = [
  { id: 'settings', label: 'Settings', path: '/settings' },
  { id: 'extensions', label: 'Courses and Tools', path: '/settings/extensions' },
  { id: 'add', label: 'Add', path: '/add' },
]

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

export const PhoneTopBar = memo(function PhoneTopBar({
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
  const isCreateArea = route.area === 'create'
  const isAdd = route.cleanPath === '/add'

  const [settingsPillReady, setSettingsPillReady] = useState(false)
  useEffect(() => {
    if (!isSettingsArea) {
      setSettingsPillReady(false)
      return
    }
    if (typeof requestAnimationFrame !== 'function') {
      setSettingsPillReady(true)
      return
    }
    const frame = requestAnimationFrame(() => setSettingsPillReady(true))
    return () => cancelAnimationFrame(frame)
  }, [isSettingsArea])

  const settingsTabIndex = route.settingsTab
    ? SETTINGS_TABS.findIndex(tab => tab.id === route.settingsTab)
    : -1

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

  if (isCreateArea) {
    return <CreatePhoneBar route={route} onNavigate={onNavigate} menu={menu} />
  }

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
            <CreateOpenButton onNavigate={onNavigate} />
            {menu && (
              <SiteMenu {...menu} onNavigate={onNavigate} path={route.cleanPath} placement="phone" />
            )}
            <Slot id="frame.bar.end@1" model={{}} className="sx-bar-end-slot" />
          </>
        ) : (
          <>
            <IconButton
              className="sx-phone-back-btn"
              aria-label={`Back to ${backTarget.label}`}
              onClick={() => {
                if (route.area === 'course' && onCourseBack) {
                  onCourseBack()
                  return
                }
                onNavigate(backTarget.path)
              }}
            >
              <ArrowLeft size={18} strokeWidth={2} aria-hidden="true" />
            </IconButton>

            {isAdd ? (
              <div className="sx-phone-search-slot">
                <SearchField
                  inputRef={searchRef}
                  value={searchValue}
                  onChange={onSearchChange}
                  mode="add"
                  showShortcutHint={false}
                  onNavigate={onNavigate}
                  globalOpenSignal={globalSearchSignal}
                  focusSignal={phoneFocusSignal}
                  searchContext={searchContext}
                />
              </div>
            ) : (
              <span className="sx-phone-top-title">{route.screenTitle}</span>
            )}

            {route.area === 'course' && (
              <div className="sx-phone-search-slot">
                <SearchField
                  inputRef={searchRef}
                  value={searchValue}
                  onChange={onSearchChange}
                  mode="global"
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
            {settingsTabIndex >= 0 && (
              <span
                className="sx-capsule-pill sx-phone-settings-pill"
                data-ready={settingsPillReady ? 'true' : undefined}
                aria-hidden="true"
                style={{ '--sx-settings-pill-index': settingsTabIndex } as CSSProperties}
              />
            )}
            {SETTINGS_TABS.map(tab => {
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
                  <span className="sx-capsule-label">{tab.label}</span>
                </a>
              )
            })}
          </nav>
        </div>
      )}
    </div>
  )
})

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

export const PhoneBottomBar = memo(function PhoneBottomBar({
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
  const inSettingsArea = route.area === 'settings'
  const inCreate = route.area === 'create'
  // In the settings area the tab that led here stays marked; Profile when no
  // tab did (Search, the Menu, a link). Map 5. Create marks no tab.
  const activePhoneTab: PhoneTab | null = inCreate
    ? null
    : pendingTab ??
      (route.isNotHere ? null : inSettingsArea ? settingsOrigin.phoneTab : route.phoneTab)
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
                aria-current={active && !inSettingsArea ? 'page' : undefined}
                className="sx-phone-tab"
                onClick={event => {
                  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
                  event.preventDefault()
                  go(path, onTabScrollTop)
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
})
