import { memo, useEffect, useState } from 'react'
import { logInfo, logWarn } from '../core/log'

/** The line under the bar that says something is off: no connection. */
export const SiteStatusStrips = memo(function SiteStatusStrips() {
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

  if (!isOffline) return null
  return (
    <div className="sx-status-strip" role="status" data-testid="offline-strip">
      <div className="sx-status-strip-inner">
        <span>You&apos;re offline. Courses on this device still work.</span>
      </div>
    </div>
  )
})
