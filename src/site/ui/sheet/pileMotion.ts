// Draws the pile: where each window stands and how it gets there. A computer has a pile of windows, a phone stacked sheets;
// only the numbers in `restOf` differ. Every window keeps its own element, so its words and its scroll stay with it.
import { mediaIs } from '../../core/media'
import { prefersReducedMotion } from '../../core/theme/reducedMotion'
import { fromFirstPicture } from '../motion/firstPicture'
import { readPile, stackOf, watchPile, type Card, type Pile } from './pile'

interface Pose { x: number; y: number; s: number; o: number }
interface Move { from: Pose; player: Animation; ms: number; ease: (step: number) => number }
interface Win {
  el: HTMLElement
  box: HTMLElement
  inside: HTMLElement
  w: number
  h: number
  /** Where it stands, or is going. Null before it first came in. */
  to: Pose | null
  move: Move | null
  /** Its size easing to a new one: the size it eases from. */
  resize: { w: number; h: number; ms: number; player: Animation; words: Animation } | null
  leaving: boolean
  gone: () => void
  /** What on the page it grows out of. */
  from: () => Element | null
}

export const PHONE = '(max-width: 639px)'
const SHEET_MS = 500
const SWAP_MS = 460
const SIZE_MS = 320
const GROW_MS = 420
const SHRINK_MS = 260
/** The one step from each window to the one behind it. On a computer its name stands in the strip that shows. */
const SMALLER = 0.05
const PHONE_STEP = { x: 0, y: 16 }
const STEPS = { back: { x: 0, y: 34 }, diagonal: { x: 34, y: 34 } }
let deskStep = STEPS.back
/** For the dev page, until one of the two is chosen. */
export function chooseStep(which: keyof typeof STEPS): void {
  deskStep = STEPS[which]
}

const wins = new Map<string, Win>()
let host: HTMLElement | null = null
let ground: HTMLElement | null = null
let hush: HTMLElement | null = null
let phone = false
let room = { w: 0, h: 0 }
let shown: Pile = []
/** A swap on its way, so pressing again half way turns it round. */
let swap: { before: string; after: string } | null = null
let drag: { id: string; y: number } | null = null

/** The sheets' curve, worked out here too, so a window can be taken over half way exactly where it is. */
function curve(x1: number, y1: number, x2: number, y2: number) {
  const at = (a: number, b: number, t: number) => 3 * a * t * (1 - t) ** 2 + 3 * b * t * t * (1 - t) + t ** 3
  return (x: number) => {
    if (x <= 0 || x >= 1) return Math.min(1, Math.max(0, x))
    let low = 0
    let high = 1
    for (let i = 0; i < 24; i++) {
      const mid = (low + high) / 2
      if (at(x1, x2, mid) < x) low = mid
      else high = mid
    }
    return at(y1, y2, low)
  }
}
const slide = curve(0.32, 0.72, 0, 1)
const pass = curve(0.42, 0, 0.16, 1)

const FRAMES = 32
const steps = Array.from({ length: FRAMES + 1 }, (_, i) => i / FRAMES)
const mix = (a: number, b: number, p: number) => a + (b - a) * p

/** Where a window is, `p` of the way along the straight line between two places. */
const along = (from: Pose, to: Pose, p: number): Pose => ({
  x: mix(from.x, to.x, p),
  y: mix(from.y, to.y, p),
  s: mix(from.s, to.s, p),
  o: mix(from.o, to.o, p),
})
const css = (at: Pose) => `translate(${at.x.toFixed(2)}px, ${at.y.toFixed(2)}px) scale(${at.s.toFixed(4)})`

const progressOf = (player: Animation, ms: number) => Math.min(1, Math.max(0, Number(player.currentTime ?? ms) / ms))
function poseOf(win: Win): Pose {
  if (!win.move) return win.to!
  const { from, ease, player, ms } = win.move
  return along(from, win.to!, ease(progressOf(player, ms)))
}

function stand(win: Win, at: Pose) {
  win.el.style.transform = css(at)
  win.el.style.opacity = String(at.o)
}

function go(win: Win, to: Pose, { ease = slide, ms = SHEET_MS, from = win.to ? poseOf(win) : to, layer, fresh = false }: { ease?: typeof slide; ms?: number; from?: Pose; layer: number; fresh?: boolean }) {
  win.move?.player.cancel()
  win.move = null
  win.to = to
  win.el.style.zIndex = String(layer)
  stand(win, to)
  const still = Math.abs(from.x - to.x) + Math.abs(from.y - to.y) < 0.1 && from.s === to.s && from.o === to.o
  if (still || prefersReducedMotion() || !win.el.animate) return arrived(win)
  const frames = steps.map(step => along(from, to, ease(step))).map(at => ({ transform: css(at), opacity: at.o }))
  const player = win.el.animate(frames, { duration: ms })
  win.move = { from, player, ms, ease }
  if (phone && fresh) void fromFirstPicture([player])
  player.onfinish = () => {
    if (win.move?.player !== player) return
    win.move = null
    arrived(win)
  }
}

function arrived(win: Win) {
  if ([...wins.values()].every(item => item.move?.ease !== pass)) swap = null
  if (win.leaving) win.gone()
}

/** The size eases by stretching the box and undoing the stretch inside it, so only transforms move and the words keep their shape. */
function easeSize(win: Win, w: number, h: number, ms = SIZE_MS) {
  const now = sizeOf(win)
  win.resize?.player.cancel()
  win.resize?.words.cancel()
  win.resize = null
  win.w = w
  win.h = h
  if (phone || prefersReducedMotion() || !win.box.animate) return
  const at = steps.map(step => [mix(now.w / w, 1, slide(step)), mix(now.h / h, 1, slide(step))] as const)
  const player = win.box.animate(at.map(([x, y]) => ({ transform: `scale(${x}, ${y})` })), { duration: ms })
  const words = win.inside.animate(at.map(([x, y]) => ({ transform: `scale(${1 / x}, ${1 / y})` })), { duration: ms })
  win.resize = { ...now, ms, player, words }
  player.onfinish = () => { if (win.resize?.player === player) win.resize = null }
}
function sizeOf(win: Win) {
  if (!win.resize) return { w: win.w, h: win.h }
  const p = slide(progressOf(win.resize.player, win.resize.ms))
  return { w: mix(win.resize.w, win.w, p), h: mix(win.resize.h, win.h, p) }
}

/** Where a window rests with `depth` others in front of it. */
function restOf(card: Card, win: Win, depth: number, cards: number, frontHeight: number): Pose {
  if (phone) return { x: 0, y: room.h - (depth ? frontHeight + PHONE_STEP.y * depth : win.h), s: 1 - SMALLER * depth, o: depth > 2 ? 0 : 1 }
  const middle = { x: Math.round((room.w - win.w) / 2), y: Math.round((room.h - win.h) / 2) }
  if (!card.stacks || cards === 1) {
    const { side, aside } = win.el.dataset
    if (side !== undefined) return { x: room.w - win.w - 10, y: 10, s: 1, o: 1 }
    if (aside !== undefined) return { ...middle, x: Math.round(room.w - win.w - Math.max(24, (room.w - 1140) / 2)), s: 1, o: 1 }
    return { ...middle, s: 1, o: 1 }
  }
  const back = Math.min(depth, 3)
  const spread = (Math.min(cards, 3) - 1) / 2
  return {
    x: middle.x + deskStep.x * (back - spread),
    y: middle.y + deskStep.y * (spread - back),
    s: 1 - SMALLER * back,
    o: depth > 2 ? 0 : 1,
  }
}
function awayOf(win: Win, at: Pose): Pose {
  if (phone) return { ...at, y: room.h + 12, s: 1, o: 1 }
  if (win.el.dataset.side !== undefined) return { ...at, x: room.w + 20 }
  return { ...at, y: at.y + 14, s: 0.97, o: 0 }
}

const ids = (pile: Pile) => pile.map(card => card.id).join(' ')

/** Where on the screen the thing it grows out of stands, and how large. Null on a phone, where every sheet comes up. */
function sourceOf(win: Win): { at: Pose; w: number; h: number } | null {
  // Its size eases about its middle, so the two share a middle.
  const box = phone ? undefined : win.from()?.getBoundingClientRect()
  if (!box?.width) return null
  const { left, top } = host!.getBoundingClientRect()
  return { at: { x: box.left - left + (box.width - win.w) / 2, y: box.top - top + (box.height - win.h) / 2, s: 1, o: 1 }, w: box.width, h: box.height }
}

/** Puts every window where the pile now wants it. */
function arrange({ still = false, releaseMs }: { still?: boolean; releaseMs?: number } = {}) {
  if (!host || !ground || !hush) return
  const pile = readPile()
  const cards = stackOf(pile)
  const front = wins.get(cards.at(-1)?.id ?? '')
  const kept = pile.length === shown.length && ids(pile) !== ids(shown)
  const back = kept && swap?.before === ids(pile) && swap.after === ids(shown)
  if (kept) swap = { before: ids(shown), after: ids(pile) }

  // On a computer a new one starts right on the one it was opened from, solid, and grows from there as that one steps back.
  const last = phone || still ? undefined : wins.get(cards.at(-2)?.id ?? '')
  const start = last?.to && !last.leaving ? { at: poseOf(last), size: sizeOf(last) } : null

  pile.forEach((card, at) => {
    const win = wins.get(card.id)
    if (!win) return
    // The even numbers are left for the shade under what does not stack.
    const layer = (at + 1) * 2 + 1
    const depth = card.stacks ? cards.length - 1 - cards.indexOf(card) : 0
    const to = restOf(card, win, depth, cards.length, front?.h ?? 0)
    const comes = win.leaving || !win.to
    if (win.leaving && win.resize) {
      win.resize.player.cancel()
      win.resize.words.cancel()
      win.resize = null
    }
    win.leaving = false
    if (start && !win.to && win === front) {
      const { w, h } = win
      Object.assign(win, start.size)
      easeSize(win, w, h)
      if (!prefersReducedMotion()) win.inside.animate?.([{ opacity: 0 }, { opacity: 1 }], { duration: 140 })
      return go(win, to, { layer, from: start.at })
    }
    const source = comes && !win.to ? sourceOf(win) : null
    if (source) {
      const { w, h } = win
      Object.assign(win, { w: source.w, h: source.h })
      easeSize(win, w, h, GROW_MS)
      if (!prefersReducedMotion()) win.inside.animate?.([{ opacity: 0 }, { opacity: 1 }], { duration: 180, easing: 'ease-out' })
      return go(win, to, { layer, from: source.at, ms: GROW_MS })
    }
    if (back && win.move) {
      win.move.player.reverse()
      stand(win, to)
      win.el.style.zIndex = String(layer)
      win.move.player.onfinish = () => {
        win.move = null
        go(win, to, { from: to, layer })
      }
      return
    }
    if (still) return go(win, to, { from: to, layer })
    if (win.move && !kept && same(win.to!, to)) return void (win.el.style.zIndex = String(layer))
    // In a swap the one that was pressed lies on top from the first moment. All stay solid, so no words show through others.
    go(win, to, { layer, ...(kept ? { ease: pass } : {}), ms: releaseMs ?? (kept ? SWAP_MS : SHEET_MS), ...(comes ? { from: win.move ? poseOf(win) : awayOf(win, to), fresh: true } : {}) })
  })
  for (const [id, win] of wins) {
    if (pile.some(card => card.id === id) || win.leaving || !win.to) continue
    leave(win, still ? 0 : releaseMs)
  }
  host.toggleAttribute('data-over', pile.length > 1 && !pile.at(-1)!.stacks)
  hush.style.zIndex = String(pile.length * 2)
  host.toggleAttribute('data-aside', pile.length === 1 && wins.get(pile[0]!.id)?.el.dataset.aside !== undefined)
  ground.style.transition = hush.style.transition = hush.style.opacity = ''
  ground.style.opacity = pile.length ? '1' : '0'
  shown = pile
}
const same = (a: Pose, b: Pose) => a.x === b.x && a.y === b.y && a.s === b.s && a.o === b.o

function leave(win: Win, released?: number) {
  const ms = released ?? (phone ? 380 : win.el.dataset.side !== undefined ? 300 : 220)
  win.leaving = true
  const at = win.to!
  if (ms === 0) return win.gone()
  const source = released === undefined ? sourceOf(win) : null
  if (source && !prefersReducedMotion() && win.box.animate) {
    const to = steps.map(step => [mix(1, source.w / win.w, slide(step)), mix(1, source.h / win.h, slide(step))] as const)
    const timing = { duration: SHRINK_MS, fill: 'forwards' as const }
    // Solid until it is nearly home, so its words never show through those of the page.
    const player = win.box.animate(to.map(([x, y], i) => ({ transform: `scale(${x}, ${y})`, opacity: Math.min(1, 2 - (2 * i) / FRAMES) })), timing)
    const words = win.inside.animate(to.map(([x, y], i) => ({ transform: `scale(${1 / x}, ${1 / y})`, opacity: Math.max(0, 1 - i / 8) })), timing)
    win.resize?.player.cancel()
    win.resize = { w: win.w, h: win.h, ms: SHRINK_MS, player, words }
    return go(win, source.at, { ms: SHRINK_MS, fresh: true, layer: Number(win.el.style.zIndex) })
  }
  // On a computer the next one comes over it, so here too no words show through others.
  const under = !phone && win.el.dataset.stacks && stackOf(readPile()).length > 0
  go(win, awayOf(win, at), { ms, fresh: released === undefined, layer: under ? readPile().length * 2 : Number(win.el.style.zIndex) })
}

function measure() {
  if (!host) return
  phone = mediaIs(PHONE)
  room = { w: host.clientWidth, h: host.clientHeight }
  host.dataset.form = phone ? 'phone' : 'desk'
}

/** Reads a window's size again. One already standing eases to it from where it is. */
function resize(win: Win) {
  const { offsetWidth: w, offsetHeight: h } = win.el
  if (w === win.w && h === win.h) return
  // Nobody sees one that rests, or one that has yet to come in.
  if (!win.move && (win.leaving || !win.to)) return void Object.assign(win, { w, h })
  if (win.leaving) return
  if (win.to && win.w) {
    const now = poseOf(win)
    win.move?.player.cancel()
    win.move = null
    // A phone's sheet stands on the floor and slides to its new top edge, one at the side hangs from its top, and a
    // window on a desk grows from its middle.
    win.to = phone || win.el.dataset.side !== undefined ? now : { ...now, x: now.x - (w - win.w) / 2, y: now.y - (h - win.h) / 2 }
    easeSize(win, w, h)
  } else {
    win.w = w
    win.h = h
  }
}
const sizes = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(entries => {
  if (entries.some(entry => entry.target === host)) measure()
  // One that rests has no size of its own, and is measured as it opens.
  const changed = [...wins.values()].filter(win => win.el.dataset.rests === undefined && entries.some(entry => entry.target === win.el) && (win.el.offsetWidth !== win.w || win.el.offsetHeight !== win.h))
  if (!changed.length) return
  changed.forEach(resize)
  if (!drag) arrange()
})

/** A window has been drawn, and comes in with the next change of the pile. */
export function attach(id: string, el: HTMLElement, gone: () => void, from: () => Element | null = () => null): () => void {
  const box = el.firstElementChild as HTMLElement
  // Its size is read as it comes in (`resize`). Asked for here, it laid the whole page out while the bar came back after a lesson.
  const win: Win = { el, box, inside: box.firstElementChild as HTMLElement, w: 0, h: 0, to: null, move: null, resize: null, leaving: false, gone, from }
  wins.set(id, win)
  sizes?.observe(el)
  return () => {
    sizes?.unobserve(el)
    win.move?.player.cancel()
    wins.delete(id)
  }
}

// A finger on the front sheet (pileDrag.ts).

/** Takes hold of the front sheet where it is, also in the middle of a movement. */
export function grab(): { id: string; y: number; height: number } | null {
  const card = readPile().at(-1)
  const win = card && wins.get(card.id)
  if (!phone || !card || !win?.to || win.leaving) return null
  const at = poseOf(win)
  drag = { id: card.id, y: at.y - (room.h - win.h) }
  for (const item of wins.values()) {
    if (item.leaving || !item.to) continue
    const now = poseOf(item)
    item.move?.player.cancel()
    item.move = null
    item.to = now
    stand(item, now)
  }
  return { ...drag, height: win.h }
}

/** Puts the front sheet `y` below its place. Those behind come forward in step. */
export function dragTo(y: number): void {
  const pile = readPile()
  const front = drag && wins.get(drag.id)
  if (!drag || !front || !ground) return
  drag.y = y
  const p = Math.min(1, Math.max(0, y / front.h))
  const stack = stackOf(pile)
  const alone = !pile.at(-1)!.stacks
  const next = wins.get(stack.at(-2)?.id ?? '')
  for (const card of alone ? pile.slice(-1) : stack) {
    const win = wins.get(card.id)
    if (!win) continue
    const depth = alone ? 0 : stack.length - 1 - stack.indexOf(card)
    if (!depth) win.to = { x: 0, y: room.h - win.h + y, s: 1, o: 1 }
    else win.to = along(restOf(card, win, depth, stack.length, front.h), restOf(card, win, depth - 1, stack.length - 1, next!.h), p)
    stand(win, win.to)
  }
  const shade = pile.length === 1 ? ground : alone ? hush : null
  if (shade) {
    shade.style.transition = 'none'
    shade.style.opacity = String(1 - p)
  }
}

/** Lets go. A flick carries its speed on: the way left is covered as fast as the finger went. */
export function release(speed: number, close: boolean): void {
  if (!drag) return
  const { id, y } = drag
  const win = wins.get(id)
  const card = readPile().find(item => item.id === id)
  drag = null
  if (!win || !card) return arrange()
  const left = close ? win.h - y : Math.abs(y)
  // The curve sets off at 2.25 times its mean speed.
  const ms = Math.min(SHEET_MS, Math.max(160, speed > 0.1 ? (2.25 * left) / speed : SHEET_MS))
  if (!close) return arrange()
  leave(win, ms)
  releasing = ms
  card.close()
  // Whoever opened it may keep it open: then it comes back.
  window.setTimeout(() => {
    releasing = undefined
    if (readPile().some(item => item.id === id)) arrange()
  }, 80)
}
let releasing: number | undefined

/** Gives the drawing its place on the page. */
export function mount(at: HTMLElement): void {
  host = at
  ground = at.firstElementChild as HTMLElement
  hush = ground.nextElementSibling as HTMLElement
  measure()
  const resized = () => {
    const was = phone
    // The keyboard takes part of the screen on an iPhone without the page hearing of it: the pile stands on top of it.
    const seen = window.visualViewport
    const covered = seen && seen.scale === 1 ? window.innerHeight - seen.height : 0
    // It stands in exactly the part that is seen: Safari also slides the page up to show the field.
    const hidden = wins.size > 0 && covered > 100
    const writing = phone && hidden
    host!.style.inset = hidden ? `${seen!.offsetTop}px 0 auto` : ''
    host!.style.height = hidden ? `${seen!.height}px` : ''
    document.documentElement.toggleAttribute('data-writing', writing && !host!.hasAttribute('data-aside'))
    // Those that only rest are measured by themselves (`sizes`).
    if (!readPile().length && ![...wins.values()].some(win => win.move)) return
    measure()
    for (const win of wins.values()) {
      win.w = win.el.offsetWidth
      win.h = win.el.offsetHeight
    }
    if (!drag) arrange({ still: was !== phone || !hidden })
    // The sheet may be shorter now, with the field below its edge.
    if (writing && host!.contains(document.activeElement)) document.activeElement!.scrollIntoView({ block: 'center' })
  }
  window.addEventListener('resize', resized)
  window.visualViewport?.addEventListener('resize', resized)
  window.visualViewport?.addEventListener('scroll', resized)
  sizes?.observe(at)
  watchPile(() => {
    if (!shown.length && !sizes) measure()
    // With a second window all of them take the pile's size, and one left alone its own again.
    host!.toggleAttribute('data-pile', stackOf(readPile()).length > 1)
    // One that closes keeps its size, and to ask for it would work out the whole page's styles once more.
    for (const { id } of readPile()) {
      const win = wins.get(id)
      if (win) resize(win)
    }
    arrange({ releaseMs: releasing })
  })
}
