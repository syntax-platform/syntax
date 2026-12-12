import { logWarn } from '../../core/log'

interface SavedScrollLockState {
  scrollX: number
  scrollY: number
  bodyPosition: string
  bodyTop: string
  bodyLeft: string
  bodyRight: string
  bodyWidth: string
  bodyOverflow: string
  bodyOverscroll: string
  htmlOverflow: string
  htmlOverscroll: string
  touchMoveListener: (event: TouchEvent) => void
}

let activeLocks = 0
let savedState: SavedScrollLockState | null = null

function findScrollableAncestor(target: EventTarget | null): HTMLElement | null {
  let node = target instanceof HTMLElement ? target : null
  while (node && node !== document.body && node !== document.documentElement) {
    if (node.dataset.dialogScrollAllow === 'true') {
      if (node.scrollHeight > node.clientHeight + 1) {
        return node
      }
      return null
    }
    node = node.parentElement
  }
  return null
}

/**
 * Locks page scrolling while a modal dialog is open, using the position:fixed
 * pattern plus a non-passive touchmove guard so iOS Safari and touch browsers
 * cannot scroll the underlying page through the backdrop.
 */
export function lockBodyScroll(): () => void {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return () => {}
  }

  activeLocks += 1
  if (activeLocks === 1) {
    const html = document.documentElement
    const body = document.body
    const scrollX = window.scrollX || window.pageXOffset || 0
    const scrollY = window.scrollY || window.pageYOffset || 0

    const touchMoveListener = (event: TouchEvent) => {
      // Allow pinch zoom (multi-touch) for accessibility.
      if (event.touches.length > 1) return
      const scrollable = findScrollableAncestor(event.target)
      if (!scrollable) {
        event.preventDefault()
      }
    }

    savedState = {
      scrollX,
      scrollY,
      bodyPosition: body.style.position,
      bodyTop: body.style.top,
      bodyLeft: body.style.left,
      bodyRight: body.style.right,
      bodyWidth: body.style.width,
      bodyOverflow: body.style.overflow,
      bodyOverscroll: body.style.overscrollBehavior,
      htmlOverflow: html.style.overflow,
      htmlOverscroll: html.style.overscrollBehavior,
      touchMoveListener,
    }

    html.style.overflow = 'hidden'
    html.style.overscrollBehavior = 'none'
    body.style.position = 'fixed'
    body.style.top = `-${scrollY}px`
    body.style.left = '0'
    body.style.right = '0'
    body.style.width = '100%'
    body.style.overflow = 'hidden'
    body.style.overscrollBehavior = 'none'

    document.addEventListener('touchmove', touchMoveListener, { passive: false })
  }

  let released = false
  return () => {
    if (released) return
    released = true
    activeLocks = Math.max(0, activeLocks - 1)
    if (activeLocks === 0 && savedState) {
      const state = savedState
      savedState = null
      const html = document.documentElement
      const body = document.body

      document.removeEventListener('touchmove', state.touchMoveListener)

      html.style.overflow = state.htmlOverflow
      html.style.overscrollBehavior = state.htmlOverscroll
      body.style.position = state.bodyPosition
      body.style.top = state.bodyTop
      body.style.left = state.bodyLeft
      body.style.right = state.bodyRight
      body.style.width = state.bodyWidth
      body.style.overflow = state.bodyOverflow
      body.style.overscrollBehavior = state.bodyOverscroll

      try {
        window.scrollTo(state.scrollX, state.scrollY)
      } catch (err) {
        logWarn('ui', 'dialog.scroll_restore_failed', 'Could not restore scroll position after dialog closed.', {
          error: err instanceof Error ? err.message : String(err),
        })
      }
    }
  }
}
