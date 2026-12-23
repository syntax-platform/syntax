// Where Syntax is run: a place of its own, outside the learner's app, with the whole window. The server refuses everyone who does not run it on every single call; to them this page says what
// any wrong address says. How it is run: docs/running/admin.md.
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import type { ChangeName, Power } from './contract'
import { useAccountState } from '../account/accountState'
import { getChannel } from '../core/channel'
import { usePageEscape } from '../core/escape'
import { logWarn } from '../core/log'
import { SitePageErrorBoundary } from '../frame/PageError'
import type { ProfileMenuModel } from '../frame/ProfileMenu'
import { holdDepth } from '../frame/usePageDepth'
import { notify } from '../notice/notify'
import { SiteToaster } from '../notice/SiteToaster'
import { returnedDepth, type NavigateOptions } from '../shell/place'
import { PageWait } from '../ui/loading'
import { useMedia } from '../ui/useMedia'
import { changeAdmin, refreshAdmin, useMissed, useRead } from './adminData'
import { AdminBar, AdminPlaces } from './AdminBar'
import { AdminHostProvider } from './AdminHost'
import type { AdminPlace } from './adminPath'
import { askAgain, useAdminPower } from './adminPower'
import { AskSheet, type Ask } from './AskSheet'
import { Courses } from './Courses'
import { Inbox } from './Inbox'
import { Overview } from './Overview'
import { People } from './People'
import { Record } from './Record'
import './admin.css'

const FRESH_MS = 60_000

interface AdminPageProps {
  place: AdminPlace
  path: string
  profileMenu: ProfileMenuModel
  onNavigate: (path: string, options?: NavigateOptions) => void
  onLeave: () => void
  /** What everyone else finds at this address. */
  notHere: ReactNode
  /** The builder's own windows. */
  children?: ReactNode
}

export function AdminPage({ notHere, ...props }: AdminPageProps) {
  const { account } = useAccountState()
  const uid = account?.uid ?? null
  const power = useAdminPower(uid, true)
  if (power === null) return notHere
  if (power === undefined) return <main className="adm-asking"><PageWait onTryAgain={() => uid && askAgain(uid)} /></main>
  return <Portal {...props} power={power} />
}

function Portal({ place, path, power, profileMenu, onNavigate, onLeave, children }: Omit<AdminPageProps, 'notHere'> & { power: Power }) {
  const wide = useMedia('(min-width: 900px)')
  const channel = getChannel()
  const [asked, setAsked] = useState<Ask | null>(null)
  const missed = useMissed()
  const { value: overview } = useRead('overview', { days: 30 })
  const waiting = overview ? overview.waiting.courses + overview.waiting.reports + overview.waiting.requests : 0

  // Its places are one page to the frame, so each opens at its own top here, and on the way back where it was left.
  const shown = useRef(path)
  useLayoutEffect(() => {
    if (shown.current === path) return
    shown.current = path
    const top = returnedDepth() ?? 0
    window.scrollTo({ top })
    return holdDepth(top)
  }, [path])

  // It is left open on a second screen: what it says stays true, and nothing is asked for while nobody looks.
  useEffect(() => {
    const fresh = () => document.visibilityState === 'visible' && refreshAdmin()
    const timer = window.setInterval(fresh, FRESH_MS)
    document.addEventListener('visibilitychange', fresh)
    return () => {
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', fresh)
    }
  }, [])

  const act = useCallback(async (name: ChangeName, input: object, said: string): Promise<boolean> => {
    const reply = await changeAdmin(name, input)
    if (!reply.ok) {
      logWarn('admin', 'admin.refused', reply.say, { action: name, status: reply.status })
      notify(reply.say, { tone: 'error' })
      return false
    }
    const { value } = reply
    notify(said, {
      tone: 'success',
      ...(value.done && value.canUndo ? { action: { label: 'Undo', onPress: () => void act('undo_action', { actionId: value.actionId }, 'Undone') } } : {}),
    })
    return true
  }, [])
  const host = useMemo(() => ({ power, path, wide, go: onNavigate, act, ask: setAsked }), [power, path, wide, onNavigate, act])
  usePageEscape(place.id !== null && !wide ? () => onNavigate(`/admin/${place.tab}`) : onLeave)

  return (
    <AdminHostProvider value={host}>
      <div className="adm" data-testid="page-admin">
        <a href="#admin-content" className="sx-skip-link">Skip to content</a>
        <AdminBar place={place} profileMenu={profileMenu} onLeave={onLeave} />
        <AdminPlaces place={place} waiting={waiting} />
        <main id="admin-content" className="adm-sheet" tabIndex={-1}>
          <h1 className="sx-sr-only">Admin</h1>
          {missed && <p className="adm-missed" role="status">No answer just now. This is from before. <button type="button" onClick={refreshAdmin}>Try Again</button></p>}
          <SitePageErrorBoundary resetKey={path} channel={channel} isHome={false} onGoHome={onLeave} onOpenLibrary={() => onNavigate('/library')}>
            <div className="adm-place" key={place.tab}>
              {place.tab === 'overview' && <Overview />}
              {place.tab === 'inbox' && <Inbox id={place.id} />}
              {place.tab === 'people' && <People id={place.id} />}
              {place.tab === 'courses' && <Courses id={place.id} />}
              {place.tab === 'record' && <Record />}
            </div>
          </SitePageErrorBoundary>
        </main>
        <SiteToaster foot="calc(72px + env(safe-area-inset-bottom, 0px))" />
        {children}
        <AskSheet ask={asked} onClose={() => setAsked(null)} act={act} />
      </div>
    </AdminHostProvider>
  )
}
