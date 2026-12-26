// The number keys on a phone: they come up when a box is pressed, and go when they are pulled down.
import { useRef, type PointerEvent } from 'react'
import { prefersReducedMotion } from '../../../core/theme/reducedMotion'

/** How tall the graph was and where the step stood, before the keys came or went. */
export interface Stood { view: number; step: number }

const partsOf = (part: HTMLElement | null) => ({
  view: part?.closest('.sx-problem')?.querySelector<HTMLElement>('.sx-lesson-view') ?? null,
  step: part?.querySelector<HTMLElement>('.sx-step') ?? null,
  keys: part?.querySelector<HTMLElement>('.sx-plan-keys') ?? null,
})

export function stoodOf(part: HTMLElement | null): Stood | null {
  const { view, step } = partsOf(part)
  return view && step ? { view: view.offsetHeight, step: step.getBoundingClientRect().top } : null
}

/** The page is in its new sizes already. Its parts go there from where they stood, and the top of the graph stays. */
export function settle(part: HTMLElement | null, was: Stood | null): void {
  const { view, step, keys } = partsOf(part), now = stoodOf(part)
  if (!was || !now || !now.view || !view?.animate || prefersReducedMotion()) return
  // The origin is named for each: Safari then draws all three in the same frames, and the step does not jump back at the end.
  const transformOrigin = '50% 0'
  const comes = (part: HTMLElement | null, transform: string, opacity = 1) => part?.animate(
    [{ transformOrigin, transform, opacity }, { transformOrigin, transform: 'none', opacity: 1 }],
    { duration: 240, easing: 'cubic-bezier(.2,.8,.2,1)' },
  )
  comes(view, `scale(${was.view / now.view})`)
  comes(step, `translateY(${was.step - now.step}px)`)
  comes(keys, 'translateY(40px)', 0)
}

/** Under this it is a press on a key. */
const MEANT = 8
const FAR = 44

/** Pulled down far enough, the keys go. */
export function usePull(on: boolean, onAway: () => void) {
  const from = useRef<{ y: number; pulled: boolean } | null>(null)
  if (!on) return {}
  const end = (event: PointerEvent<HTMLElement>) => {
    const { current } = from, keys = event.currentTarget
    from.current = null
    if (!current?.pulled) return
    const far = event.clientY - current.y
    if (event.type === 'pointerup' && far > FAR) return onAway()
    keys.style.transform = ''
    if (!prefersReducedMotion()) keys.animate?.([{ transform: `translateY(${Math.max(0, far)}px)` }, { transform: 'none' }], { duration: 160, easing: 'ease-out' })
  }
  return {
    onPointerDown: (event: PointerEvent<HTMLElement>) => { from.current = event.isPrimary ? { y: event.clientY, pulled: false } : null },
    onPointerMove: (event: PointerEvent<HTMLElement>) => {
      const { current } = from
      if (!current) return
      const far = event.clientY - current.y
      if (!current.pulled && far > MEANT) {
        current.pulled = true
        event.currentTarget.setPointerCapture(event.pointerId)
      }
      if (current.pulled) event.currentTarget.style.transform = `translateY(${Math.max(0, far)}px)`
    },
    onPointerUp: end,
    onPointerCancel: end,
  }
}
