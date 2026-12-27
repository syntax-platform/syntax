import { startSynced } from '../ui/motion/clock'
import { isWaiting, restoreDepths } from './refresh'
import { prefersReducedMotion } from './theme/reducedMotion'
import { sceneArrived } from '../shell/space/scenes'

/**
 * The S from the first frame to the page. index.html draws it on the landscape's colours before anything has loaded;
 * when the first page is there it becomes that page's own S, wherever that one stands, and the colours clear.
 */
const CLEAR_MS = 260
const MOVE_MS = 560
const PAST_MS = 160
const EASE = 'cubic-bezier(0.32, 0.72, 0, 1)'

/** Home's S while it is closed (opened, it is two halves in two places), or the sign-in screen's. */
const LANDS_ON = '.sx-dock[data-at="closed"] .sx-home-mark > .sx-s, .sx-shell-mark > .sx-s, [data-boot-lands] > .sx-s'
/** The longest a page that is there itself stays behind the S for what it still has to ask for. */
const WHOLE_MOST_MS = 2500

const layer = typeof document === 'undefined' ? null : document.getElementById('boot')
let held: Promise<unknown> = Promise.resolve()
const scene = layer ? sceneArrived() : undefined

export const bootLayer = (): HTMLElement | null => (layer?.isConnected ? layer : null)

/** The S stays until this is over as well, as while the intro plays. */
export function holdBoot(until: Promise<unknown>): void {
  held = until.catch(() => undefined)
}

/** The browser may stop drawing while it still shows the page before, so a frame is never waited for without an end. */
const nextFrame = () =>
  new Promise<void>(resolve => {
    requestAnimationFrame(() => resolve())
    window.setTimeout(resolve, 50)
  })

/** What the page would play as it arrives is over: on a refresh it never left. What the S's own screen was still going to say
 *  (that it takes long) is never said. */
function finishArrivals(boot: HTMLElement) {
  for (const animation of document.getAnimations?.() ?? []) {
    if (animation.effect instanceof KeyframeEffect && boot.contains(animation.effect.target)) animation.pause()
    else if (animation.effect?.getComputedTiming().endTime !== Infinity) animation.finish()
  }
}

/** How long a picture of the page may stand over the real one, which by then can speak for itself. */
const STILL_MOST_MS = 6000

/** Lets the page take over from its own picture, or from its empty bar, in one step and with everything in its place. */
async function changeOver(boot: HTMLElement) {
  const until = performance.now() + STILL_MOST_MS
  while (performance.now() < until && (isWaiting() || !restoreDepths())) await nextFrame()
  restoreDepths()
  finishArrivals(boot)
  boot.remove()
  boot.querySelector('.boot-page')?.remove()
  document.getElementById('boot-styles')?.remove()
}

/** The page's own S that the start-up S becomes, when it has one in sight. */
const landing = () => [...document.querySelectorAll<HTMLElement>(LANDS_ON)].find(s => s.getBoundingClientRect().width > 0)

/** What the page itself still waits for, and not for ever. */
async function pageIsWhole(boot: HTMLElement) {
  const until = performance.now() + WHOLE_MOST_MS
  while (performance.now() < until && isWaiting()) await nextFrame()
  finishArrivals(boot)
}

/** From the S to a page without one, in one step. */
async function clearTo(boot: HTMLElement) {
  boot.style.pointerEvents = 'none'
  await boot.animate?.([{ opacity: 1 }, { opacity: 0 }], { duration: prefersReducedMotion() ? 0 : 240, easing: 'ease-out' }).finished.catch(() => undefined)
  boot.remove()
}

/** Never longer than `most`, so that a slow network does not hold the page back. */
const within = (most: number, wait: Promise<unknown> | undefined) =>
  Promise.race([Promise.resolve(wait).catch(() => undefined), new Promise<void>(resolve => window.setTimeout(resolve, most))])

const FONTS_MOST_MS = 220
/** Without its picture Home is an empty colour, so it is waited for longer than letters are. */
const SCENE_MOST_MS = 1500

/** Hands the S over to the page that is on screen now. */
export async function leaveBoot(): Promise<void> {
  const boot = bootLayer()
  if (!boot) return
  await held
  await Promise.all([
    within(FONTS_MOST_MS, (document as Document & { fonts?: FontFaceSet }).fonts?.ready),
    document.documentElement.dataset.boot === 'middle' && within(SCENE_MOST_MS, scene),
  ])
  // The page's first picture is the heavy one, so the S moves after it.
  await nextFrame()
  await nextFrame()
  if (!boot.isConnected) return
  if (document.documentElement.dataset.boot === 'still') return changeOver(boot)
  if (document.documentElement.dataset.boot !== 'middle') {
    await pageIsWhole(boot)
    if (document.documentElement.dataset.boot !== 'alone' || !landing()) return clearTo(boot)
  }
  const mark = boot.querySelector<HTMLElement>('.boot-s')
  const ground = boot.querySelector<HTMLElement>('.boot-ground')
  if (!mark || !ground || prefersReducedMotion() || document.hidden || typeof mark.animate !== 'function') return boot.remove()

  const root = document.documentElement
  const ownedTravel = root.dataset.travel === undefined
  if (ownedTravel) root.dataset.travel = 'boot'
  boot.style.pointerEvents = 'none'
  boot.removeAttribute('role')
  const own = landing()
  // On a page with words where the S begins, they come once it is past them.
  const delay = root.dataset.boot === 'alone' ? PAST_MS : 0
  const clear = ground.animate([{ opacity: 1 }, { opacity: 0 }], { duration: CLEAR_MS, delay, easing: 'ease-out', fill: 'both' })
  const moves = [clear]
  const slow = boot.querySelector<HTMLElement>('.boot-slow')
  if (slow) moves.push(slow.animate([{ opacity: getComputedStyle(slow).opacity }, { opacity: 0 }], { duration: CLEAR_MS, easing: 'ease-out', fill: 'both' }))
  // The two halves close from wherever their breath has them.
  for (const half of mark.querySelectorAll<HTMLElement>('[data-half]')) {
    const now = getComputedStyle(half).transform
    if (now !== 'none') moves.push(half.animate([{ transform: now }, { transform: 'none' }], { duration: MOVE_MS, easing: EASE, fill: 'both' }))
  }
  if (own) {
    const from = mark.getBoundingClientRect()
    const to = own.getBoundingClientRect()
    if (Math.abs(from.left - to.left) + Math.abs(from.top - to.top) + Math.abs(from.width - to.width) > 1) {
      own.style.visibility = 'hidden'
      const move = `translate(${to.left - from.left}px, ${to.top - from.top}px) scale(${to.width / from.width})`
      moves.push(mark.animate([{ transform: 'none' }, { transform: move }], { duration: MOVE_MS, easing: EASE, fill: 'both' }))
    }
  } else {
    moves.push(mark.animate([{ opacity: 1 }, { opacity: 0 }], { duration: CLEAR_MS, easing: 'ease-out', fill: 'both' }))
  }
  mark.style.transformOrigin = '0 0'
  // Hold at frame 0 until the next compositor-ready frame so a heavy first paint never eats the opening curve.
  startSynced(moves, () => boot.isConnected)
  try {
    await Promise.allSettled(moves.map(move => move.finished))
  } finally {
    if (own) own.style.visibility = ''
    boot.remove()
    for (const move of moves) move.cancel()
    boot.style.pointerEvents = ''
    if (ownedTravel && root.dataset.travel === 'boot') delete root.dataset.travel
  }
}

/** Puts the S and its colours back over the page, for the intro played from Settings. */
export async function raiseBoot(): Promise<HTMLElement | null> {
  if (!layer || layer.isConnected) return null
  document.documentElement.dataset.boot = 'middle'
  document.body.append(layer)
  await layer.animate([{ opacity: 0 }, { opacity: 1 }], { duration: CLEAR_MS, easing: 'ease-out' }).finished.catch(() => undefined)
  return layer
}
