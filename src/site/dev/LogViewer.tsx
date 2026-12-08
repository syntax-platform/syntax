import { useEffect, useMemo, useState, useSyncExternalStore } from 'react'
import { Check, Copy, Terminal, Trash2, X } from 'lucide-react'
import type { SyntaxChannel } from '../channel'
import {
  clearLogEntries,
  formatLogEntriesForReport,
  getLogEntries,
  getLogSessionId,
  subscribeLogEntries,
  type LogLevel,
} from '../log'
import './logViewer.css'

export function shouldShowLogViewer(channel: SyntaxChannel): boolean {
  return channel === 'dev' || channel === 'beta' || channel === 'local'
}

const LEVELS: readonly ('all' | LogLevel)[] = ['all', 'debug', 'info', 'warn', 'error']

function formatShortTime(iso: string): string {
  const tIdx = iso.indexOf('T')
  if (tIdx < 0) return iso
  return iso.slice(tIdx + 1, tIdx + 13)
}

export interface LogViewerProps {
  channel: SyntaxChannel
}

export function LogViewer({ channel }: LogViewerProps) {
  const [open, setOpen] = useState(false)
  const [levelFilter, setLevelFilter] = useState<'all' | LogLevel>('all')
  const [areaFilter, setAreaFilter] = useState<string>('all')
  const [copied, setCopied] = useState(false)

  const entries = useSyncExternalStore(subscribeLogEntries, getLogEntries, getLogEntries)

  useEffect(() => {
    if (!open) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [open])

  const areas = useMemo(() => {
    const set = new Set<string>()
    for (const entry of entries) {
      set.add(entry.area)
    }
    return ['all', ...Array.from(set).sort()]
  }, [entries])

  const filtered = useMemo(() => {
    return entries.filter(entry => {
      if (levelFilter !== 'all' && entry.level !== levelFilter) return false
      if (areaFilter !== 'all' && entry.area !== areaFilter) return false
      return true
    })
  }, [entries, levelFilter, areaFilter])

  const errorCount = useMemo(
    () => entries.filter(entry => entry.level === 'error').length,
    [entries],
  )

  if (!shouldShowLogViewer(channel)) {
    return null
  }

  async function handleCopy() {
    const text = [
      `Session: ${getLogSessionId()}`,
      `Channel: ${channel}`,
      `Entries: ${filtered.length} of ${entries.length}`,
      '',
      formatLogEntriesForReport(filtered),
    ].join('\n')
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        await navigator.clipboard.writeText(text)
      }
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1600)
    } catch {
      // Clipboard may be unavailable in restricted contexts.
    }
  }

  return (
    <div className="sx-log-viewer-root" data-testid="log-viewer-root" data-channel={channel}>
      {open && (
        <aside
          className="sx-log-panel"
          role="dialog"
          aria-label="Syntax Logs"
          data-testid="log-viewer-panel"
        >
          <header className="sx-log-panel-head">
            <div className="sx-log-panel-title">
              <Terminal size={15} strokeWidth={2} aria-hidden="true" />
              <strong>Logs</strong>
              <span className="sx-log-panel-meta">
                {filtered.length} / {entries.length} · {getLogSessionId()}
              </span>
            </div>

            <div className="sx-log-panel-actions">
              <button
                type="button"
                className="sx-log-tool-btn sx-pressable"
                data-testid="log-viewer-copy"
                onClick={() => void handleCopy()}
              >
                {copied ? <Check size={13} strokeWidth={2.2} aria-hidden="true" /> : <Copy size={13} strokeWidth={2} aria-hidden="true" />}
                <span>{copied ? 'Copied' : 'Copy'}</span>
              </button>
              <button
                type="button"
                className="sx-log-tool-btn sx-pressable"
                data-testid="log-viewer-clear"
                onClick={() => clearLogEntries()}
              >
                <Trash2 size={13} strokeWidth={2} aria-hidden="true" />
                <span>Clear</span>
              </button>
              <button
                type="button"
                className="sx-log-close-btn sx-pressable"
                aria-label="Close logs"
                data-testid="log-viewer-close"
                onClick={() => setOpen(false)}
              >
                <X size={15} strokeWidth={2} aria-hidden="true" />
              </button>
            </div>
          </header>

          <div className="sx-log-filters">
            <div className="sx-log-level-pills" role="group" aria-label="Filter by level">
              {LEVELS.map(level => (
                <button
                  key={level}
                  type="button"
                  className={`sx-log-filter-chip${levelFilter === level ? ' is-active' : ''}`}
                  data-level-filter={level}
                  aria-pressed={levelFilter === level}
                  onClick={() => setLevelFilter(level)}
                >
                  {level === 'all' ? 'All' : level}
                </button>
              ))}
            </div>

            <label className="sx-log-area-select-wrap">
              <span className="sx-sr-only">Filter by area</span>
              <select
                className="sx-log-area-select"
                aria-label="Filter by area"
                data-testid="log-viewer-area-select"
                value={areaFilter}
                onChange={event => setAreaFilter(event.target.value)}
              >
                {areas.map(area => (
                  <option key={area} value={area}>
                    {area === 'all' ? 'All areas' : area}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="sx-log-list" data-testid="log-viewer-list">
            {filtered.length === 0 ? (
              <p className="sx-log-empty">No log entries match this filter.</p>
            ) : (
              [...filtered].reverse().map((entry, idx) => (
                <div
                  key={`${entry.time}-${idx}`}
                  className={`sx-log-row is-${entry.level}`}
                  data-testid="log-viewer-row"
                  data-log-level={entry.level}
                  data-log-area={entry.area}
                >
                  <div className="sx-log-row-head">
                    <span className="sx-log-time">{formatShortTime(entry.time)}</span>
                    <span className={`sx-log-badge is-${entry.level}`}>{entry.level}</span>
                    <span className="sx-log-area">{entry.area}</span>
                    <span className="sx-log-event">{entry.event}</span>
                    <span className="sx-log-route">{entry.route}</span>
                  </div>
                  <div className="sx-log-message">{entry.message}</div>
                  {(entry.data || entry.extension) && (
                    <pre className="sx-log-data">
                      {JSON.stringify(
                        {
                          ...(entry.extension ? { extension: entry.extension } : {}),
                          ...(entry.data ?? {}),
                        },
                        null,
                        0,
                      )}
                    </pre>
                  )}
                </div>
              ))
            )}
          </div>
        </aside>
      )}

      <button
        type="button"
        className={`sx-log-toggle-btn sx-pressable${open ? ' is-open' : ''}`}
        aria-expanded={open}
        aria-label={open ? 'Close logs' : 'Open logs'}
        data-testid="log-viewer-toggle"
        onClick={() => setOpen(v => !v)}
      >
        <Terminal size={14} strokeWidth={2.1} aria-hidden="true" />
        <span>Logs</span>
        <span className={`sx-log-count-pill${errorCount > 0 ? ' has-error' : ''}`}>
          {entries.length}
        </span>
      </button>
    </div>
  )
}
