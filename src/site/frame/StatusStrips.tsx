import { useEffect, useState } from 'react'
import { logInfo, logWarn } from '../core/log'

/** The lines under the bar that say something is off: no connection, or Syntax started without its tools. */
export function SiteStatusStrips({ startedWithoutExtensions, onNavigate }: { startedWithoutExtensions: boolean; onNavigate: (path: string) => void }) {
  const [isOffline, setIsOffline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine === false : false,
  )

  // Online / offline status strip with structured logging
  useEffect(() => {
    const handleOffline = () => {
      setIsOffline(true)
      logWarn('network', 'network.offline', 'Connection lost. Courses on this device still work.')
    }
    const handleOnline = () => {
      setIsOffline(false)
      logInfo('network', 'network.online', 'Connection restored.')
    }
    window.addEventListener('offline', handleOffline)
    window.addEventListener('online', handleOnline)
    return () => {
      window.removeEventListener('offline', handleOffline)
      window.removeEventListener('online', handleOnline)
    }
  }, [])

  return (
    <>
      {isOffline && (
        <div className="sx-status-strip" role="status" data-testid="offline-strip">
          <div className="sx-status-strip-inner">
            <span>You&apos;re offline. Courses on this device still work.</span>
          </div>
        </div>
      )}

      {startedWithoutExtensions && (
        <div className="sx-status-strip" role="status" data-testid="safe-mode-strip">
          <div className="sx-status-strip-inner">
            <span>Syntax couldn&apos;t start with your tools, so it started without them.</span>
            <a
              href="/settings/courses"
              className="sx-status-strip-action"
              onClick={event => {
                event.preventDefault()
                onNavigate('/settings/courses')
              }}
            >
              See Your Courses
            </a>
          </div>
        </div>
      )}
    </>
  )
}
