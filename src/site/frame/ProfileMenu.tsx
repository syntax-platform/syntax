import { memo, useState, type ReactNode } from 'react'
import { ChevronRight, LogOut, Newspaper, Settings, ShieldCheck } from 'lucide-react'
import type { SiteAccount } from '../account'
import { useAsksPower, useRunsSyntax } from '../admin/adminPower'
import { hideAtEnd, showAtEnd, useAtEnd } from '../shell/barEnd'
import { andClose, AssignmentsPlace, BuilderTools, MenuPlace, QuickSettings, type Navigate, type ShellMenuModel } from '../shell/ShellMenu'
import { routePreloadProps } from './routePreload'

export interface ProfileMenuModel {
  /** Finished lessons, counted from the account's own data as Profile counts them. */
  stats?: { lessons: number } | null
  /** Sign out (the app's existing path). */
  onSignOut?: () => void
}

/** The round button with your picture. It opens the panel; with a modifier key it is a plain link to Profile. */
export const ProfileButton = memo(function ProfileButton({ account, ariaLabel, picture }: { account: SiteAccount; ariaLabel: string; picture: ReactNode }) {
  const open = useAtEnd('profile')
  // Asked for as the pointer comes near, so the panel does not grow a line once it is open.
  const [near, setNear] = useState(false)
  useAsksPower(account.uid ?? null, open || near)
  const toggle = () => (open ? hideAtEnd('profile') : showAtEnd('profile'))
  return (
    <a
      href="/profile"
      className="sx-profile-btn"
      data-line=""
      aria-label={ariaLabel}
      aria-haspopup="dialog"
      aria-expanded={open}
      data-open={open || undefined}
      data-testid="profile-button"
      {...routePreloadProps('/profile')}
      onClick={event => {
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
        event.preventDefault()
        toggle()
      }}
      onKeyDown={event => {
        if (event.key !== ' ' && event.key !== 'ArrowDown') return
        event.preventDefault()
        toggle()
      }}
      onPointerEnter={() => setNear(true)}
      onFocus={() => setNear(true)}
    >
      {picture}
    </a>
  )
})

/** Whether there is a way to the portal has to be known once the panel is looked at. */
function AdminPlace({ account, onNavigate }: { account: SiteAccount; onNavigate: Navigate }) {
  return useRunsSyntax(account.uid ?? null, useAtEnd('profile')) ? <MenuPlace path="/admin" icon={ShieldCheck} testId="profile-menu-admin" onNavigate={onNavigate}>Admin</MenuPlace> : null
}

/** You, which leads to your profile, and what is yours. */
export const ProfileParts = memo(function ProfileParts({ account, inAdmin, picture, stats, onSignOut, hand, onNavigate }: ProfileMenuModel & {
  account: SiteAccount
  inAdmin: boolean
  picture: ReactNode
  /** In a hand it is the one menu, so it also has what the computer's own menu holds. */
  hand?: ShellMenuModel
  onNavigate: Navigate
}) {
  const name = account.displayName?.trim() || 'Your Account'
  return (
    <>
      <div className="sx-sm-part">
        <button type="button" className="sx-sm-item is-you" aria-label={`${name}, Your Profile`} data-testid="profile-menu-profile" {...routePreloadProps('/profile')} onClick={andClose(() => onNavigate('/profile'))}>
          <span className="sx-sm-picture" aria-hidden="true">{picture}</span>
          <span className="sx-sm-who">
            <span data-testid="profile-panel-name">{name}</span>
            {stats && <span className="sx-sm-label" data-testid="profile-panel-summary">{profileSummary(stats.lessons)}</span>}
          </span>
          <ChevronRight size={18} strokeWidth={2.2} aria-hidden="true" />
        </button>
      </div>
      <nav className="sx-sm-part" aria-label="Profile">
        {hand && <AssignmentsPlace onNavigate={onNavigate} />}
        {hand
          ? <MenuPlace path="/whats-new" icon={Newspaper} testId="profile-menu-whats-new" onNavigate={onNavigate}>What's New</MenuPlace>
          : <MenuPlace path="/settings" icon={Settings} testId="profile-menu-settings" onNavigate={onNavigate}>Settings</MenuPlace>}
        {!inAdmin && <AdminPlace account={account} onNavigate={onNavigate} />}
        {onSignOut && (
          <button type="button" className="sx-sm-item" data-testid="profile-menu-sign-out" onClick={andClose(onSignOut)}>
            <LogOut size={20} strokeWidth={1.9} aria-hidden="true" />
            Sign Out
          </button>
        )}
      </nav>
      {hand && <QuickSettings menu={hand} onNavigate={onNavigate} />}
      {hand && <BuilderTools menu={hand} onNavigate={onNavigate} />}
    </>
  )
})

/** The line under your name: "12 lessons finished". */
function profileSummary(lessonsFinished: number): string {
  return lessonsFinished === 0
    ? 'No lessons finished yet'
    : `${lessonsFinished} ${lessonsFinished === 1 ? 'lesson' : 'lessons'} finished`
}
