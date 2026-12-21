import { useCallback, useEffect, useRef, useState, type MouseEvent, type PointerEvent as ReactPointerEvent } from 'react'

/** A finger may stray this far above or below the bar and still be choosing a tab. */
const STRAY_PX = 48

/**
 * A tab bar that answers the press, not the click after it. The tab under the finger or the mouse is `held` from the
 * moment it lands, so the pill is on its way before the page behind it has any work to do. Sliding along the bar holds
 * the tab under it instead, and letting go picks it. Sliding off the bar picks nothing.
 *
 * Put `bind` on the row. Its tabs are found by `data-tab`. A click with no press before it (a keyboard, a screen
 * reader) and a press with a modifier key are left to the tab itself.
 */
export function usePressedTab(onPick: (tab: string) => void) {
  const [held, setHeld] = useState<string | null>(null)
  const pick = useRef(onPick)
  pick.current = onPick
  /** Ends the press that is going on, if there is one. */
  const end = useRef<(() => void) | null>(null)
  /** The last press was ours, so the click the browser sends after it is not a second one. */
  const answered = useRef(false)

  useEffect(() => () => end.current?.(), [])

  const onPointerDown = useCallback((down: ReactPointerEvent<HTMLElement>) => {
    if (end.current || !down.isPrimary) return
    answered.current = false
    if (down.button !== 0 || down.metaKey || down.ctrlKey || down.shiftKey || down.altKey) return
    // Nothing in the bar moves under a press, so where things are is read once.
    const row = down.currentTarget.getBoundingClientRect()
    const tabs = Array.from(down.currentTarget.querySelectorAll<HTMLElement>('[data-tab]:not([inert])'), tab => ({
      key: tab.dataset.tab!,
      box: tab.getBoundingClientRect(),
    }))
    const under = (at: { clientX: number; clientY: number }) =>
      at.clientY < row.top - STRAY_PX || at.clientY > row.bottom + STRAY_PX
        ? null
        : (tabs.find(({ box }) => at.clientX >= box.left && at.clientX < box.right)?.key ?? null)

    let now = under(down)
    if (now === null) return
    setHeld(now)

    // The window hears the whole press. Safari sends the first move of a quick flick to what is under the finger, so
    // a bar that listened to itself never learned that the finger had left.
    const heard = new AbortController()
    end.current = () => {
      heard.abort()
      end.current = null
      setHeld(null)
    }
    const listen = (type: 'pointermove' | 'pointerup' | 'pointercancel', act: (event: PointerEvent) => void) =>
      window.addEventListener(type, event => event.pointerId === down.pointerId && act(event), { signal: heard.signal, capture: true })
    listen('pointermove', event => {
      const tab = under(event)
      if (tab === now) return
      now = tab
      setHeld(tab)
    })
    listen('pointerup', () => {
      answered.current = true
      end.current?.()
      if (now !== null) pick.current(now)
    })
    listen('pointercancel', () => end.current?.())
    // A press cut short by leaving the app has no end of its own.
    window.addEventListener('blur', () => end.current?.(), { signal: heard.signal })
  }, [])

  const onClickCapture = useCallback((event: MouseEvent<HTMLElement>) => {
    // A keyboard's click has no count. A slow phone may send a finger's click long after it lifted, so no clock decides.
    if (answered.current && event.detail > 0) event.preventDefault()
    answered.current = false
  }, [])

  return { held, bind: { onPointerDown, onClickCapture } }
}
