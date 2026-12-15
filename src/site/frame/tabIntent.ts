import { startTransition, useCallback, useLayoutEffect, useRef, useState } from 'react'
import type { PhoneTab } from './routeState'

interface PendingIntent {
  target: string
  from: string
}

export function pathToPhoneTab(path: string | null): PhoneTab | null {
  if (path === '/' || path === '/welcome') return 'home'
  if (path === '/library' || path === '/installed' || path === '/others' || path?.startsWith('/school/')) return 'library'
  if (path === '/profile') return 'profile'
  return null
}

/**
 * Move the indicator on press. A committed route, including browser Back or
 * Forward, owns the indicator as soon as it differs from the departure route.
 */
export function useTabIntent(currentPath: string, onNavigate: (path: string) => void) {
  const requested = useRef<PendingIntent | null>(null)
  const [pending, setPending] = useState<PendingIntent | null>(null)

  useLayoutEffect(() => {
    if (requested.current && requested.current.from !== currentPath) {
      requested.current = null
      setPending(null)
    }
  }, [currentPath])

  const go = useCallback(
    (path: string, onReselect?: () => void) => {
      const previous = requested.current
      if (path === currentPath) {
        if (!previous && onReselect) {
          onReselect()
          return
        }
        requested.current = null
        setPending(null)
      } else if (previous?.target === path) {
        // The indicator is already on this tab, but the route may not have
        // followed (a press that landed during another move). Ask again.
      } else {
        const next = { target: path, from: currentPath }
        requested.current = next
        setPending(next)
      }
      startTransition(() => onNavigate(path))
    },
    [currentPath, onNavigate],
  )

  const pendingPath = pending?.from === currentPath ? pending.target : null
  return { pendingPath, go }
}
