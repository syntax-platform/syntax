import { startTransition, useCallback, useLayoutEffect, useRef, useState } from 'react'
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
 * Move the indicator on press. A committed route, including browser Back or
 * Forward, takes ownership again as soon as it differs from the origin.
 */
export function useTabIntent(currentPath: string, onNavigate: (path: string) => void) {
  const requested = useRef<PendingIntent | null>(null)
  const [pending, setPending] = useState<PendingIntent | null>(null)

  useLayoutEffect(() => {
    requested.current = null
    setPending(prev => prev?.from === currentPath ? prev : null)
  }, [currentPath])

  const go = useCallback((path: string, onReselect?: () => void) => {
    const previous = requested.current
    if (previous?.target === path) return
    if (!previous && currentPath === path && onReselect) {
      onReselect()
      return
    }

    const next = { target: path, from: currentPath }
    requested.current = next
    setPending(next)
    startTransition(() => onNavigate(path))
  }, [currentPath, onNavigate])

  const pendingPath = pending?.from === currentPath && pending.target !== currentPath
    ? pending.target
    : null
  return { pendingPath, go }
}
