import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { X } from 'lucide-react'
import { useAccountState } from '../../account/accountState'
import { useAuthActions } from '../auth/clerkAuth'
import { takeOpenState, usingRealAccount } from './devHome'
import { DEV_STATE_GROUPS, DEV_STATES, openDevState, type DevStateId } from './devStates'
import { setDevStatesMenuOpen, toggleDevStatesMenu, useDevStatesMenuOpen } from './devStatesMenu'
import './devStatePanel.css'

/**
 * The States panel, on every Dev page (SiteApp loads it only where there is a Dev home, so never on Beta or the public
 * site). It opens from the menu's States row, or with Ctrl and the full stop.
 */
export default function DevStatePanel() {
  const open = useDevStatesMenuOpen()
  const { signOut } = useAuthActions()
  useEffect(() => {
    // A state asked for while a real account was in use: this page has Dev's own home now, so it can open.
    const asked = takeOpenState()
    if (asked) void openDevState(asked, signOut)
  }, [signOut])
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (!event.ctrlKey || event.key !== '.') return
      event.preventDefault()
      toggleDevStatesMenu()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])
  if (!open || typeof document === 'undefined') return null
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

  const real = usingRealAccount()
  const change = real ? auth.signInAsDev : auth.useRealAccount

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
      <p className="sx-dev-states-whose" data-testid="dev-states-whose">
        {real ? 'You are using a real account. A state opens in Dev\'s own account and leaves it as it is.' : 'Dev has its own account and saved data, apart from yours.'}
        {change && (
          <button type="button" data-testid="dev-states-change-account" onClick={change}>
            {real ? 'Use the Dev Account' : 'Use a Real Account'}
          </button>
        )}
      </p>
      <div className="sx-dev-states-list">
        {DEV_STATE_GROUPS.map(group => (
          <section key={group} className="sx-dev-states-group" aria-label={group} data-testid={`dev-states-group-${group}`}>
            <h3 className="sx-dev-states-group-title">{group}</h3>
            <div className="sx-dev-states-group-items">
              {DEV_STATES.filter(state => state.group === group).map(state => (
                <button
                  key={state.id}
                  type="button"
                  className="sx-dev-states-btn"
                  disabled={busy}
                  data-testid={`dev-state-${state.id}`}
                  onClick={() => pick(state.id)}
                >
                  {state.label}
                </button>
              ))}
            </div>
          </section>
        ))}
      </div>
    </aside>
  )
}
