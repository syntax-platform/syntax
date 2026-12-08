import { startTransition, useCallback, useEffect, useState } from 'react'
import type { PhoneTab } from './routeState'

interface PendingIntent {
  target: string
  from: string
}

export function pathToPhoneTab(path: string | null): PhoneTab | null {
  if (path === '/' || path === '/welcome') return 'home'
  if (path === '/library') return 'library'
  if (path === '/profile') return 'profile'
  return null
}

/**
 * Single source of truth for tab navigation intent.
 *
 * Pressing a tab marks it active immediately (moving the compositor pill in
 * the same frame) and schedules `onNavigate` in a React transition so the
 * click handler never stalls the pill. The pressed tab remains active until
 * the router's `currentPath` agrees with the target (or an external non-tab
 * route takes over), so the active tab never flips back for a frame.
 */
export function useTabIntent(currentPath: string, onNavigate: (path: string) => void) {
  const [pending, setPending] = useState<PendingIntent | null>(null)

  useEffect(() => {
    if (!pending) return
    if (currentPath === pending.target) {
      // `pendingPath` is already derived as null when currentPath === pending.target,
      // so skip calling setPending(null) here to avoid a redundant post-switch re-render.
      return
    }
    // If an external navigation moved to a non-tab route (e.g. /settings or /course/...),
    // release the pending tab intent so the route owns the active state again.
    if (currentPath !== pending.from && pathToPhoneTab(currentPath) === null) {
      setPending(null)
    }
  }, [currentPath, pending])

  const go = useCallback(
    (path: string) => {
      if (path === currentPath) {
        setPending(prev => (prev ? null : prev))
        onNavigate(path)
        return
      }
      setPending({ target: path, from: currentPath })
      startTransition(() => {
        onNavigate(path)
      })
    },
    [currentPath, onNavigate],
  )

  const pendingPath = pending && pending.target !== currentPath ? pending.target : null

  return { pendingPath, go }
}
