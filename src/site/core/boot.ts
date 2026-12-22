import { prefersReducedMotion } from './theme/reducedMotion'

/**
 * The S from the first frame to the page. index.html draws it on the landscape's colours before anything has loaded;
 * when the first page is there it becomes that page's own S, wherever that one stands, and the colours clear.
 */
const CLEAR_MS = 260
const MOVE_MS = 560
const EASE = 'cubic-bezier(0.32, 0.72, 0, 1)'

/** The S of whatever screen has arrived. Home's only while it is closed: opened, it is two halves in two places. */
const LANDS_ON = '.sx-home-stage:not([data-apart]) .sx-home-mark > .sx-s, .sx-shell-mark > .sx-s, [data-boot-lands] > .sx-s'

const layer = typeof document === 'undefined' ? null : document.getElementById('boot')
let held: Promise<unknown> = Promise.resolve()

export const bootLayer = (): HTMLElement | null => (layer?.isConnected ? layer : null)

/** The S stays until this is over as well, as while the intro plays. */
export function holdBoot(until: Promise<unknown>): void {
  held = until.catch(() => undefined)
}

const nextFrame = () => new Promise(resolve => requestAnimationFrame(resolve))

/** Hands the S over to the page that is on screen now. */
export async function leaveBoot(): Promise<void> {
  const boot = bootLayer()
  if (!boot) return
  await held
  // The page's first picture is the heavy one, so the S moves after it.
  await nextFrame()
  await nextFrame()
  if (!boot.isConnected) return
  const mark = boot.querySelector<HTMLElement>('.boot-s')
  const breath = boot.querySelector<HTMLElement>('.boot-breath')
  const ground = boot.querySelector<HTMLElement>('.boot-ground')
  if (!mark || !breath || !ground || prefersReducedMotion() || document.hidden || typeof mark.animate !== 'function') return boot.remove()

  boot.style.pointerEvents = 'none'
  boot.removeAttribute('role')
  const own = [...document.querySelectorAll<HTMLElement>(LANDS_ON)].find(s => s.getBoundingClientRect().width > 0)
  const now = getComputedStyle(breath).transform
  breath.style.animation = 'none'
  const settle = breath.animate([{ transform: now }, { transform: 'none' }], { duration: MOVE_MS, easing: EASE })
  const clear = ground.animate([{ opacity: 1 }, { opacity: 0 }], { duration: CLEAR_MS, easing: 'ease-out', fill: 'forwards' })
  const moves = [settle, clear]
  if (own) {
    const from = mark.getBoundingClientRect()
    const to = own.getBoundingClientRect()
    if (Math.abs(from.left - to.left) + Math.abs(from.top - to.top) + Math.abs(from.width - to.width) > 1) {
      own.style.visibility = 'hidden'
      const move = `translate(${to.left - from.left}px, ${to.top - from.top}px) scale(${to.width / from.width})`
      moves.push(mark.animate([{ transform: 'none' }, { transform: move }], { duration: MOVE_MS, easing: EASE, fill: 'forwards' }))
    }
  } else {
    moves.push(mark.animate([{ opacity: 1 }, { opacity: 0 }], { duration: CLEAR_MS, easing: 'ease-out', fill: 'forwards' }))
  }
  mark.style.transformOrigin = '0 0'
  await Promise.allSettled(moves.filter(move => move !== settle || now !== 'none').map(move => move.finished))
  if (own) own.style.visibility = ''
  boot.remove()
  for (const move of moves) move.cancel()
  breath.style.animation = ''
  boot.style.pointerEvents = ''
}

/** Puts the S and its colours back over the page, for the intro played from Settings. */
export async function raiseBoot(): Promise<HTMLElement | null> {
  if (!layer || layer.isConnected) return null
  document.documentElement.dataset.boot = 'middle'
  document.body.append(layer)
  await layer.animate([{ opacity: 0 }, { opacity: 1 }], { duration: CLEAR_MS, easing: 'ease-out' }).finished.catch(() => undefined)
  return layer
}
