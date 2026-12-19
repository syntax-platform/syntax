import { ArrowLeft } from 'lucide-react'
import { logInfo, logWarn } from '../core/log'
import { SiteToaster } from '../notice/SiteToaster'
import { Button } from '../ui/action'
import { CommunityBrowser } from './CommunityBrowser'
import './library.css'

/**
 * Community on its own, in a full browser window with no site bar: a stand-in for the Community website,
 * which has no address yet (DECISIONS N89). Settings keeps the same browser inside it.
 */
export function CommunityWindow({
  onNavigate,
  onNotice,
  samples,
}: {
  onNavigate: (path: string) => void
  onNotice?: (message: string) => void
  samples?: boolean
}) {
  return (
    <div className="sx-community-window" data-testid="page-community">
      <header className="sx-community-window-head">
        <Button variant="quiet" data-testid="community-window-back" onClick={() => onNavigate('/library')}>
          <ArrowLeft size={18} strokeWidth={2} aria-hidden="true" />
          Back to Syntax
        </Button>
      </header>
      <main className="sx-community-window-main">
        <h1 className="sx-community-window-title">Community</h1>
        <p className="sx-community-window-line">Lessons and bundles anyone can add to their Library.</p>
        <CommunityBrowser onNavigate={onNavigate} onNotice={onNotice} samples={samples} />
      </main>
      <SiteToaster />
    </div>
  )
}

/** Opens Community in a new browser tab. Where tabs are refused, it opens here instead, and says so in the log. */
export function openCommunityWindow(onNavigate: (path: string) => void): void {
  const address = `${window.location.pathname}${window.location.search}#/community`
  let opened: Window | null = null
  try {
    opened = window.open(address, '_blank')
  } catch {
    opened = null
  }
  if (opened) {
    opened.opener = null
    logInfo('community', 'community.window_opened', 'Opened Community in its own window.')
    return
  }
  logWarn('community', 'community.window_blocked', 'The browser kept a new window from opening, so Community opened here.')
  onNavigate('/community')
}
