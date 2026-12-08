import { type KeyboardEvent, type RefObject } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { ArrowLeft, User } from 'lucide-react'
import type { SiteAccount } from '../account'
import type { SyntaxChannel } from '../channel'
import { SearchField, type SiteSearchContext } from '../components/SearchField'
import { SyntaxMark } from '../components/SyntaxMark'
import { Part, Slot } from '../slots/Part'
import type { RouteState, SettingsOrigin } from './routeState'

export interface DesktopBarProps {
  route: RouteState
  settingsOrigin: SettingsOrigin
  searchRef: RefObject<HTMLInputElement>
  searchValue: string
  onSearchChange: (next: string) => void
  onNavigate: (path: string) => void
  onTabScrollTop: () => void
  account: SiteAccount | null
  channel: SyntaxChannel
  logoTargetPath: string
  globalSearchSignal?: number
  onLibrarySearchKey?: (action: 'enter' | 'down') => void
  searchContext?: SiteSearchContext
}

const PILL_SPRING = {
  type: 'spring' as const,
  stiffness: 480,
  damping: 38,
  mass: 0.8,
}

const AREA_TRANSITION = {
  duration: 0.24,
  ease: [0.2, 0.8, 0.2, 1] as const,
}

function handleTabArrowKeys(event: KeyboardEvent<HTMLElement>) {
  if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
  const container = event.currentTarget
  const tabs = Array.from(container.querySelectorAll<HTMLElement>('[data-nav-tab]'))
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

export function DesktopBar({
  route,
  settingsOrigin,
  searchRef,
  searchValue,
  onSearchChange,
  onNavigate,
  onTabScrollTop,
  account,
  channel,
  logoTargetPath,
  globalSearchSignal,
  onLibrarySearchKey,
  searchContext,
}: DesktopBarProps) {
  const isSettingsArea = route.area === 'settings'
  const isProfile = route.cleanPath === '/profile'
  const searchMode =
    route.cleanPath === '/library'
      ? 'library'
      : route.cleanPath === '/add'
        ? 'add'
        : 'global'

  const profileInitial = account?.displayName?.trim().charAt(0).toUpperCase() || null

  function handleTabClick(path: string, isCurrent: boolean) {
    if (isCurrent) {
      onTabScrollTop()
      return
    }
    onNavigate(path)
  }

  return (
    <header className="sx-desk-bar" data-testid="desktop-bar">
      <div className="sx-desk-bar-inner">
        <div className="sx-desk-bar-left">
          <SyntaxMark
            channel={channel}
            targetPath={logoTargetPath}
            onNavigate={onNavigate}
          />

          <Part
            id="frame.nav@1"
            model={{ route, onNavigate, isPhone: false }}
            className="sx-part-token-scope"
          >
            <div className="sx-desk-nav-stage">
            <AnimatePresence mode="wait" initial={false}>
              {isSettingsArea ? (
                <motion.div
                  key="desk-settings-nav"
                  className="sx-desk-settings-group"
                  initial={{ opacity: 0, x: 12 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: 12 }}
                  transition={AREA_TRANSITION}
                >
                  <button
                    type="button"
                    className="sx-back-bubble sx-pressable"
                    aria-label={`Back to ${settingsOrigin.label}`}
                    data-testid="settings-back-bubble"
                    onClick={() => onNavigate(settingsOrigin.path)}
                  >
                    <ArrowLeft size={15} strokeWidth={2} aria-hidden="true" />
                    <span className="sx-back-bubble-label">{settingsOrigin.label}</span>
                  </button>

                  <nav
                    className="sx-capsule"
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
                          className="sx-capsule-item"
                          onClick={event => {
                            if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
                              return
                            }
                            event.preventDefault()
                            handleTabClick(tab.path, active)
                          }}
                        >
                          {active && (
                            <motion.span
                              layoutId="desk-settings-pill"
                              className="sx-capsule-pill"
                              data-place="inside"
                              data-testid="active-tab-pill"
                              transition={PILL_SPRING}
                            />
                          )}
                          <span className="sx-capsule-label">{tab.label}</span>
                        </a>
                      )
                    })}
                  </nav>
                </motion.div>
              ) : (
                <motion.nav
                  key="desk-main-nav"
                  className="sx-capsule"
                  aria-label="Main"
                  initial={{ opacity: 0, x: -12 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -12 }}
                  transition={AREA_TRANSITION}
                  onKeyDown={handleTabArrowKeys}
                >
                  {(
                    [
                      { id: 'home', label: 'Home', path: '/' },
                      { id: 'library', label: 'Library', path: '/library' },
                    ] as const
                  ).map(tab => {
                    const active = route.mainTab === tab.id
                    return (
                      <a
                        key={tab.id}
                        href={`#${tab.path}`}
                        data-nav-tab={tab.id}
                        data-active={active || undefined}
                        aria-current={active ? 'page' : undefined}
                        className="sx-capsule-item"
                        onClick={event => {
                          if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
                            return
                          }
                          event.preventDefault()
                          handleTabClick(tab.path, active)
                        }}
                      >
                        {active && (
                          <motion.span
                            layoutId="desk-main-pill"
                            className="sx-capsule-pill"
                            data-place="inside"
                            data-testid="active-tab-pill"
                            transition={PILL_SPRING}
                          />
                        )}
                        <span className="sx-capsule-label">{tab.label}</span>
                      </a>
                    )
                  })}

                  {route.area === 'course' && route.courseId && route.courseName && (
                    <a
                      href={`#/course/${encodeURIComponent(route.courseId)}`}
                      data-nav-tab="course"
                      data-active="true"
                      aria-current="page"
                      title={route.courseName}
                      className="sx-capsule-item sx-tab-item-course"
                      onClick={event => {
                        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
                          return
                        }
                        event.preventDefault()
                        onTabScrollTop()
                      }}
                    >
                      <motion.span
                        layoutId="desk-main-pill"
                        className="sx-capsule-pill"
                        data-place="inside"
                        data-testid="active-tab-pill"
                        transition={PILL_SPRING}
                      />
                      <span className="sx-capsule-label sx-tab-label-course">{route.courseName}</span>
                    </a>
                  )}
                </motion.nav>
              )}
            </AnimatePresence>
            </div>
          </Part>
        </div>

        <div className="sx-desk-bar-right">
          <SearchField
            inputRef={searchRef}
            value={searchValue}
            onChange={onSearchChange}
            mode={searchMode}
            showShortcutHint={true}
            onNavigate={onNavigate}
            globalOpenSignal={globalSearchSignal}
            onLibraryKeyAction={onLibrarySearchKey}
            searchContext={searchContext}
          />

          <Slot id="frame.bar.end@1" model={{}} className="sx-bar-end-slot" />

          <a
            href="#/profile"
            className="sx-profile-btn sx-pressable"
            aria-label={account ? 'Profile' : 'Profile, signed out'}
            aria-current={isProfile ? 'page' : undefined}
            data-active={isProfile || undefined}
            data-testid="profile-button"
            onClick={event => {
              if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
              event.preventDefault()
              handleTabClick('/profile', isProfile)
            }}
          >
            {account?.avatarUrl ? (
              <img
                src={account.avatarUrl}
                alt=""
                className="sx-profile-avatar"
              />
            ) : profileInitial ? (
              <span className="sx-profile-initial" aria-hidden="true">
                {profileInitial}
              </span>
            ) : (
              <User size={18} strokeWidth={1.85} aria-hidden="true" />
            )}
          </a>
        </div>
      </div>
    </header>
  )
}
