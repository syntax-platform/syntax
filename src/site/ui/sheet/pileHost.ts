// The one place on the page where pop-ups stand, and what holds for all of them: the page behind is covered and out of
// reach, Escape, Back and a press outside close the front one, and focus follows.
import { onEscape } from '../../core/escape'
import { whenIdle } from '../../core/whenIdle'
import { quietFocus } from '../quietFocus'
import { bringToFront, readPile, watchPile, type Pile } from './pile'
import { listenForDrags } from './pileDrag'
import { mount } from './pileMotion'

let host: HTMLElement | null = null
/** What last had the focus in each window. */
const focused = new Map<string, HTMLElement>()
/** What had the focus on the page before the first one opened. */
let outside: Element | null = null
const NOT_COVERED = '[data-syntax-dev-layer], [data-over-popups]'

const sheetOf = (id: string) => host?.querySelector<HTMLElement>(`[data-sheet-id="${CSS.escape(id)}"]`) ?? null

export function pileHost(): HTMLElement {
  if (host?.isConnected) return host
  host = document.createElement('div')
  host.className = 'sx-pile'
  host.dataset.sxPortal = 'true'
  host.innerHTML = '<div class="sx-pile-ground" data-testid="pile-ground"></div><div class="sx-pile-hush"></div>'
  document.body.append(host)
  mount(host)
  listenForDrags(host)
  measureBar()

  host.addEventListener('focusin', event => {
    const at = event.target as HTMLElement
    const sheet = at.closest('.sx-sheet-inside') && at.closest<HTMLElement>('.sx-sheet')
    if (sheet) focused.set(sheet.dataset.sheetId!, at)
  })

  // A menu open in the front window takes the press or the key first, and the window stays.
  let menuWasOpen = false
  host.addEventListener('pointerdown', () => { menuWasOpen = Boolean(host!.querySelector('[role="menu"][data-state="open"]')) }, true)
  host.addEventListener('click', event => {
    const pressed = event.target as Element
    if (pressed.matches('.sx-pile-ground, .sx-pile-hush')) {
      if (!menuWasOpen) readPile().at(-1)?.close()
      return
    }
    // The button that opened a window which is still open behind: it comes to the front, and there is no second one.
    const opener = pressed.closest('button, a')
    const card = opener && readPile().slice(0, -1).find(item => item.opener === opener)
    if (card) bringToFront(card.id)
  })
  return host
}

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), summary, [tabindex]:not([tabindex="-1"]), [contenteditable="true"]'

/** The front window first, then the edges of those behind it, and round again. */
function onTab(event: KeyboardEvent) {
  const pile = readPile()
  const front = sheetOf(pile.at(-1)!.id)
  if (!host || !front) return
  const inside = [...front.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(el => !el.closest('[inert]') && el.checkVisibility?.({ visibilityProperty: true }) !== false)
  const edges = !pile.at(-1)!.stacks ? [] : pile.slice(0, -1).reverse().flatMap(card => sheetOf(card.id)?.querySelector<HTMLElement>('.sx-sheet-edge:not(:disabled)') ?? [])
  const stops = [...inside, ...edges]
  const at = stops.indexOf(document.activeElement as HTMLElement)
  const next = event.shiftKey ? at - 1 : at + 1
  // Between two stops of the same window the browser knows best.
  if (at >= 0 && next >= 0 && next < inside.length) return
  event.preventDefault()
  const stop = stops[(next + stops.length) % stops.length] ?? front
  stop.focus()
}

function onKeyDown(event: KeyboardEvent) {
  if (event.defaultPrevented || !readPile().length) return
  if (event.key === 'Tab') onTab(event)
}

/** What opened it. A row of a menu is gone by the time it closes, so there it is the menu's own button. */
export function openerNow(): Element | null {
  const at = document.activeElement
  const menu = at?.closest('[role="menu"][id]')
  return (menu && document.querySelector(`[aria-controls="${CSS.escape(menu.id)}"]`)) ?? at
}

/** How much room a scroll bar takes here: none on a phone, or where it only shows while scrolling. Known before the press,
 *  because to ask then would have the whole page laid out first. */
let bar = 0
function measureBar() {
  const box = document.body.appendChild(document.createElement('div'))
  box.style.cssText = 'position:fixed;top:-99px;width:50px;height:50px;overflow:scroll;visibility:hidden'
  bar = box.offsetWidth - box.clientWidth
  box.remove()
}

/** Stops the page behind from moving and drawing. A window does it before it is first measured. */
export function holdPage(on: boolean) {
  const root = document.documentElement
  if (on === root.hasAttribute('data-covered')) return
  // A scroll bar that takes room keeps it, so the page does not jump sideways.
  if (on && bar) document.body.style.paddingRight = `${window.innerWidth - root.clientWidth}px`
  root.toggleAttribute('data-covered', on)
  if (on) return
  if (bar) document.body.style.paddingRight = ''
  whenIdle(measureBar)
}

/**
 * The page behind is out of reach: the ground takes every press, Tab stays inside (onTab), and `aria-hidden` keeps a screen
 * reader out. Not `inert`: that is a style of everything on the page, worked out again in the frame a window opens or closes.
 */
let covered: HTMLElement[] = []
function cover(on: boolean) {
  holdPage(on)
  if (!on) {
    for (const el of covered) el.removeAttribute('aria-hidden')
    covered = []
    return
  }
  // Once the window has the focus: a browser refuses to hide what holds it.
  window.setTimeout(() => {
    if (covered.length || !readPile().length) return
    covered = [...document.body.children].filter((el): el is HTMLElement => el instanceof HTMLElement && el !== host && !el.hasAttribute('aria-hidden') && !el.matches(NOT_COVERED))
    for (const el of covered) el.setAttribute('aria-hidden', 'true')
  })
}

/** Each open window is a step in the browser's history, so Back closes the front one. The entry keeps all it held before. */
let going = false
let waiting: (() => void)[] = []
let longest = 0
/** No step back takes longer than this, and nothing pressed is lost if one never comes. */
const STEP_MS = 500
/**
 * A closed window's step back lands a moment after it is asked for, and would take back whatever address was written in
 * between. So a new address waits for it.
 */
export function onceHistoryIsStill(act: () => void): void {
  if (!going) return act()
  waiting.push(act)
  if (waiting.length === 1) longest = window.setTimeout(letWaitingGo, STEP_MS)
}
/** For a press in a window that closes it and then moves through the history: first the window's own step is taken back. */
export function onceWindowsAreShut(act: () => void): void {
  if (!readPile().length) return onceHistoryIsStill(act)
  window.setTimeout(() => onceHistoryIsStill(act), 60)
}
function letWaitingGo() {
  window.clearTimeout(longest)
  const all = waiting
  waiting = []
  for (const act of all) act()
}
/** Open windows that have their step. A page that goes back by itself just as one opens must not close it. */
let counted = 0
function countSteps() {
  if (going) return
  const have = (window.history.state as { popups?: number } | null)?.popups ?? 0
  const want = readPile().length
  counted = want
  if (have > want) {
    going = true
    window.history.go(want - have)
  } else for (let step = have + 1; step <= want; step++) window.history.pushState({ ...window.history.state, popups: step }, '')
}
function onBack() {
  const have = (window.history.state as { popups?: number } | null)?.popups ?? 0
  if (going) {
    going = false
    letWaitingGo()
  } else if (have < counted) readPile().at(-1)?.close()
  window.setTimeout(countSteps)
}

/** Focus follows the front window: into a new one, back to where it was in one that returns, and to the page at the end. */
function followFocus(was: Pile, now: Pile) {
  const front = now.at(-1)
  if (front?.id === was.at(-1)?.id) return
  if (!front) {
    const back = outside instanceof HTMLElement && outside.isConnected && outside !== document.body ? outside : document.querySelector<HTMLElement>('main, h1')
    outside = null
    focused.clear()
    const at = document.activeElement
    // Only return focus when it is still inside the closing window or nowhere, so Cmd+K Search keeps focus.
    if (at && at !== document.body && !host?.contains(at)) return
    if (back && !back.matches(FOCUSABLE)) back.tabIndex = -1
    return quietFocus(back)
  }
  if (!was.some(card => card.id === front.id)) return
  const kept = focused.get(front.id)
  quietFocus(kept?.isConnected && !kept.closest('[inert]') ? kept : sheetOf(front.id))
}

let before: Pile = []
let escapeOff: (() => void) | null = null
watchPile(() => {
  const was = before
  const now = (before = readPile())
  if (!was.length) {
    // One pop-up made way for another in the same moment: the page's own place is still the older one.
    if (!host?.contains(document.activeElement)) outside = openerNow()
    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('popstate', onBack)
    escapeOff = onEscape(() => readPile().at(-1)?.close())
  }
  cover(now.length > 0)
  // After React has made the front window the one within reach.
  window.setTimeout(() => { if (before === now) followFocus(was, now) })
  window.setTimeout(countSteps)
  if (!now.length) {
    window.removeEventListener('keydown', onKeyDown)
    escapeOff?.()
    escapeOff = null
  }
})
