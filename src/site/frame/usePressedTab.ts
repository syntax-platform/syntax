import { useEffect, useRef, useState, type MouseEvent, type PointerEvent } from 'react'

/** A finger may stray this far above or below the bar and still be choosing a tab. */
const STRAY_PX = 48
/** The click a browser sends after a press comes well within this. */
const CLICK_MS = 500

/**
 * A tab bar that answers the finger, not the click after it. The tab under the finger is `held` from the moment it
 * lands, so the pill is on its way before the page behind it has any work to do. The finger can slide along the bar:
 * the tab under it is held instead, and letting go picks it. Sliding off the bar picks nothing.
 *
 * Put `bind` on the row. Its tabs are found by `data-tab`. A click with no press before it (a keyboard, a screen
 * reader) and a press with a modifier key are left to the tab itself.
 */
export function usePressedTab(onPick: (tab: string) => void) {
  const [held, setHeld] = useState<string | null>(null)
  const heldNow = useRef<string | null>(null)
  const pointer = useRef<number | null>(null)
  const pickedAt = useRef(-Infinity)

  const hold = (tab: string | null) => {
    heldNow.current = tab
    setHeld(tab)
  }

  const letGo = () => {
    pointer.current = null
    hold(null)
  }

  // A press cut short by leaving the app has no end of its own.
  useEffect(() => {
    const stop = () => {
      pointer.current = null
      heldNow.current = null
      setHeld(null)
    }
    window.addEventListener('blur', stop)
    return () => window.removeEventListener('blur', stop)
  }, [])

  const under = (event: PointerEvent<HTMLElement>): string | null => {
    const row = event.currentTarget.getBoundingClientRect()
    if (event.clientY < row.top - STRAY_PX || event.clientY > row.bottom + STRAY_PX) return null
    const tabs = Array.from(event.currentTarget.querySelectorAll<HTMLElement>('[data-tab]'))
    const tab = tabs.find(one => {
      const box = one.getBoundingClientRect()
      return event.clientX >= box.left && event.clientX < box.right
    })
    return tab?.dataset.tab ?? null
  }

  const bind = {
    onPointerDown: (event: PointerEvent<HTMLElement>) => {
      if (pointer.current !== null || !event.isPrimary || event.button !== 0) return
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
      const tab = under(event)
      if (tab === null) return
      pointer.current = event.pointerId
      event.currentTarget.setPointerCapture?.(event.pointerId)
      hold(tab)
    },
    onPointerMove: (event: PointerEvent<HTMLElement>) => {
      if (event.pointerId !== pointer.current) return
      const tab = under(event)
      if (tab !== heldNow.current) hold(tab)
    },
    onPointerUp: (event: PointerEvent<HTMLElement>) => {
      if (event.pointerId !== pointer.current) return
      const tab = heldNow.current
      pickedAt.current = event.timeStamp
      letGo()
      if (tab !== null) onPick(tab)
    },
    onPointerCancel: (event: PointerEvent<HTMLElement>) => {
      if (event.pointerId === pointer.current) letGo()
    },
    // The press has already been answered, so the click that follows it is not a second one.
    onClickCapture: (event: MouseEvent<HTMLElement>) => {
      if (event.timeStamp - pickedAt.current < CLICK_MS) event.preventDefault()
      pickedAt.current = -Infinity
    },
  }

  return { held, bind }
}
