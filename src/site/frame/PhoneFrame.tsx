import { memo, type CSSProperties, type RefObject } from 'react'
import { ArrowLeft, User } from 'lucide-react'
import { useReducedMotion } from 'framer-motion'
import type { SyntaxChannel } from '../core/channel'
import { HomeTabIcon, LibraryTabIcon } from '../components/FrameIcons'
import type { SiteAccount } from '../account'
import type { LessonTab } from './lessonTab'
import { ProfileButtonSema } from './DesktopBar'
import type { SemaExpressionName, SemaShapeName } from '../sema/bloub'
import { DEFAULT_SEMA_EXPRESSION, DEFAULT_SEMA_SHAPE } from '../settings/settingsModel'
import { SearchField, type SiteSearchContext } from '../components/SearchField'
import { SyntaxMark } from '../components/SyntaxMark'
import { Part, Slot } from '../slots/Part'
import { IconButton } from '../ui/action'
import { profileTabOf, type CourseOrigin, type RouteState, type SettingsOrigin } from './routeState'
import { PhoneSettingsButton } from './PhoneSettingsButton'
import { useNameOnScreen } from './useNameOnScreen'
import { SiteMenu, type SiteMenuModel } from './SiteMenu'
import { SubSitePhoneBar, subSiteOf } from './SubSiteBar'
import { AiActivityButton } from '../ai/AiActivityButton'
import { useTabIntent } from './tabIntent'
import { SchoolCrest } from '../student/TeacherAvatar'
import { tabOfPath, useMainTabs, type MainTabKey } from './mainTabs'
import { Tab, Tabs } from '../ui/tabs'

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
  /** Profile sits at the right of the phone top bar (AGREED.md R2). */
  account?: SiteAccount | null
  isDemo?: boolean
  semaShape?: SemaShapeName
  semaExpression?: SemaExpressionName
}

export interface PhoneBottomBarProps {
  route: RouteState
  lesson: LessonTab | null
  settingsOrigin: SettingsOrigin
  hidden: boolean
  onNavigate: (path: string) => void
  onTabScrollTop: () => void
  pendingPath?: string | null
  onTabGo?: (path: string, onReselect?: () => void) => void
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
  account = null,
  isDemo = false,
  semaShape = DEFAULT_SEMA_SHAPE,
  semaExpression = DEFAULT_SEMA_EXPRESSION,
}: PhoneTopBarProps) {
  const reducedMotion = useReducedMotion() ?? false
  // A course page shows its name big in its own panel: the bar's copy waits until that scrolls away.
  const nameOnScreen = useNameOnScreen(route.area === 'course' ? 'course-title' : null, route.cleanPath)
  const isPrimaryTop =
    !route.isNotHere &&
    (route.cleanPath === '/' ||
      route.cleanPath === '/welcome' ||
      route.cleanPath === '/library' ||
      Boolean(route.schoolId) ||
      profileTabOf(route.cleanPath) !== null)

  const isSettingsArea = route.area === 'settings'
  const subSite = subSiteOf(route)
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

  // One button, your picture: it opens the menu, which is also your profile menu (DECISIONS N104).
  const profileButton = menu ? (
    <SiteMenu
      {...menu}
      onNavigate={onNavigate}
      path={route.cleanPath}
      placement="phone"
      face={{
        content: (
          <ProfileFace
            account={account}
            isDemo={isDemo}
            showSema={menu.showSema}
            shape={semaShape}
            expression={semaExpression}
            reducedMotion={reducedMotion}
          />
        ),
        label: isDemo ? 'Menu and profile, demo account' : account ? 'Menu and profile' : 'Menu, sign in',
        active: profileTabOf(route.cleanPath) !== null,
      }}
    />
  ) : (
    <PhoneProfileButton
      account={account}
      isDemo={isDemo}
      showSema={true}
      shape={semaShape}
      expression={semaExpression}
      reducedMotion={reducedMotion}
      active={profileTabOf(route.cleanPath) !== null}
      onNavigate={onNavigate}
    />
  )

  if (subSite) {
    return <SubSitePhoneBar site={subSite} route={route} onNavigate={onNavigate} menu={menu} />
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
            <div
              className="sx-phone-search-slot"
              data-search-away={route.cleanPath === '/library' || undefined}
            >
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
            <Slot id="frame.bar.end@1" model={{}} className="sx-bar-end-slot" />
            <PhoneSettingsButton open={false} onPress={() => onNavigate('/settings')} />
            {profileButton}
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
              <span className="sx-phone-top-title" data-waiting={nameOnScreen || undefined} aria-hidden={nameOnScreen || undefined}>
                {route.screenTitle}
              </span>
            )}

            {/* In Settings its gear stays where it was, now on its plate: pressing it again goes back. */}
            {route.cleanPath.startsWith('/settings') && (
              <>
                <PhoneSettingsButton open onPress={() => onNavigate(backTarget.path)} />
                {profileButton}
              </>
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
        <AiActivityButton onNavigate={onNavigate} placement="phone" />
      </header>

    </div>
  )
})

function PhoneProfileButton({
  account,
  isDemo,
  showSema,
  shape,
  expression,
  reducedMotion,
  active,
  onNavigate,
}: {
  account: SiteAccount | null
  isDemo: boolean
  showSema: boolean
  shape: SemaShapeName
  expression: SemaExpressionName
  reducedMotion: boolean
  active: boolean
  onNavigate: (path: string) => void
}) {
  return (
    <a
      href="#/profile"
      className="sx-profile-btn sx-phone-profile-btn"
      aria-label={isDemo ? 'Profile, demo account' : account ? 'Profile' : 'Profile, sign in'}
      aria-current={active ? 'page' : undefined}
      data-active={active || undefined}
      data-testid="phone-profile-button"
      onClick={event => {
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
        event.preventDefault()
        onNavigate('/profile')
      }}
    >
      <ProfileFace
        account={account}
        isDemo={isDemo}
        showSema={showSema}
        shape={shape}
        expression={expression}
        reducedMotion={reducedMotion}
      />
    </a>
  )
}

/** What the phone's profile button shows: your picture, your Sema, your initial, or a sign-in mark. */
function ProfileFace({
  account,
  isDemo,
  showSema,
  shape,
  expression,
  reducedMotion,
}: {
  account: SiteAccount | null
  isDemo: boolean
  showSema: boolean
  shape: SemaShapeName
  expression: SemaExpressionName
  reducedMotion: boolean
}) {
  const signedOut = !account && !isDemo
  const initial = account?.displayName?.trim().charAt(0).toUpperCase() || null
  return (
    <>
    {signedOut ? (
      <>
        <User size={19} strokeWidth={1.85} aria-hidden="true" className="sx-profile-signed-out-icon" />
        <span className="sx-profile-sign-in-dot" aria-hidden="true" />
      </>
    ) : account?.avatarUrl ? (
      <img src={account.avatarUrl} alt="" className="sx-profile-avatar" />
    ) : showSema ? (
      <ProfileButtonSema reducedMotion={reducedMotion} shape={shape} expression={expression} />
    ) : initial ? (
      <span className="sx-profile-initial" aria-hidden="true">{initial}</span>
    ) : (
      <User size={18} strokeWidth={1.85} aria-hidden="true" />
    )}
    </>
  )
}

/**
 * The phone's bottom bar: the same tabs as the desktop bar, in equal columns, so it never scrolls and never
 * pushes a tab off the screen. Profile lives in the top bar. It slides away inside the lesson player and
 * while the keyboard is up.
 */
export const PhoneBottomBar = memo(function PhoneBottomBar({
  route,
  lesson,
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
  const tabs = useMainTabs(route)
  const inSettingsArea = route.area === 'settings'
  const routeKey: MainTabKey | null = route.isNotHere
    ? null
    : lesson
      ? lesson.parent
      : tabOfPath(inSettingsArea ? settingsOrigin.path : route.cleanPath)
  const activeKey: MainTabKey | null = subSiteOf(route) ? null : pendingPath ? tabOfPath(pendingPath) : routeKey

  return (
    <div className="sx-phone-bottom-dock" data-testid="phone-bottom-bar" data-hidden={hidden || undefined} aria-hidden={hidden || undefined} inert={hidden || undefined}>
      <div className="sx-phone-bottom-fade" aria-hidden="true" />
      <Part
        id="frame.phone-nav@1"
        model={{ route, onNavigate, isPhone: true }}
        className="sx-part-token-scope"
      >
        <div className="sx-phone-bottom-row">
          <Tabs
            as="nav"
            active={activeKey}
            pillTestId="phone-active-pill"
            className="sx-phone-bottom-bar"
            aria-label="Main"
            style={{ '--sx-tab-count': tabs.length } as CSSProperties}
          >
            {tabs.map(tab => {
              const active = activeKey === tab.key
              const Icon = tab.key === 'home' ? HomeTabIcon : LibraryTabIcon
              return (
                <Tab
                  key={tab.key}
                  value={tab.key}
                  href={`#${tab.path}`}
                  data-nav-tab={tab.key}
                  // Lit for a lesson or Settings opened from it, but then it is not the page you are on.
                  aria-current={active && !inSettingsArea && !lesson ? 'page' : undefined}
                  className="sx-phone-tab"
                  onPick={() => go(tab.path, onTabScrollTop)}
                >
                  <span className="sx-phone-tab-content">
                    <span className="sx-phone-tab-icon" aria-hidden="true">
                      {tab.school ? <SchoolCrest school={tab.school} size={20} /> : <Icon filled={active} />}
                    </span>
                    <span className="sx-phone-tab-label">{tab.label}</span>
                  </span>
                </Tab>
              )
            })}
          </Tabs>
        </div>
      </Part>
    </div>
  )
})
