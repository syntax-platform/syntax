import { startSynced } from '../ui/motion/clock'
import { isWaiting, restoreDepths } from './refresh'
import { prefersReducedMotion } from './theme/reducedMotion'
import { sceneArrived } from '../shell/space/scenes'

/**
 * The S from the first frame to the page. index.html draws it on the landscape's colours before anything has loaded;
 * when the first page is there it becomes that page's own S, wherever that one stands, and the colours clear.
 */
const CLEAR_MS = 260
const S_GOES_MS = 110
const MOVE_MS = 560
const PAST_MS = 230
/** The bar's corner comes down from above Home, where nothing else moves. */
const CORNER_MS = 480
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

/** A page that is itself still waiting shows the same S in the same place. That one breathes on with this one, so the change is not seen. */
function standsUnder(boot: HTMLElement): boolean {
  const own = document.querySelector<HTMLElement>('[data-boot-lands] > .sx-s'), mark = boot.querySelector<HTMLElement>('.boot-s')
  const wait = own?.parentElement
  if (!own || !wait || !mark) return false
  const [a, b] = [own.getBoundingClientRect(), mark.getBoundingClientRect()]
  if (Math.abs(a.left - b.left) + Math.abs(a.top - b.top) + Math.abs(a.width - b.width) > 2) return false
  for (const comes of wait.getAnimations?.() ?? []) comes.finish()
  const breath = mark.getAnimations?.({ subtree: true }).find(({ effect }) => effect?.getComputedTiming().endTime === Infinity)
  for (const one of own.getAnimations?.({ subtree: true }) ?? []) if (breath) one.currentTime = breath.currentTime
  return true
}

/** From the S to a page without one. The S goes first: over the words of the page it reads as a part of them. */
async function clearTo(boot: HTMLElement) {
  boot.style.pointerEvents = 'none'
  const waits = standsUnder(boot)
  if (!prefersReducedMotion() && typeof boot.animate === 'function') {
    if (!waits) for (const said of boot.querySelectorAll('.boot-s, .boot-slow')) said.animate([{ opacity: getComputedStyle(said).opacity }, { opacity: 0 }], { duration: S_GOES_MS, easing: 'ease-in', fill: 'forwards' })
    await boot.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 220, delay: waits ? 0 : S_GOES_MS, easing: 'ease-out', fill: 'both' }).finished.catch(() => undefined)
  }
  boot.remove()
  boot.style.pointerEvents = ''
}

/** Never longer than `most`, so that a slow network does not hold the page back. */
const within = (most: number, wait: Promise<unknown> | undefined) =>
  Promise.race([Promise.resolve(wait).catch(() => undefined), new Promise<void>(resolve => window.setTimeout(resolve, most))])

const FONTS_MOST_MS = 220
/** Without its picture Home is an empty colour, so it is waited for longer than letters are. */
const SCENE_MOST_MS = 1500

/** A pointer that only lies where Home's S appears has not pointed at it, so its ground stays as it is until that moves. */
function calm(own: HTMLElement) {
  const key = own.parentElement!
  key.dataset.calm = ''
  const moved = ({ movementX, movementY, pointerType }: PointerEvent) => {
    if (pointerType === 'mouse' && !movementX && !movementY) return
    delete key.dataset.calm
    window.removeEventListener('pointermove', moved)
  }
  window.addEventListener('pointermove', moved)
}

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
    if (document.documentElement.dataset.boot !== 'alone') return clearTo(boot)
  }
  const own = landing()
  if (!own) return clearTo(boot)
  const mark = boot.querySelector<HTMLElement>('.boot-s')
  const ground = boot.querySelector<HTMLElement>('.boot-ground')
  if (!mark || !ground || prefersReducedMotion() || document.hidden || typeof mark.animate !== 'function') return boot.remove()

  const root = document.documentElement
  const ownedTravel = root.dataset.travel === undefined
  if (ownedTravel) root.dataset.travel = 'boot'
  boot.style.pointerEvents = 'none'
  boot.removeAttribute('role')
  // Everywhere but on Home there are words where the S goes, and they come once it is past them.
  const delay = own.closest('.sx-home-mark') ? 0 : PAST_MS
  const clear = ground.animate([{ opacity: 1 }, { opacity: 0 }], { duration: CLEAR_MS, delay, easing: 'ease-out', fill: 'both' })
  const moves = [clear]
  const slow = boot.querySelector<HTMLElement>('.boot-slow')
  if (slow) moves.push(slow.animate([{ opacity: getComputedStyle(slow).opacity }, { opacity: 0 }], { duration: CLEAR_MS, easing: 'ease-out', fill: 'both' }))
  // The two halves close from wherever their breath has them.
  for (const half of mark.querySelectorAll<HTMLElement>('[data-half]')) {
    const now = getComputedStyle(half).transform
    if (now !== 'none') moves.push(half.animate([{ transform: now }, { transform: 'none' }], { duration: MOVE_MS, easing: EASE, fill: 'both' }))
  }
  // Never both at once: two edges on each other are heavier than one.
  own.style.visibility = 'hidden'
  calm(own)
  const from = mark.getBoundingClientRect()
  const to = own.getBoundingClientRect()
  if (Math.abs(from.left - to.left) + Math.abs(from.top - to.top) + Math.abs(from.width - to.width) > 0.1) {
    const move = `translate(${to.left - from.left}px, ${to.top - from.top}px) scale(${to.width / from.width})`
    moves.push(mark.animate([{ transform: 'none' }, { transform: move }], { duration: MOVE_MS, easing: EASE, fill: 'both' }))
  }
  const corner = root.dataset.boot === 'middle' && document.querySelector<HTMLElement>('.sx-shell-tools')
  const comes = corner ? corner.animate([{ translate: '0 -110%' }, { translate: 'none' }], { duration: CORNER_MS, easing: EASE, fill: 'backwards' }) : undefined
  mark.style.transformOrigin = '0 0'
  // Hold at frame 0 until the next compositor-ready frame so a heavy first paint never eats the opening curve.
  startSynced(comes ? [...moves, comes] : moves, () => boot.isConnected)
  try {
    await Promise.allSettled(moves.map(move => move.finished))
  } finally {
    own.style.visibility = ''
    boot.remove()
    for (const move of moves) move.cancel()
    mark.style.transformOrigin = ''
    boot.style.pointerEvents = ''
    if (ownedTravel && root.dataset.travel === 'boot') delete root.dataset.travel
  }
}

/** Puts the S and its colours back over the page, for the intro played from the Dev page. */
export function raiseBoot(): HTMLElement | null {
  if (!layer || layer.isConnected) return null
  document.documentElement.dataset.boot = 'middle'
  document.body.prepend(layer)
  layer.animate([{ opacity: 0 }, { opacity: 1 }], { duration: CLEAR_MS, easing: 'ease-out' })
  return layer
}
