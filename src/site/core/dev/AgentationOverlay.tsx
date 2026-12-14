import { useEffect } from 'react'
import { Agentation } from 'agentation'
import type { SyntaxChannel } from '../channel'
import { logWarn } from '../log'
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
const LIFT_STYLE_ATTR = 'data-syntax-lift-style'

/**
 * On phones the site's bottom bar sits where the toolbar's round button would, so the toolbar
 * moves up above it there. Full-screen pages (sign-in, welcome) have no bottom bar. A toolbar
 * the person dragged somewhere else keeps its place.
 */
export function liftAboveBottomBar(shadow: ShadowRoot, lift: boolean): void {
  if (!shadow.querySelector(`style[${LIFT_STYLE_ATTR}]`)) {
    const style = document.createElement('style')
    style.setAttribute(LIFT_STYLE_ATTR, 'true')
    style.textContent =
      `@media (max-width: 768px) { :host([${LIFT_ATTR}]) [data-agentation-toolbar]:not([style*="top"]) { bottom: calc(96px + env(safe-area-inset-bottom, 0px)) !important; } }`
    shadow.appendChild(style)
  }
  const host = shadow.host
  if (host.hasAttribute(LIFT_ATTR) !== lift) host.toggleAttribute(LIFT_ATTR, lift)
}

function syncStatesButton(button: HTMLButtonElement | null): void {
  if (!button) return
  const value = isDevStatesMenuOpen() ? 'true' : 'false'
  // Only real changes: each write is seen by the observer that called this.
  if (button.getAttribute('aria-expanded') !== value) button.setAttribute('aria-expanded', value)
  if (button.getAttribute('data-active') !== value) button.setAttribute('data-active', value)
}

export default function AgentationOverlay({ channel, statesEnabled = false, fullscreen = false }: AgentationOverlayProps) {
  const appName = channel === 'beta' ? 'Syntax Beta' : 'Syntax Dev'

  useEffect(() => {
    if (typeof MutationObserver === 'undefined') return
    let observer: MutationObserver | null = null
    let offMenu: (() => void) | null = null
    let warned = false
    const refresh = (shadow: ShadowRoot) => {
      syncAgentationTabStops(shadow)
      liftAboveBottomBar(shadow, !fullscreen)
      if (!statesEnabled) return
      const button = ensureStatesButton(shadow)
      if (!button && !warned) {
        warned = true
        logWarn('dev', 'dev.states_button_missing', 'The States button could not find its place in the feedback toolbar.')
      }
      syncStatesButton(button)
      const controls = findControls(shadow)
      if (controls && !toolbarOpen(controls.row) && isDevStatesMenuOpen()) setDevStatesMenuOpen(false)
    }
    const attach = (): boolean => {
      const shadow = document.querySelector('agentation-toolbar')?.shadowRoot
      if (!shadow) return false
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
    if (attach()) {
      return () => {
        observer?.disconnect()
        offMenu?.()
        setDevStatesMenuOpen(false)
      }
    }
    // The toolbar mounts its host and shadow root a moment after this
    // component; look again a few times, then give up quietly.
    let tries = 0
    const timer = window.setInterval(() => {
      tries += 1
      if (attach() || tries >= 40) window.clearInterval(timer)
    }, 250)
    return () => {
      window.clearInterval(timer)
      observer?.disconnect()
      offMenu?.()
      setDevStatesMenuOpen(false)
    }
  }, [statesEnabled, fullscreen])

  return <Agentation useHashLocation appName={appName} />
}
