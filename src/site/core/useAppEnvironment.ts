import { useEffect, useState } from 'react'
import { logChannelStartup, type SyntaxChannel } from './channel'
import { logError, setLogChannel } from './log'
import { registerOfflineShell } from './offline/registerSw'

/**
 * Wires channel logging, offline shell registration, global uncaught error reporting,
 * and browser online/offline state for the top-level app.
 */
export function useAppEnvironment(channel: SyntaxChannel, isOfflineOverride?: boolean): boolean {
  const [browserOffline, setBrowserOffline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine === false : false,
  )

  useEffect(() => {
    setLogChannel(channel)
    return () => setLogChannel(null)
  }, [channel])

  useEffect(() => {
    logChannelStartup()
    void registerOfflineShell()
  }, [])

  useEffect(() => {
    const onWindowError = (event: ErrorEvent) => {
      // The browser's own note that a size watcher skipped a frame: harmless, and not Syntax's error.
      if (/^ResizeObserver loop/.test(event.message ?? '')) return
      logError('app', 'app.window_error', event.message || 'Unhandled window error.', {
        filename: event.filename,
        lineno: event.lineno,
        colno: event.colno,
        ...(event.error instanceof Error ? { stack: event.error.stack } : {}),
      })
    }
    const onUnhandledRejection = (event: PromiseRejectionEvent) => {
      const reason =
        event.reason instanceof Error
          ? event.reason.message
          : typeof event.reason === 'string'
            ? event.reason
            : 'Unhandled promise rejection'
      logError('app', 'app.unhandled_rejection', reason, event.reason instanceof Error ? { stack: event.reason.stack } : undefined)
    }
    window.addEventListener('error', onWindowError)
    window.addEventListener('unhandledrejection', onUnhandledRejection)
    return () => {
      window.removeEventListener('error', onWindowError)
      window.removeEventListener('unhandledrejection', onUnhandledRejection)
    }
  }, [])

  useEffect(() => {
    const onOffline = () => setBrowserOffline(true)
    const onOnline = () => setBrowserOffline(false)
    window.addEventListener('offline', onOffline)
    window.addEventListener('online', onOnline)
    return () => {
      window.removeEventListener('offline', onOffline)
      window.removeEventListener('online', onOnline)
    }
  }, [])

  return isOfflineOverride ?? browserOffline
}
