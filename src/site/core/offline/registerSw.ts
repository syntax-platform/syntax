import { logDebug, logInfo, logWarn } from '../log'

export interface RegisterOfflineShellOptions {
  allowInDev?: boolean
}

/**
 * Registers the versioned Syntax app-shell service worker so the site can
 * reload while offline. Its address is the app's own, not the page's, so opening Syntax on a lesson registers it too. Safe on non-secure HTTP origins (no-op with debug log).
 */
export async function registerOfflineShell(
  options: RegisterOfflineShellOptions = {},
): Promise<ServiceWorkerRegistration | null> {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return null
  }
  if (!options.allowInDev && (import.meta.env.DEV || import.meta.env.MODE === 'test')) {
    return null
  }
  if (!('serviceWorker' in navigator) || !navigator.serviceWorker) {
    logDebug(
      'offline',
      'offline.sw_unsupported',
      'Service worker is unavailable in this browser context.',
    )
    return null
  }

  try {
    const registration = await navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`, {
      scope: import.meta.env.BASE_URL,
      updateViaCache: 'none',
    })
    logInfo('offline', 'offline.sw_registered', 'Offline app-shell service worker registered.', {
      scope: registration.scope,
    })

    registration.addEventListener('updatefound', () => {
      const installing = registration.installing
      if (!installing) return
      logInfo('offline', 'offline.sw_update_found', 'Downloading updated offline app shell.')
      installing.addEventListener('statechange', () => {
        if (installing.state === 'installed' && navigator.serviceWorker.controller) {
          logInfo('offline', 'offline.sw_updated', 'Updated offline app shell is ready.')
        }
      })
    })

    return registration
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error)
    logWarn('offline', 'offline.sw_register_failed', 'Could not register the offline app-shell service worker.', {
      reason,
    })
    return null
  }
}
