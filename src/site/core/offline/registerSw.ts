import { logDebug, logInfo, logWarn } from '../log'
import { notify } from '../../notice/notify'

export interface RegisterOfflineShellOptions {
  swUrl?: string
  allowInDev?: boolean
}

/**
 * Registers the versioned Syntax app-shell service worker so the site can
 * reload while offline. Safe on non-secure HTTP origins (no-op with debug log).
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

  const swUrl = options.swUrl ?? './sw.js'
  try {
    const registration = await navigator.serviceWorker.register(swUrl, {
      scope: './',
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
    notify("This site isn't ready to open without a connection. You can keep using it online.", {
      source: 'offline',
      tone: 'error',
      action: {
        label: 'Try Again',
        onPress: () => {
          void registerOfflineShell(options)
        },
      },
    })
    return null
  }
}
