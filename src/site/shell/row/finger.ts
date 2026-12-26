import { useRef, useState, type MouseEvent, type PointerEvent, type RefObject } from 'react'

/**
 * A row under the thumb. The place touched is lit the moment it is touched, and the light follows the finger along the
 * row; the page is only put on screen once that has been seen, so a slow phone never keeps the finger waiting for an
 * answer. Each place says its name in `data-place`.
 */
export function useFinger(row: RefObject<HTMLElement | null>, path: string, choose: (id: string) => boolean) {
  /** Touched, or on its way: `from` is where it was pressed, so arriving anywhere ends it. */
  const [pressed, setPressed] = useState<{ id: string; from: string } | null>(null)
  if (pressed && pressed.from !== path) setPressed(null)
  const lifted = useRef(0)
  /** Where the finger came down, and what it is over now. */
  const finger = useRef<{ start: string; now: string } | null>(null)

  /** The same place twice is one light, so nothing is drawn again for the second. */
  const light = (id: string) => setPressed(was => (was?.id === id && was.from === path ? was : { id, from: path }))
  const go = (id: string) => {
    window.clearTimeout(lifted.current)
    // Nowhere to go: it is where you are.
    if (choose(id)) light(id)
    else setPressed(null)
  }
  const over = ({ clientX }: PointerEvent) => {
    let [best, least] = ['', Infinity]
    for (const place of row.current!.querySelectorAll<HTMLElement>('[data-place]:not([inert])')) {
      const { left, right } = place.getBoundingClientRect()
      const away = Math.abs(clientX - (left + right) / 2) - (right - left) / 2
      if (away < least) [best, least] = [place.dataset.place!, away]
    }
    return best
  }
  const lift = (event: PointerEvent) => {
    const held = finger.current
    finger.current = null
    if (!held) return
    // Let go far above the row, nothing was chosen. Let go on the place it began on, the press itself follows.
    const chosen = event.type === 'pointerup' && event.clientY > row.current!.getBoundingClientRect().top - 60
    if (chosen && held.now !== held.start) return go(held.now)
    lifted.current = window.setTimeout(() => setPressed(null), chosen ? 120 : 0)
  }

  return {
    pressed: pressed?.id,
    press: (id: string) => (event: MouseEvent) => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
      event.preventDefault()
      go(id)
    },
    follow: {
      onPointerDown: (event: PointerEvent) => {
        if (event.button !== 0) return
        window.clearTimeout(lifted.current)
        const id = over(event)
        finger.current = { start: id, now: id }
        light(id)
      },
      onPointerMove: (event: PointerEvent) => {
        if (!finger.current) return
        const id = over(event)
        if (id === finger.current.now) return
        finger.current.now = id
        light(id)
      },
      onPointerUp: lift,
      onPointerCancel: lift,
    },
  }
}
