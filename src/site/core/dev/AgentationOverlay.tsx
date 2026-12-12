import { useEffect } from 'react'
import { Agentation } from 'agentation'
import type { SyntaxChannel } from '../channel'

export interface AgentationOverlayProps {
  channel: SyntaxChannel
}

/**
 * The closed feedback button sits in the toolbar's shadow root, where the
 * site's focus ring cannot reach it, so a Tab stop on it is invisible (J2,
 * rule 8). While the toolbar is closed its buttons leave the Tab order; it
 * still opens by pointer or Ctrl+Shift+F, and once open it takes focus as
 * usual.
 */
export function syncAgentationTabStops(root: ParentNode): void {
  const toggles = root.querySelectorAll<HTMLElement>('button[aria-expanded]')
  for (const toggle of toggles) {
    const closed = toggle.getAttribute('aria-expanded') === 'false'
    if (closed && toggle.tabIndex !== -1) toggle.tabIndex = -1
    if (!closed && toggle.tabIndex === -1) toggle.removeAttribute('tabindex')
  }
}

export default function AgentationOverlay({ channel }: AgentationOverlayProps) {
  const appName = channel === 'beta' ? 'Syntax Beta' : 'Syntax Dev'

  useEffect(() => {
    if (typeof MutationObserver === 'undefined') return
    let observer: MutationObserver | null = null
    const attach = (): boolean => {
      const shadow = document.querySelector('agentation-toolbar')?.shadowRoot
      if (!shadow) return false
      syncAgentationTabStops(shadow)
      observer = new MutationObserver(() => syncAgentationTabStops(shadow))
      observer.observe(shadow, { subtree: true, childList: true, attributes: true, attributeFilter: ['aria-expanded'] })
      return true
    }
    if (attach()) return () => observer?.disconnect()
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
    }
  }, [])

  return <Agentation useHashLocation appName={appName} />
}
