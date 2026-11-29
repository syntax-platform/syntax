import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { Dialog } from '@base-ui/react/dialog'
import { Link2, Upload } from 'lucide-react'
import { toast } from 'sonner'
import { modScreenPath, type ActiveMod } from '../extensions/mods/activation'
import {
  connectModDev, disconnectModDev, installMod, setModEnabled, uninstallMod, useMods,
} from '../extensions/mods/host'
import { downloadModPackage, readModPackage, type ModPackage } from '../extensions/mods/package'
import './ModsPanel.css'

export function ModsPanel({ onNavigate }: { onNavigate: (path: string) => void }) {
  const installs = useMods(state => state.installs)
  const active = useMods(state => state.active)
  const phase = useMods(state => state.phase)
  const startupError = useMods(state => state.error)
  const connection = useMods(state => state.connection)
  const [url, setUrl] = useState('')
  const [devUrl, setDevUrl] = useState('http://127.0.0.1:5191')
  const [pending, setPending] = useState<ModPackage | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [inspected, setInspected] = useState('')
  const [confirmRemove, setConfirmRemove] = useState('')
  const [dragging, setDragging] = useState(false)
  const input = useRef<HTMLInputElement>(null)
  const disabled = phase !== 'ready' || busy

  async function run(action: () => Promise<unknown>) {
    setError('')
    setBusy(true)
    try {
      await action()
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : String(failure))
    } finally {
      setBusy(false)
    }
  }

  function reviewFile(file?: File) {
    if (!file || disabled) return
    void run(async () => {
      if (!file.name.toLowerCase().endsWith('.syntax')) throw new Error('Choose a .syntax archive.')
      setPending(await readModPackage(file, file.name))
    })
  }

  function reviewUrl(event: FormEvent) {
    event.preventDefault()
    if (disabled || !url.trim()) return
    void run(async () => { setPending(await downloadModPackage(url.trim())) })
  }

  return (
    <section className="sx-plugins-section sx-mod-panel" aria-label="Mods and courses">
      <div className="sx-plugins-section-title">
        <h2>Mods and courses</h2>
      </div>
      <div
        className="sx-mod-drop"
        data-dragging={dragging || undefined}
        onDragOver={event => {
          if (!event.dataTransfer.types.includes('Files') || disabled) return
          event.preventDefault()
          setDragging(true)
        }}
        onDragLeave={event => {
          if (!event.currentTarget.contains(event.relatedTarget instanceof Node ? event.relatedTarget : null)) setDragging(false)
        }}
        onDrop={event => {
          event.preventDefault()
          setDragging(false)
          reviewFile(event.dataTransfer.files[0])
        }}
      >
        <input
          ref={input}
          type="file"
          accept=".syntax"
          hidden
          aria-label="Mod archive"
          onChange={event => {
            reviewFile(event.currentTarget.files?.[0])
            event.currentTarget.value = ''
          }}
        />
        <button type="button" className="sx-btn-primary" disabled={disabled} onClick={() => input.current?.click()}>
          <Upload size={16} aria-hidden="true" /> Upload .syntax
        </button>
        <span>Drop a .syntax file here to review it before installing.</span>
      </div>
      <form className="sx-mod-form" onSubmit={reviewUrl}>
        <label htmlFor="sx-mod-url">Install from URL</label>
        <div>
          <input id="sx-mod-url" type="url" value={url} placeholder="https://example.org/course.syntax"
            onChange={event => setUrl(event.target.value)} disabled={disabled} />
          <button className="sx-btn-primary" type="submit" disabled={disabled || !url.trim()}>
            <Link2 size={16} aria-hidden="true" /> Review URL
          </button>
        </div>
      </form>
      <form className="sx-mod-form" onSubmit={event => {
        event.preventDefault()
        void run(async () => { connectModDev(devUrl.trim()) })
      }}>
        <label htmlFor="sx-mod-dev">Local development</label>
        <div>
          <input id="sx-mod-dev" type="url" value={devUrl} disabled={disabled || Boolean(connection)}
            onChange={event => setDevUrl(event.target.value)} />
          {connection ? (
            <button className="sx-btn-ghost" type="button" onClick={() => void run(disconnectModDev)}>Disconnect</button>
          ) : (
            <button className="sx-btn-ghost" type="submit" disabled={disabled || !devUrl.trim()}>Connect to syntax dev</button>
          )}
        </div>
        {connection && <p role="status">{connection.error ?? (connection.status === 'connected' ? 'Connected. Changes reload live.' : 'Connecting to local build…')}</p>}
      </form>

      {phase === 'loading' && <p role="status">Loading installed mods…</p>}
      {phase === 'safe-mode' && <p role="status">Mods are paused in Safe Mode.</p>}
      {(error || startupError) && <p className="sx-mod-error" role="alert">{error || startupError}</p>}
      {installs.map(record => {
        const { manifest, dev, enabled, failure, mode } = record
        const mod = active.get(manifest.id)
        return (
          <article className="sx-mod-card" key={manifest.id}>
            <div className="sx-mod-card-heading">
              <div>
                <h3>{manifest.name}</h3>
                <p>{manifest.description ?? manifest.id}</p>
                <small>{manifest.kind} · v{manifest.version} · {dev ? 'Live project' : enabled ? 'Enabled' : 'Disabled'}</small>
              </div>
              <div className="sx-mod-actions">
                {mod && [...mod.screens.values()].map(screen => (
                  <button className="sx-btn-primary" type="button" key={screen.id}
                    onClick={() => onNavigate(modScreenPath(manifest.id, screen.id))}>Open {screen.title}</button>
                ))}
                {!dev && (
                  <button className="sx-btn-ghost" type="button" disabled={busy}
                    onClick={() => void run(() => setModEnabled(manifest.id, !enabled))}>{enabled ? 'Disable' : 'Enable'}</button>
                )}
                <button className="sx-btn-ghost" type="button" aria-expanded={inspected === manifest.id}
                  onClick={() => setInspected(inspected === manifest.id ? '' : manifest.id)}>Inspect</button>
              </div>
            </div>
            {failure && <p className="sx-mod-error">{failure}</p>}
            {inspected === manifest.id && (
              <ModInspector record={record} mod={mod}>
                {!dev && (confirmRemove === manifest.id ? (
                  <button className="sx-btn-danger-ghost" type="button" disabled={busy}
                    onClick={() => void run(() => uninstallMod(manifest.id))}>Confirm removal</button>
                ) : (
                  <button className="sx-btn-danger-ghost" type="button" onClick={() => setConfirmRemove(manifest.id)}>Remove</button>
                ))}
                <small>{mode ? 'Loader: ' + mode : 'No active loader'}</small>
              </ModInspector>
            )}
          </article>
        )
      })}
      {pending && <Dialog.Root open onOpenChange={open => { if (!open && !busy) setPending(null) }}>
        <Dialog.Portal>
          <Dialog.Backdrop className="sx-ui-dialog-backdrop" />
          <Dialog.Popup className="sx-ui-dialog-popup sx-mod-install">
              <Dialog.Title>Install {pending.manifest.name}</Dialog.Title>
              <Dialog.Description>{pending.manifest.description ?? pending.manifest.id}</Dialog.Description>
              <p>{pending.manifest.kind} · v{pending.manifest.version} · {pending.files.size} files</p>
              <ModPreview pkg={pending} />
              <p>Install only from sources you trust. Mods run code in your Syntax workspace.</p>
              {error && <p className="sx-mod-error" role="alert">{error}</p>}
              <div className="sx-mod-actions">
                <Dialog.Close className="sx-btn-ghost" disabled={busy}>Cancel</Dialog.Close>
                <button type="button" className="sx-btn-primary" disabled={busy} onClick={() => {
                  void run(async () => {
                    await installMod(pending)
                    toast.success(`Installed ${pending.manifest.name}`)
                    setPending(null)
                  })
                }}>{busy ? 'Installing…' : 'Install mod'}</button>
              </div>
          </Dialog.Popup>
        </Dialog.Portal>
      </Dialog.Root>}
    </section>
  )
}

function ModPreview({ pkg }: { pkg: ModPackage }) {
  const [images, setImages] = useState<string[]>([])
  useEffect(() => {
    const local: string[] = []
    setImages((pkg.manifest.previewImages ?? []).flatMap(path => {
      if (/^https?:\/\//.test(path)) return [path]
      const blob = pkg.files.get(path)
      if (!blob) return []
      const url = URL.createObjectURL(blob)
      local.push(url)
      return [url]
    }))
    return () => local.forEach(url => URL.revokeObjectURL(url))
  }, [pkg])
  return images.length ? (
    <div className="sx-mod-previews">{images.map((url, index) => <img key={url} src={url} alt={`Preview ${index + 1}`} />)}</div>
  ) : null
}

function ModInspector({ record, mod, children }: {
  record: ReturnType<typeof useMods.getState>['installs'][number]
  mod: ActiveMod | undefined
  children: ReactNode
}) {
  const [tab, setTab] = useState<'Slots' | 'Dependencies' | 'Diagnostics'>('Slots')
  return (
    <div className="sx-mod-inspector">
      <div role="group" aria-label="Mod inspection">
        {(['Slots', 'Dependencies', 'Diagnostics'] as const).map(name => (
          <button key={name} type="button" className="sx-btn-ghost" aria-pressed={name === tab} onClick={() => setTab(name)}>{name}</button>
        ))}
      </div>
      {tab === 'Slots' && <p>{mod?.slots.size ? [...mod.slots.values()].map(entry => entry.contribution.slot).join(', ') : 'No active slot contributions.'}</p>}
      {tab === 'Dependencies' && <p>{record.manifest.requires?.join(', ') || 'No required mods.'}</p>}
      {tab === 'Diagnostics' && <p>{record.failure ?? record.source}</p>}
      <div className="sx-mod-actions">{children}</div>
    </div>
  )
}
