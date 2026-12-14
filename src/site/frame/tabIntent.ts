import { startTransition, useCallback, useLayoutEffect, useRef, useState } from 'react'
import type { PhoneTab } from './routeState'

interface PendingIntent {
  target: string
  from: string
  /** Tabs pressed earlier in the same quick run. Their routes may still land first and must not undo the last press. */
  passed: string[]
}

export function pathToPhoneTab(path: string | null): PhoneTab | null {
  if (path === '/' || path === '/welcome') return 'home'
  if (path === '/library') return 'library'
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
    const intent = requested.current
    if (!intent || intent.from === currentPath) return
    if (intent.target !== currentPath && intent.passed.includes(currentPath)) {
      // An earlier press landed on the way: the indicator stays on the last press, which is still coming.
      const next = { ...intent, from: currentPath, passed: intent.passed.filter(path => path !== currentPath) }
      requested.current = next
      setPending(next)
      return
    }
    requested.current = null
    setPending(null)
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
        const passed = previous ? [...previous.passed, previous.target].filter(item => item !== path) : []
        const next = { target: path, from: currentPath, passed }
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
