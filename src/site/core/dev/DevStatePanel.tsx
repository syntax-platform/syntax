import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { X } from 'lucide-react'
import type { SyntaxChannel } from '../channel'
import { isClerkActiveHere } from '../../account'
import { useAccountState } from '../../account/accountState'
import { useAuthActions } from '../auth/clerkAuth'
import { DEV_STATE_GROUPS, DEV_STATES, isDevStatesEnabled, openDevState, type DevStateId } from './devStates'
import { setDevStatesMenuOpen, toggleDevStatesMenu, useDevStatesMenuOpen } from './devStatesMenu'
import './devStatePanel.css'

/**
 * The States panel (Dev builds, previews and local dev; never Stable or Beta). It opens from the menu's States row, or
 * with Ctrl and the full stop.
 */
export function DevStatePanel({ channel }: { channel: SyntaxChannel }) {
  const open = useDevStatesMenuOpen()
  const enabled = isDevStatesEnabled(channel)
  useEffect(() => {
    if (!enabled) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (!event.ctrlKey || event.key !== '.') return
      event.preventDefault()
      toggleDevStatesMenu()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [enabled])
  if (!enabled || !open || typeof document === 'undefined') return null
  return createPortal(<DevStatesPanelBody />, document.body)
}

function DevStatesPanelBody() {
  const [busy, setBusy] = useState(false)
  const rootRef = useRef<HTMLElement>(null)
  const signedIn = useAccountState().account !== null
  const auth = useAuthActions()

  useEffect(() => {
    rootRef.current?.focus({ preventScroll: true })
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setDevStatesMenuOpen(false)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  // An open sheet closes when something outside it is pressed and keeps focus inside it.
  // Presses in this panel stay here, so the panel works over any sheet or window.
  useEffect(() => {
    const root = rootRef.current
    if (!root) return
    const stop = (event: Event) => event.stopPropagation()
    root.addEventListener('pointerdown', stop)
    root.addEventListener('focusin', stop)
    return () => {
      root.removeEventListener('pointerdown', stop)
      root.removeEventListener('focusin', stop)
    }
  }, [])

  const pick = (id: DevStateId) => {
    setBusy(true)
    void openDevState(id, async () => {
      return signedIn ? auth.signOut() : true
    }).finally(() => setBusy(false))
  }

  // Emptying a real account would only last until its cloud copy came back.
  const whyNot = (needs: (typeof DEV_STATES)[number]['needs']) =>
    needs !== 'nothing' && !signedIn ? 'Sign in first'
    : needs === 'test-account' && isClerkActiveHere() ? 'Only with the dev account, so real progress is never cleared'
    : undefined

  return (
    <aside
      ref={rootRef}
      className="sx-dev-states-panel"
      role="dialog"
      aria-label="States"
      tabIndex={-1}
      data-syntax-dev-layer="true"
      data-testid="dev-states-panel"
    >
      <header className="sx-dev-states-head">
        <h2 className="sx-dev-states-title">States</h2>
        <button type="button" className="sx-dev-states-close" aria-label="Close States" data-testid="dev-states-close" onClick={() => setDevStatesMenuOpen(false)}>
          <X size={15} strokeWidth={2.2} aria-hidden="true" />
        </button>
      </header>
      <div className="sx-dev-states-list">
        {DEV_STATE_GROUPS.map(group => (
          <section key={group} className="sx-dev-states-group" aria-label={group} data-testid={`dev-states-group-${group}`}>
            <h3 className="sx-dev-states-group-title">{group}</h3>
            <div className="sx-dev-states-group-items">
              {DEV_STATES.filter(state => state.group === group).map(state => {
                const reason = whyNot(state.needs)
                return (
                  <button
                    key={state.id}
                    type="button"
                    className="sx-dev-states-btn"
                    title={reason}
                    disabled={busy || reason !== undefined}
                    data-testid={`dev-state-${state.id}`}
                    onClick={() => pick(state.id)}
                  >
                    {state.label}
                  </button>
                )
              })}
            </div>
          </section>
        ))}
      </div>
    </aside>
  )
}
