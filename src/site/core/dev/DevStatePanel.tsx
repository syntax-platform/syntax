import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { ChevronDown, X } from 'lucide-react'
import { useAccountState } from '../../account/accountState'
import { useAuthActions } from '../auth/clerkAuth'
import { takeOpenState, usingRealAccount } from './devHome'
import { DEV_STATE_GROUPS, DEV_STATES, openDevState, type DevStateGroup, type DevStateId } from './devStates'
import { foldDevStatesMenu, setDevStatesMenuOpen, toggleDevStatesMenu, useDevStatesPanel } from './devStatesMenu'
import './devStatePanel.css'

/**
 * The States panel, on every Dev page (SiteApp loads it only where there is a Dev home, so never on Beta or the public
 * site). It opens from the menu's States row, or with Ctrl and the full stop, and stays open from state to state until
 * its X is pressed (N161).
 */
export default function DevStatePanel() {
  const { open } = useDevStatesPanel()
  const { signOut } = useAuthActions()
  // Open when the page loaded, so it carried over from the last state: it neither rises in again nor takes the focus.
  const [carried, setCarried] = useState(open)
  useEffect(() => {
    if (!open) setCarried(false)
  }, [open])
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
  return createPortal(<DevStatesPanelBody carried={carried} />, document.body)
}

function DevStatesPanelBody({ carried }: { carried: boolean }) {
  const { current: currentId, folded } = useDevStatesPanel()
  const current = DEV_STATES.find(state => state.id === currentId)
  const [group, setGroup] = useState<DevStateGroup>(current?.group ?? 'Home')
  const [opening, setOpening] = useState<DevStateId | null>(null)
  const rootRef = useRef<HTMLElement>(null)
  const listRef = useRef<HTMLDivElement>(null)
  const signedIn = useAccountState().account !== null
  const auth = useAuthActions()

  useEffect(() => {
    if (!carried) rootRef.current?.focus({ preventScroll: true })
    // The state opened last can be below the fold of a long list. Only the list scrolls, never the page.
    const list = listRef.current
    const now = list?.querySelector<HTMLElement>('[aria-current]')
    if (list && now) list.scrollTop = now.offsetTop + now.offsetHeight - list.clientHeight + 12
  }, [carried])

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
    setOpening(id)
    void openDevState(id, async () => {
      return signedIn ? auth.signOut() : true
    }).finally(() => setOpening(null))
  }

  const real = usingRealAccount()
  const changeAccount = real ? auth.signInAsDev : auth.useRealAccount

  return (
    <aside
      ref={rootRef}
      className="sx-dev-states-panel"
      role="dialog"
      aria-label="States"
      tabIndex={-1}
      data-carried={carried || undefined}
      data-folded={folded || undefined}
      data-syntax-dev-layer="true"
      data-testid="dev-states-panel"
    >
      <header className="sx-dev-states-head">
        <div className="sx-dev-states-name">
          <h2 className="sx-dev-states-title">States</h2>
          {current && (
            <p className="sx-dev-states-now" data-testid="dev-states-now">
              {current.group} · {current.label}
            </p>
          )}
        </div>
        <button type="button" className="sx-dev-states-round is-fold" aria-label={folded ? 'Show All States' : 'Fold States'} aria-expanded={!folded} data-testid="dev-states-fold" onClick={() => foldDevStatesMenu(!folded)}>
          <ChevronDown size={17} strokeWidth={2.2} aria-hidden="true" />
        </button>
        <button type="button" className="sx-dev-states-round" aria-label="Close States" data-testid="dev-states-close" onClick={() => setDevStatesMenuOpen(false)}>
          <X size={16} strokeWidth={2.2} aria-hidden="true" />
        </button>
      </header>
      <div className="sx-dev-states-body" hidden={folded}>
        <div className="sx-dev-states-tabs" role="group" aria-label="Screens">
          {DEV_STATE_GROUPS.map(name => (
            <button key={name} type="button" className="sx-dev-states-tab" aria-pressed={name === group} data-testid={`dev-states-tab-${name}`} onClick={() => setGroup(name)}>
              {name}
            </button>
          ))}
        </div>
        <div ref={listRef} className="sx-dev-states-list">
          {DEV_STATE_GROUPS.map(name => (
            <section key={name} className="sx-dev-states-group" aria-label={name} hidden={name !== group} data-testid={`dev-states-group-${name}`}>
              {DEV_STATES.filter(state => state.group === name).map(state => (
                <button
                  key={state.id}
                  type="button"
                  className="sx-dev-states-btn"
                  aria-current={state.id === currentId || undefined}
                  data-opening={state.id === opening || undefined}
                  disabled={opening !== null}
                  data-testid={`dev-state-${state.id}`}
                  onClick={() => pick(state.id)}
                >
                  {state.label}
                </button>
              ))}
            </section>
          ))}
          <p className="sx-dev-states-whose" data-testid="dev-states-whose">
            <span>{real ? 'You are using a real account. A state opens in Dev\'s own account and leaves it as it is.' : 'Dev has its own account and saved data, apart from yours.'}</span>
            {changeAccount && (
              <button type="button" data-testid="dev-states-change-account" onClick={changeAccount}>
                {real ? 'Use the Dev Account' : 'Use a Real Account'}
              </button>
            )}
          </p>
        </div>
      </div>
    </aside>
  )
}
