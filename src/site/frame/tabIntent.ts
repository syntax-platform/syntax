import { useCallback, useEffect, useState } from 'react'

/**
 * Makes a tab answer the press at once. The pressed tab becomes active right
 * away, so its pill starts sliding on the compositor, and the page swap (the
 * costly render) runs a frame later. Without this the pill waited for the new
 * page to mount before it moved, which read as lag.
 *
 * Tests run the swap immediately, so they keep their synchronous navigation.
 */
const DEFER_SWAP = import.meta.env.MODE !== 'test'

export function useTabIntent(currentPath: string, onNavigate: (path: string) => void) {
  const [pendingPath, setPendingPath] = useState<string | null>(null)

  useEffect(() => {
    setPendingPath(null)
  }, [currentPath])

  const go = useCallback(
    (path: string) => {
      if (!DEFER_SWAP || typeof requestAnimationFrame !== 'function') {
        onNavigate(path)
        return
      }
      setPendingPath(path)
      // Two frames: the first paints the tab change, the second starts the swap.
      requestAnimationFrame(() => requestAnimationFrame(() => onNavigate(path)))
    },
    [onNavigate],
  )

  return { pendingPath, go }
}
