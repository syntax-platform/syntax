import { useEffect } from 'react'
import { logWarn } from '../log'

interface NavigateProps {
  onNavigate: (path: string) => void
}

export function ProfilePlaceholder({ onNavigate }: NavigateProps) {
  return (
    <section className="sx-placeholder-stack" data-testid="page-profile">
      <div className="sx-page-header">
        <h1 className="sx-page-title">Profile</h1>
        <a
          href="#/settings"
          className="sx-page-action-link sx-desk-only-action sx-pressable"
          data-testid="profile-settings-link"
          onClick={event => {
            if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
            event.preventDefault()
            onNavigate('/settings')
          }}
        >
          Settings
        </a>
      </div>
      <p className="sx-placeholder-copy">
        Profile is being rebuilt. Your progress, account and what is saved on this device will live
        here.
      </p>
    </section>
  )
}

export function NotHerePage({
  path,
  onNavigate,
}: NavigateProps & { path: string }) {
  useEffect(() => {
    logWarn('router', 'route.not_found', `No screen matched "${path}".`, { path })
  }, [path])

  return (
    <section className="sx-state-block" data-testid="page-not-here">
      <h1 className="sx-state-heading">There&apos;s nothing at this address.</h1>
      <p className="sx-state-copy">It may have moved, or the link may be wrong.</p>
      <div className="sx-state-actions">
        <a
          href="#/"
          className="sx-site-btn-primary sx-pressable"
          onClick={event => {
            if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
            event.preventDefault()
            onNavigate('/')
          }}
        >
          Go Home
        </a>
        <a
          href="#/library"
          className="sx-btn-outline sx-pressable"
          onClick={event => {
            if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
            event.preventDefault()
            onNavigate('/library')
          }}
        >
          Open your Library
        </a>
      </div>
    </section>
  )
}
