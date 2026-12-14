import { useEffect, useLayoutEffect, useRef, useState, type FormEvent } from 'react'
import { createPortal } from 'react-dom'
import { BookmarkPlus, Check, ChevronDown, ChevronUp, Layers, RotateCcw, Trash2, X } from 'lucide-react'
import type { SyntaxChannel } from '../channel'
import { getSiteAccount } from '../../account'
import { useAuthActions } from '../auth/clerkAuth'
import {
  DEV_PRESETS,
  DEV_STATE_GROUPS,
  deleteCustomDevState,
  isDevStatesEnabled,
  requestDevState,
  saveCustomDevState,
  useDevStateSnapshot,
  type DevStateRequest,
} from './devStateStore'
import { setDevStatesMenuOpen, useDevStatesMenuOpen } from './devStatesMenu'
import './devStatePanel.css'

export interface DevStatePanelProps {
  channel: SyntaxChannel
}

interface PanelPlace {
  right: number
  bottom: number
  /** The room above the toolbar, so the panel never runs off the top of the screen. */
  maxHeight: number
}

/** Where the panel sits: just above the Agentation toolbar, lined up with its right edge. */
function placeAboveToolbar(): PanelPlace | null {
  if (typeof document === 'undefined') return null
  const shadow = document.querySelector('agentation-toolbar')?.shadowRoot
  const bar = shadow?.querySelector<HTMLElement>('[data-agentation-toolbar]')?.firstElementChild as HTMLElement | null | undefined
  if (!bar) return null
  const rect = bar.getBoundingClientRect()
  if (rect.width === 0 && rect.height === 0) return null
  const right = Math.max(12, Math.round(window.innerWidth - rect.right))
  const bottom = Math.max(12, Math.round(window.innerHeight - rect.top + 10))
  return { right, bottom, maxHeight: Math.max(160, window.innerHeight - bottom - 12) }
}

/**
 * The States panel (Dev builds, previews and local dev; never Stable or Beta). It opens from
 * the States button in the Agentation toolbar and puts the whole site into any state in one
 * press: signed out, each welcome path and step, home, school, settings, saved states.
 */
export function DevStatePanel({ channel }: DevStatePanelProps) {
  const open = useDevStatesMenuOpen()
  const enabled = isDevStatesEnabled(channel)
  if (!enabled || !open || typeof document === 'undefined') return null
  return createPortal(<DevStatesPanelBody />, document.body)
}

function DevStatesPanelBody() {
  const [customName, setCustomName] = useState('')
  const [busy, setBusy] = useState(false)
  const [place, setPlace] = useState(placeAboveToolbar)
  const [more, setMore] = useState({ up: false, down: false })
  const rootRef = useRef<HTMLElement>(null)
  const bodyRef = useRef<HTMLDivElement>(null)
  const snapshot = useDevStateSnapshot()
  const auth = useAuthActions()

  useLayoutEffect(() => {
    const sync = () => {
      const next = placeAboveToolbar()
      setPlace(prev =>
        prev && next && prev.right === next.right && prev.bottom === next.bottom && prev.maxHeight === next.maxHeight ? prev : next,
      )
    }
    // The toolbar slides and resizes after the window does, so look again once it has settled.
    const timers: number[] = []
    const onResize = () => {
      sync()
      for (const ms of [120, 450]) timers.push(window.setTimeout(sync, ms))
    }
    sync()
    window.addEventListener('resize', onResize)
    return () => {
      window.removeEventListener('resize', onResize)
      for (const t of timers) window.clearTimeout(t)
    }
  }, [])

  // Arrows and fades show only at an end of the list that has more past it.
  useLayoutEffect(() => {
    const body = bodyRef.current
    if (!body) return
    const sync = () => {
      const up = body.scrollTop > 1
      const down = body.scrollTop + body.clientHeight < body.scrollHeight - 1
      setMore(prev => (prev.up === up && prev.down === down ? prev : { up, down }))
    }
    sync()
    body.addEventListener('scroll', sync, { passive: true })
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(sync)
    observer?.observe(body)
    return () => {
      body.removeEventListener('scroll', sync)
      observer?.disconnect()
    }
  }, [snapshot.customStates.length])

  const scrollList = (direction: 1 | -1) => {
    const body = bodyRef.current
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    body?.scrollBy({ top: direction * Math.max(120, body.clientHeight * 0.6), behavior: reduced ? 'auto' : 'smooth' })
  }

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

  const go = (req: DevStateRequest) => {
    if (busy) return
    setBusy(true)
    void requestDevState(req, {
      signedIn: Boolean(getSiteAccount()) || auth.isSignedIn,
      signOut: auth.signOut,
    }).then(ok => {
      if (!ok) setBusy(false)
    })
  }

  const handleSaveCustom = (event: FormEvent) => {
    event.preventDefault()
    const saved = saveCustomDevState(customName)
    if (saved) setCustomName('')
  }

  return (
    <aside
      ref={rootRef}
      id="sx-dev-states-panel"
      className="sx-dev-states-panel"
      role="dialog"
      aria-label="States"
      tabIndex={-1}
      data-feedback-toolbar="true"
      data-syntax-dev-layer="true"
      data-testid="dev-states-panel"
      data-active-state={snapshot.active?.id ?? ''}
      aria-busy={busy || undefined}
      data-more-up={more.up || undefined}
      data-more-down={more.down || undefined}
      style={place ? { right: place.right, bottom: place.bottom, maxHeight: `min(${place.maxHeight}px, 600px)` } : undefined}
    >
      <header className="sx-dev-states-head">
        <div className="sx-dev-states-head-copy">
          <Layers size={15} strokeWidth={2.2} aria-hidden="true" />
          <h2 className="sx-dev-states-title">States</h2>
          {snapshot.active && (
            <span className="sx-dev-states-badge" data-testid="dev-states-active-label">
              {snapshot.active.label}
            </span>
          )}
        </div>
        <button
          type="button"
          className="sx-dev-states-close"
          aria-label="Close States"
          data-testid="dev-states-close"
          onClick={() => setDevStatesMenuOpen(false)}
        >
          <X size={15} strokeWidth={2.2} aria-hidden="true" />
        </button>
      </header>

      <div className="sx-dev-states-scroll">
        <button
          type="button"
          className="sx-dev-states-arrow"
          data-side="up"
          aria-label="Scroll Up"
          tabIndex={-1}
          data-testid="dev-states-arrow-up"
          onClick={() => scrollList(-1)}
        >
          <ChevronUp size={16} strokeWidth={2.4} aria-hidden="true" />
        </button>
        <div ref={bodyRef} className="sx-dev-states-body" data-testid="dev-states-body">
          {DEV_STATE_GROUPS.map(group => {
            const items = DEV_PRESETS.filter(p => p.group === group.id)
            const useTwoCol = group.id === 'account' || group.id === 'app' || group.id === 'settings'
            return (
              <section
                key={group.id}
                className="sx-dev-states-group"
                aria-label={group.title}
                data-testid={`dev-states-group-${group.id}`}
              >
                <h3 className="sx-dev-states-group-title">{group.title}</h3>
                <div className={useTwoCol ? 'sx-dev-states-grid' : 'sx-dev-states-list'}>
                  {items.map(preset => {
                    const active = snapshot.active?.kind === 'preset' && snapshot.active.id === preset.id
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        className="sx-dev-states-btn"
                        title={preset.description}
                        disabled={busy}
                        data-active={active ? 'true' : undefined}
                        aria-pressed={active}
                        data-testid={`dev-state-${preset.id}`}
                        onClick={() => go({ kind: 'preset', id: preset.id })}
                      >
                        <span className="sx-dev-states-btn-label">{preset.label}</span>
                        {active && <Check size={14} strokeWidth={2.8} className="sx-dev-states-btn-check" aria-hidden="true" />}
                      </button>
                    )
                  })}
                </div>
              </section>
            )
          })}

          <section className="sx-dev-states-group" aria-label="Saved States" data-testid="dev-states-group-custom">
            <h3 className="sx-dev-states-group-title">Saved States</h3>
            <form className="sx-dev-states-save-form" onSubmit={handleSaveCustom}>
              <input
                type="text"
                className="sx-dev-states-input"
                placeholder="Name This State"
                aria-label="State Name"
                data-testid="dev-states-custom-input"
                value={customName}
                onChange={e => setCustomName(e.target.value)}
              />
              <button
                type="submit"
                className="sx-dev-states-save-btn"
                disabled={!customName.trim() || busy}
                data-testid="dev-states-save-current"
              >
                <BookmarkPlus size={14} strokeWidth={2.2} aria-hidden="true" />
                <span>Save</span>
              </button>
            </form>

            {snapshot.customStates.length === 0 ? (
              <p className="sx-dev-states-empty" data-testid="dev-states-custom-empty">
                Save this screen under a name to come back to it later.
              </p>
            ) : (
              <div className="sx-dev-states-list" data-testid="dev-states-custom-list">
                {snapshot.customStates.map(item => {
                  const active = snapshot.active?.kind === 'custom' && snapshot.active.id === item.id
                  return (
                    <div key={item.id} className="sx-dev-states-custom-row" data-testid={`dev-custom-row-${item.id}`}>
                      <button
                        type="button"
                        className="sx-dev-states-btn"
                        disabled={busy}
                        data-active={active ? 'true' : undefined}
                        aria-pressed={active}
                        data-testid={`dev-custom-load-${item.id}`}
                        onClick={() => go({ kind: 'custom', id: item.id })}
                      >
                        <span className="sx-dev-states-btn-label">{item.name}</span>
                        {active && <Check size={14} strokeWidth={2.8} className="sx-dev-states-btn-check" aria-hidden="true" />}
                      </button>
                      <button
                        type="button"
                        className="sx-dev-states-del-btn"
                        aria-label={`Delete ${item.name}`}
                        disabled={busy}
                        data-testid={`dev-custom-delete-${item.id}`}
                        onClick={() => deleteCustomDevState(item.id)}
                      >
                        <Trash2 size={14} strokeWidth={2.2} aria-hidden="true" />
                      </button>
                    </div>
                  )
                })}
              </div>
            )}
          </section>
        </div>
        <button
          type="button"
          className="sx-dev-states-arrow"
          data-side="down"
          aria-label="Scroll Down"
          tabIndex={-1}
          data-testid="dev-states-arrow-down"
          onClick={() => scrollList(1)}
        >
          <ChevronDown size={16} strokeWidth={2.4} aria-hidden="true" />
        </button>
      </div>

      <footer className="sx-dev-states-foot">
        <button
          type="button"
          className="sx-dev-states-reset-btn"
          disabled={busy}
          data-testid="dev-state-reset-everything"
          onClick={() => go({ kind: 'reset' })}
        >
          <RotateCcw size={14} strokeWidth={2.4} aria-hidden="true" />
          <span>Reset Everything</span>
        </button>
      </footer>
    </aside>
  )
}
