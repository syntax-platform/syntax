import { useState } from 'react'
import { Check, Copy } from 'lucide-react'
import { getChannel, type SyntaxChannel } from '../channel'
import {
  formatLogEntriesForReport,
  getLogSessionId,
  getRecentLogEntries,
  type LogEntry,
} from '../log'
import './errorScreen.css'

export interface ErrorScreenProps {
  heading: string
  copy?: string
  error: Error | null
  componentStack?: string | null
  channel?: SyntaxChannel
  primaryLabel: string
  onPrimary: () => void
  secondaryLabel?: string
  onSecondary?: () => void
  testId?: string
  fullPage?: boolean
}

export function shouldShowErrorDiagnostics(channel: SyntaxChannel): boolean {
  return channel === 'dev' || channel === 'beta' || channel === 'local'
}

export function getBuildLabel(): string {
  const explicit = (import.meta.env?.VITE_SYNTAX_BUILD ?? '').trim()
  if (explicit) return explicit
  const commit = (import.meta.env?.VITE_SYNTAX_COMMIT ?? '').trim()
  if (commit && commit !== 'unknown') return commit
  const mode = (import.meta.env?.MODE ?? 'production').trim()
  return mode || 'production'
}

export function formatErrorReport(input: {
  error: Error | null
  componentStack?: string | null
  route: string
  channel: SyntaxChannel
  build: string
  recentLogs?: readonly LogEntry[]
}): string {
  const message = input.error?.message || 'Unknown error'
  const stack = input.error?.stack || ''
  const compStack = input.componentStack?.trim() || ''
  const recentLogs = input.recentLogs ?? getRecentLogEntries(30)

  const lines = [
    `Message: ${message}`,
    `Route: ${input.route}`,
    `Channel: ${input.channel}`,
    `Build: ${input.build}`,
    `Session: ${getLogSessionId()}`,
  ]
  if (stack) {
    lines.push('', 'Trace:', stack)
  }
  if (compStack) {
    lines.push('', 'Component stack:', compStack)
  }
  lines.push('', `Recent logs (${recentLogs.length}):`, formatLogEntriesForReport(recentLogs))
  return lines.join('\n')
}

export function ErrorScreen({
  heading,
  copy,
  error,
  componentStack,
  channel,
  primaryLabel,
  onPrimary,
  secondaryLabel,
  onSecondary,
  testId = 'page-error-state',
  fullPage = false,
}: ErrorScreenProps) {
  const [copied, setCopied] = useState(false)
  const resolvedChannel = channel ?? getChannel()
  const showTrace = shouldShowErrorDiagnostics(resolvedChannel)

  const route =
    typeof window !== 'undefined'
      ? window.location.hash || window.location.pathname || '/'
      : '/'
  const build = getBuildLabel()
  const traceText = [
    error?.stack || error?.message || 'No stack trace available.',
    componentStack?.trim() ? `\nComponent stack:\n${componentStack.trim()}` : '',
  ]
    .filter(Boolean)
    .join('\n')

  async function handleCopyError() {
    const report = formatErrorReport({
      error,
      componentStack,
      route,
      channel: resolvedChannel,
      build,
    })
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        await navigator.clipboard.writeText(report)
      }
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1800)
    } catch {
      // Clipboard may be unavailable in restricted contexts.
    }
  }

  return (
    <section
      className={fullPage ? 'sx-error-screen sx-error-screen-full' : 'sx-error-screen'}
      role="alert"
      data-testid={testId}
      data-channel={resolvedChannel}
    >
      <h1 className="sx-state-heading">{heading}</h1>
      {copy && <p className="sx-state-copy">{copy}</p>}

      <div className="sx-state-actions">
        <button
          type="button"
          className="sx-site-btn-primary sx-pressable"
          onClick={onPrimary}
        >
          {primaryLabel}
        </button>

        {secondaryLabel && onSecondary && (
          <button
            type="button"
            className="sx-btn-quiet sx-pressable"
            onClick={onSecondary}
          >
            {secondaryLabel}
          </button>
        )}

        {showTrace && (
          <button
            type="button"
            className="sx-btn-outline sx-pressable"
            data-testid="copy-error-button"
            onClick={() => void handleCopyError()}
          >
            {copied ? <Check size={15} strokeWidth={2.2} aria-hidden="true" /> : <Copy size={15} strokeWidth={2} aria-hidden="true" />}
            <span style={{ marginLeft: 6 }}>{copied ? 'Copied' : 'Copy Error'}</span>
          </button>
        )}
      </div>

      {showTrace && (
        <div className="sx-error-trace-wrap" data-testid="error-stack-trace">
          <div className="sx-error-trace-head">
            <span>Stack trace</span>
            <span>
              {resolvedChannel} · {route} · {build}
            </span>
          </div>
          <pre className="sx-error-trace-pre">{traceText}</pre>
        </div>
      )}
    </section>
  )
}
