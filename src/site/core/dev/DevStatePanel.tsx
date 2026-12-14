import { useEffect, useRef, useState, type FormEvent } from 'react'
import { BookmarkPlus, Check, Layers, RotateCcw, Trash2, X } from 'lucide-react'
import type { SyntaxChannel } from '../channel'
import {
  DEV_PRESETS,
  DEV_STATE_GROUPS,
  applyDevPreset,
  deleteCustomDevState,
  isDevStatesEnabled,
  loadCustomDevState,
  resetEverythingDevState,
  saveCustomDevState,
  useDevStateSnapshot,
} from './devStateStore'
import './devStatePanel.css'

export interface DevStatePanelProps {
  channel: SyntaxChannel
  currentRoute?: string
  fullscreen?: boolean
  onNavigate?: (path: string) => void
}

/**
 * Dev States overlay panel (Dev builds, PR previews, and local dev only; never Stable).
 * Lets reviewers and the owner jump straight to any website state, onboarding path,
 * or individual onboarding step in one click, and save/load/delete custom snapshots.
 */
export function DevStatePanel({
  channel,
  currentRoute = '/',
  fullscreen = false,
  onNavigate,
}: DevStatePanelProps) {
  const [open, setOpen] = useState(false)
  const [customName, setCustomName] = useState('')
  const rootRef = useRef<HTMLDivElement>(null)
  const snapshot = useDevStateSnapshot()

  useEffect(() => {
    if (!open) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false)
    }
    const onPointerDown = (event: PointerEvent) => {
      if (rootRef.current && event.target instanceof Node && !rootRef.current.contains(event.target)) {
        setOpen(false)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('pointerdown', onPointerDown)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('pointerdown', onPointerDown)
    }
  }, [open])

  if (!isDevStatesEnabled(channel)) {
    return null
  }

  const handleSaveCustom = (event: FormEvent) => {
    event.preventDefault()
    const saved = saveCustomDevState(customName, currentRoute)
    if (saved) setCustomName('')
  }

  const handleSelectPreset = (presetId: string) => {
    applyDevPreset(presetId, onNavigate)
    setOpen(false)
  }

  const handleLoadCustom = (id: string) => {
    loadCustomDevState(id, onNavigate)
    setOpen(false)
  }

  const handleReset = () => {
    resetEverythingDevState(onNavigate)
    setOpen(false)
  }

  return (
    <div
      ref={rootRef}
      className="sx-dev-states-root"
      data-testid="dev-states-root"
      data-fullscreen={fullscreen ? 'true' : undefined}
      data-active-state={snapshot.active?.id ?? ''}
    >
      <button
        type="button"
        className="sx-dev-states-trigger"
        aria-expanded={open}
        aria-controls={open ? 'sx-dev-states-panel' : undefined}
        data-testid="dev-states-trigger"
        onClick={() => setOpen(prev => !prev)}
      >
        <Layers size={15} strokeWidth={2.3} aria-hidden="true" />
        <span>States</span>
        {snapshot.active && (
          <>
            <span className="sx-dev-states-trigger-dot" aria-hidden="true" />
            <span className="sx-dev-states-trigger-active" data-testid="dev-states-active-label">
              {snapshot.active.label}
            </span>
          </>
        )}
      </button>

      {open && (
        <aside
          id="sx-dev-states-panel"
          className="sx-dev-states-panel"
          role="dialog"
          aria-label="Dev States"
          data-testid="dev-states-panel"
        >
          <header className="sx-dev-states-head">
            <div className="sx-dev-states-head-copy">
              <Layers size={15} strokeWidth={2.2} aria-hidden="true" />
              <h2 className="sx-dev-states-title">States</h2>
              {snapshot.active && (
                <span className="sx-dev-states-badge" data-testid="dev-states-panel-active">
                  {snapshot.active.label}
                </span>
              )}
            </div>
            <button
              type="button"
              className="sx-dev-states-close"
              aria-label="Close States Panel"
              data-testid="dev-states-close"
              onClick={() => setOpen(false)}
            >
              <X size={15} strokeWidth={2.2} aria-hidden="true" />
            </button>
          </header>

          <div className="sx-dev-states-body">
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
                          data-active={active ? 'true' : undefined}
                          aria-pressed={active}
                          data-testid={`dev-state-${preset.id}`}
                          onClick={() => handleSelectPreset(preset.id)}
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

            <section
              className="sx-dev-states-group"
              aria-label="Custom States"
              data-testid="dev-states-group-custom"
            >
              <h3 className="sx-dev-states-group-title">Custom States</h3>
              <form className="sx-dev-states-save-form" onSubmit={handleSaveCustom}>
                <input
                  type="text"
                  className="sx-dev-states-input"
                  placeholder="Name This State"
                  aria-label="Custom State Name"
                  data-testid="dev-states-custom-input"
                  value={customName}
                  onChange={e => setCustomName(e.target.value)}
                />
                <button
                  type="submit"
                  className="sx-dev-states-save-btn"
                  disabled={!customName.trim()}
                  data-testid="dev-states-save-current"
                >
                  <BookmarkPlus size={14} strokeWidth={2.2} aria-hidden="true" />
                  <span>Save Current State</span>
                </button>
              </form>

              {snapshot.customStates.length === 0 ? (
                <p className="sx-dev-states-empty" data-testid="dev-states-custom-empty">
                  Save any screen and state under a name to load it later.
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
                          data-active={active ? 'true' : undefined}
                          aria-pressed={active}
                          data-testid={`dev-custom-load-${item.id}`}
                          onClick={() => handleLoadCustom(item.id)}
                        >
                          <span className="sx-dev-states-btn-label">{item.name}</span>
                          {active && <Check size={14} strokeWidth={2.8} className="sx-dev-states-btn-check" aria-hidden="true" />}
                        </button>
                        <button
                          type="button"
                          className="sx-dev-states-del-btn"
                          aria-label={`Delete ${item.name}`}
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

          <footer className="sx-dev-states-foot">
            <button
              type="button"
              className="sx-dev-states-reset-btn"
              data-testid="dev-state-reset-everything"
              onClick={handleReset}
            >
              <RotateCcw size={14} strokeWidth={2.4} aria-hidden="true" />
              <span>Reset Everything</span>
            </button>
          </footer>
        </aside>
      )}
    </div>
  )
}
