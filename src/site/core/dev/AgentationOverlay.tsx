import { useEffect, useState } from 'react'
import { Agentation } from 'agentation'
import type { SyntaxChannel } from '../channel'
import { logInfo, logWarn } from '../log'
import { isDevStatesMenuOpen, setDevStatesMenuOpen, subscribeDevStatesMenu, toggleDevStatesMenu } from './devStatesMenu'

export interface AgentationOverlayProps {
  channel: SyntaxChannel
  /** Adds the States button to the toolbar (Dev and local only). */
  statesEnabled?: boolean
  fullscreen?: boolean
}

const STATES_ATTR = 'data-syntax-states'

/**
 * The closed feedback button sits in the toolbar's shadow root, where the
 * site's focus ring cannot reach it, so a Tab stop on it is invisible (J2,
 * rule 8). While the toolbar is closed its buttons leave the Tab order; it
 * still opens by pointer or Ctrl+Shift+F, and once open it takes focus as
 * usual. The States button follows the toolbar's own controls, not this rule.
 */
export function syncAgentationTabStops(root: ParentNode): void {
  const toggles = root.querySelectorAll<HTMLElement>('button[aria-expanded]')
  for (const toggle of toggles) {
    if (toggle.closest(`[${STATES_ATTR}]`)) continue
    const closed = toggle.getAttribute('aria-expanded') === 'false'
    if (closed && toggle.tabIndex !== -1) toggle.tabIndex = -1
    if (!closed && toggle.tabIndex === -1) toggle.removeAttribute('tabindex')
  }
}

const LAYERS_ICON =
  '<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
  '<path d="m12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83Z"/>' +
  '<path d="m22 17.65-9.17 4.16a2 2 0 0 1-1.66 0L2 17.65"/>' +
  '<path d="m22 12.65-9.17 4.16a2 2 0 0 1-1.66 0L2 12.65"/></svg>'

/** The toolbar's row of controls, found by its Settings button. */
function findControls(shadow: ShadowRoot): { row: HTMLElement; settings: HTMLElement } | null {
  const settingsButton = shadow.querySelector<HTMLElement>('button[aria-label="Settings"]')
  const settings = settingsButton?.parentElement
  const row = settings?.parentElement
  if (!settingsButton || !settings || !row) return null
  return { row, settings }
}

/** Whether the toolbar is open (its controls row is shown). */
function toolbarOpen(row: HTMLElement): boolean {
  return row.getAttribute('aria-hidden') !== 'true'
}

/**
 * Puts a States button into the toolbar's controls, just before Settings, dressed in the
 * toolbar's own classes so it looks like one of its buttons. Agentation draws its toolbar
 * itself, so the button is added again whenever a redraw drops it.
 */
export function ensureStatesButton(shadow: ShadowRoot): HTMLButtonElement | null {
  const found = findControls(shadow)
  if (!found) return null
  const { row, settings } = found
  const existing = row.querySelector<HTMLButtonElement>(`[${STATES_ATTR}] button`)
  if (existing) return existing

  const settingsButton = settings.querySelector('button')
  const tooltipClass = settings.querySelector('span')?.className ?? ''
  const wrapper = document.createElement('div')
  wrapper.className = settings.className
  wrapper.setAttribute(STATES_ATTR, 'true')

  const button = document.createElement('button')
  button.type = 'button'
  button.className = settingsButton?.className ?? ''
  button.setAttribute('aria-label', 'States')
  button.setAttribute('aria-haspopup', 'dialog')
  button.setAttribute('aria-expanded', 'false')
  button.setAttribute('data-testid', 'agentation-states-button')
  button.innerHTML = LAYERS_ICON
  button.addEventListener('click', event => {
    event.stopPropagation()
    toggleDevStatesMenu()
  })
  wrapper.appendChild(button)

  if (tooltipClass) {
    const tip = document.createElement('span')
    tip.className = tooltipClass
    tip.textContent = 'States'
    wrapper.appendChild(tip)
  }

  row.insertBefore(wrapper, settings)
  return button
}

const LIFT_ATTR = 'data-syntax-lift'
const STYLE_ATTR = 'data-syntax-toolbar-style'
const STATES_ON_ATTR = 'data-sx-states'
const NARROW_ATTR = 'data-sx-narrow'
const MORE_LEFT_ATTR = 'data-sx-more-left'
const MORE_RIGHT_ATTR = 'data-sx-more-right'
const ARROW_ATTR = 'data-sx-bar-arrow'
/** Where Agentation keeps a dragged toolbar's place between visits. */
export const AGENTATION_POSITION_KEY = 'feedback-toolbar-position'

const CONTAINER = '[data-agentation-toolbar] > [class*="toolbarContainer___"]'
const ROW = `${CONTAINER} > [class*="controlsContent___"]`

/*
 * Agentation sizes its open bar for its own buttons (297px, or 337px with Send). With States
 * added the bar grows by that button's width (--sx-extra), up to the screen width less the
 * corner margins. When even that is too narrow, the buttons scroll sideways under frosted
 * arrows, with a soft fade at each end that has more to see.
 */
const TOOLBAR_STYLE = `
@media (max-width: 768px) {
  :host([${LIFT_ATTR}]) [data-agentation-toolbar]:not([style*="top"]) {
    bottom: calc(22px + env(safe-area-inset-bottom, 0px)) !important;
  }
  /* Under a phone sheet (300), never over its key; still over the phone bar (220). */
  :host([${LIFT_ATTR}]) [data-agentation-toolbar] {
    z-index: 290 !important;
  }
}
:host([${STATES_ON_ATTR}]) [data-agentation-toolbar] {
  width: min(calc(337px + var(--sx-extra, 0px)), calc(100vw - 40px)) !important;
}
:host([${STATES_ON_ATTR}]) ${CONTAINER}[class*="expanded___"] {
  width: min(calc(297px + var(--sx-extra, 0px)), calc(100vw - 40px)) !important;
}
:host([${STATES_ON_ATTR}]) ${CONTAINER}[class*="expanded___"][class*="serverConnected___"] {
  width: min(calc(337px + var(--sx-extra, 0px)), calc(100vw - 40px)) !important;
}
:host([${NARROW_ATTR}]) ${CONTAINER}[class*="expanded___"] {
  justify-content: flex-start;
}
:host([${NARROW_ATTR}]) ${ROW} {
  flex: 0 1 auto;
  min-width: 0;
  max-width: calc(100% - 39px);
  overflow-x: auto;
  overflow-y: hidden;
  overscroll-behavior-x: contain;
  scroll-behavior: smooth;
  scrollbar-width: none;
  -webkit-mask-image: linear-gradient(to right, transparent 0, #000 var(--sx-fade-left, 0px), #000 calc(100% - var(--sx-fade-right, 0px)), transparent 100%);
  mask-image: linear-gradient(to right, transparent 0, #000 var(--sx-fade-left, 0px), #000 calc(100% - var(--sx-fade-right, 0px)), transparent 100%);
}
:host([${NARROW_ATTR}]) ${ROW}::-webkit-scrollbar {
  display: none;
}
:host([${NARROW_ATTR}]) ${ROW} > [class*="togglePlaceholder___"] {
  display: none;
}
:host([${MORE_LEFT_ATTR}]) { --sx-fade-left: 30px; }
:host([${MORE_RIGHT_ATTR}]) { --sx-fade-right: 30px; }
[${ARROW_ATTR}] {
  position: absolute;
  top: 5px;
  z-index: 2;
  display: grid;
  place-items: center;
  width: 26px;
  height: 34px;
  padding: 0;
  border: 1px solid rgba(255, 255, 255, 0.14);
  border-radius: 17px;
  background: rgba(40, 40, 40, 0.55);
  -webkit-backdrop-filter: blur(10px) saturate(1.5);
  backdrop-filter: blur(10px) saturate(1.5);
  color: rgba(255, 255, 255, 0.92);
  cursor: pointer;
  opacity: 0;
  pointer-events: none;
  transform: scale(0.85);
  transition: opacity 0.18s ease-out, transform 0.18s ease-out;
}
[${ARROW_ATTR}="left"] { left: 5px; }
[${ARROW_ATTR}="right"] { right: 44px; }
[data-agentation-theme="light"] [${ARROW_ATTR}] {
  border-color: rgba(0, 0, 0, 0.1);
  background: rgba(255, 255, 255, 0.6);
  color: rgba(0, 0, 0, 0.8);
}
:host([${NARROW_ATTR}][${MORE_LEFT_ATTR}]) [${ARROW_ATTR}="left"],
:host([${NARROW_ATTR}][${MORE_RIGHT_ATTR}]) [${ARROW_ATTR}="right"] {
  opacity: 1;
  pointer-events: auto;
  transform: none;
}
@media (prefers-reduced-motion: reduce) {
  [${ARROW_ATTR}] { transition: none; }
  :host([${NARROW_ATTR}]) ${ROW} { scroll-behavior: auto; }
}
`

const CHEVRON = (side: 'left' | 'right') =>
  '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
  `<path d="${side === 'left' ? 'm15 18-6-6 6-6' : 'm9 18 6-6-6-6'}"/></svg>`

function setHostAttr(host: Element, name: string, on: boolean): void {
  if (host.hasAttribute(name) !== on) host.toggleAttribute(name, on)
}

/** Shows the arrows and fades only at an end that has more buttons past it. */
function syncScrollEnds(shadow: ShadowRoot, row: HTMLElement): void {
  const host = shadow.host
  const narrow = host.hasAttribute(NARROW_ATTR)
  const max = row.scrollWidth - row.clientWidth
  setHostAttr(host, MORE_LEFT_ATTR, narrow && row.scrollLeft > 1)
  setHostAttr(host, MORE_RIGHT_ATTR, narrow && row.scrollLeft < max - 1)
}

function ensureArrows(shadow: ShadowRoot, container: HTMLElement, row: HTMLElement): void {
  if (!container.querySelector(`[${ARROW_ATTR}]`)) {
    for (const side of ['left', 'right'] as const) {
      const arrow = document.createElement('button')
      arrow.type = 'button'
      arrow.setAttribute(ARROW_ATTR, side)
      arrow.setAttribute('aria-label', side === 'left' ? 'Earlier Buttons' : 'More Buttons')
      arrow.setAttribute('data-testid', `agentation-bar-arrow-${side}`)
      arrow.tabIndex = -1
      arrow.innerHTML = CHEVRON(side)
      arrow.addEventListener('click', event => {
        event.stopPropagation()
        const current = container.querySelector<HTMLElement>('[class*="controlsContent___"]')
        current?.scrollBy({ left: (side === 'left' ? -1 : 1) * Math.max(80, current.clientWidth * 0.6) })
      })
      container.appendChild(arrow)
    }
  }
  const tagged = row as HTMLElement & { sxScrollWatched?: boolean }
  if (!tagged.sxScrollWatched) {
    tagged.sxScrollWatched = true
    row.addEventListener('scroll', () => syncScrollEnds(shadow, row), { passive: true })
    // The bar animates to its new width, so its ends are checked again whenever its size settles.
    if (typeof ResizeObserver !== 'undefined') new ResizeObserver(() => syncScrollEnds(shadow, row)).observe(row)
  }
}

/**
 * Keeps the toolbar's look in step with the page: beside the phone bottom bar, in the room it leaves, wide
 * enough for States, and scrolling sideways with arrows when the screen is too narrow.
 */
export function fitToolbar(shadow: ShadowRoot, options: { lift: boolean; states: boolean }): void {
  if (!shadow.querySelector(`style[${STYLE_ATTR}]`)) {
    const style = document.createElement('style')
    style.setAttribute(STYLE_ATTR, 'true')
    style.textContent = TOOLBAR_STYLE
    shadow.appendChild(style)
  }
  const host = shadow.host as HTMLElement
  setHostAttr(host, LIFT_ATTR, options.lift)

  const statesWrapper = options.states ? shadow.querySelector<HTMLElement>(`[${STATES_ATTR}]`) : null
  setHostAttr(host, STATES_ON_ATTR, Boolean(statesWrapper))
  // offsetWidth ignores the row's open and close scaling, so this is the button's real width.
  const extra = statesWrapper ? statesWrapper.offsetWidth + 6 : 0
  const extraValue = `${extra}px`
  if (host.style.getPropertyValue('--sx-extra') !== extraValue) host.style.setProperty('--sx-extra', extraValue)

  const container = shadow.querySelector<HTMLElement>(CONTAINER)
  const row = shadow.querySelector<HTMLElement>(ROW)
  if (!container || !row) return
  const expanded = /expanded___/.test(container.className)
  const base = /serverConnected___/.test(container.className) ? 337 : 297
  const narrow = expanded && base + extra > window.innerWidth - 40
  setHostAttr(host, NARROW_ATTR, narrow)
  ensureArrows(shadow, container, row)
  syncScrollEnds(shadow, row)
}

function syncStatesButton(button: HTMLButtonElement | null): void {
  if (!button) return
  const value = isDevStatesMenuOpen() ? 'true' : 'false'
  // Only real changes: each write is seen by the observer that called this.
  if (button.getAttribute('aria-expanded') !== value) button.setAttribute('aria-expanded', value)
  if (button.getAttribute('data-active') !== value) button.setAttribute('data-active', value)
}

function forgetDraggedPlace(): boolean {
  try {
    if (localStorage.getItem(AGENTATION_POSITION_KEY) === null) return false
    localStorage.removeItem(AGENTATION_POSITION_KEY)
    return true
  } catch {
    return false
  }
}

export default function AgentationOverlay({ channel, statesEnabled = false, fullscreen = false }: AgentationOverlayProps) {
  const appName = channel === 'beta' ? 'Syntax Beta' : 'Syntax Dev'
  // A toolbar dragged away goes back to its corner on the next visit and after a resize.
  // Agentation reads its kept place only when it starts, so it starts again after a resize.
  const [mountKey, setMountKey] = useState(() => {
    forgetDraggedPlace()
    return 0
  })

  useEffect(() => {
    if (typeof MutationObserver === 'undefined') return
    let observer: MutationObserver | null = null
    let offMenu: (() => void) | null = null
    let shadowRoot: ShadowRoot | null = null
    let warned = false
    let resizeTimer = 0
    const refresh = (shadow: ShadowRoot) => {
      syncAgentationTabStops(shadow)
      const button = statesEnabled ? ensureStatesButton(shadow) : null
      fitToolbar(shadow, { lift: !fullscreen, states: statesEnabled })
      if (!statesEnabled) return
      if (!button && !warned) {
        warned = true
        logWarn('dev', 'dev.states_button_missing', 'The States button could not find its place in the feedback toolbar.')
      }
      syncStatesButton(button)
      const controls = findControls(shadow)
      if (controls && !toolbarOpen(controls.row) && isDevStatesMenuOpen()) setDevStatesMenuOpen(false)
    }
    const onResize = () => {
      if (shadowRoot) refresh(shadowRoot)
      window.clearTimeout(resizeTimer)
      resizeTimer = window.setTimeout(() => {
        const bar = shadowRoot?.querySelector<HTMLElement>('[data-agentation-toolbar]')
        const moved = Boolean(bar?.style.left || bar?.style.top)
        if (forgetDraggedPlace() || moved) {
          logInfo('dev', 'dev.toolbar_recentred', 'Put the feedback toolbar back in its corner after a resize.')
          setMountKey(key => key + 1)
        }
      }, 200)
    }
    window.addEventListener('resize', onResize)
    const attach = (): boolean => {
      const shadow = document.querySelector('agentation-toolbar')?.shadowRoot
      if (!shadow) return false
      shadowRoot = shadow
      refresh(shadow)
      observer = new MutationObserver(() => refresh(shadow))
      observer.observe(shadow, {
        subtree: true,
        childList: true,
        attributes: true,
        attributeFilter: ['aria-expanded', 'aria-hidden', 'class'],
      })
      offMenu = subscribeDevStatesMenu(() => refresh(shadow))
      return true
    }
    // The toolbar mounts its host and shadow root a moment after this
    // component; look again a few times, then give up quietly.
    let tries = 0
    const timer = attach()
      ? 0
      : window.setInterval(() => {
          tries += 1
          if (attach() || tries >= 40) window.clearInterval(timer)
        }, 250)
    return () => {
      window.clearInterval(timer)
      window.clearTimeout(resizeTimer)
      window.removeEventListener('resize', onResize)
      observer?.disconnect()
      offMenu?.()
      setDevStatesMenuOpen(false)
    }
  }, [statesEnabled, fullscreen, mountKey])

  return <Agentation key={mountKey} useHashLocation appName={appName} />
}
