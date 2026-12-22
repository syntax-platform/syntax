import { useEffect, useRef, useState } from 'react'
import { AlertCircle, Check, Copy } from 'lucide-react'
import { getChannel, type SyntaxChannel } from '../core/channel'
import { readChannelPreference, switchChannel } from '../core/channelPreference'
import { copyText } from '../core/copyText'
import { openReport } from '../core/logReport'
import { Button } from '../ui/action'
import {
  formatLogEntriesForReport,
  getLogSessionId,
  getRecentLogEntries,
  type LogEntry,
} from '../core/log'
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
  /** Where Switch to Stable goes instead of leaving the page; tests use it. */
  onSwitchToStable?: (url: string) => void
  testId?: string
  fullPage?: boolean
}

function shouldShowErrorDiagnostics(channel: SyntaxChannel): boolean {
  return channel === 'dev' || channel === 'beta' || channel === 'local'
}

function getBuildLabel(): string {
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
  onSwitchToStable,
  testId = 'page-error-state',
  fullPage = false,
}: ErrorScreenProps) {
  const [copyState, setCopyState] = useState<CopyState>('idle')
  const resetTimer = useRef<number | null>(null)
  const traceRef = useRef<HTMLPreElement | null>(null)
  const resolvedChannel = channel ?? getChannel()
  const showTrace = shouldShowErrorDiagnostics(resolvedChannel)
  const showSwitchToStable = resolvedChannel === 'beta' || readChannelPreference() === 'beta'

  useEffect(
    () => () => {
      if (resetTimer.current !== null) window.clearTimeout(resetTimer.current)
    },
    [],
  )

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
    const result = await copyText(report, 'error-screen')
    if (result === 'failed') selectTrace(traceRef.current)
    setCopyState(result)
    if (resetTimer.current !== null) window.clearTimeout(resetTimer.current)
    resetTimer.current = window.setTimeout(
      () => setCopyState('idle'),
      result === 'copied' ? 1800 : 6000,
    )
  }

  const copyLabel =
    copyState === 'copied' ? 'Copied' : copyState === 'failed' ? `Press ${copyShortcut()}` : 'Copy Error'
  const copyAnnouncement =
    copyState === 'copied'
      ? 'The error details are on your clipboard.'
      : copyState === 'failed'
        ? `Copying was blocked, so the details are selected. Press ${copyShortcut()} to copy them.`
        : ''

  return (
    <section
      className={fullPage ? 'sx-error-screen sx-error-screen-full' : 'sx-error-screen'}
      role="alert"
      data-testid={testId}
      data-channel={resolvedChannel}
    >
      <div className="sx-error-card">
        <div className="sx-error-badge" aria-hidden="true">
          <AlertCircle size={24} strokeWidth={1.9} />
        </div>
        <h1 className="sx-state-heading sx-error-heading">{heading}</h1>
        {copy && <p className="sx-state-copy sx-error-copy-text">{copy}</p>}

        <div className="sx-state-actions sx-error-actions">
          <Button variant="primary" onClick={onPrimary}>
            {primaryLabel}
          </Button>
          {secondaryLabel && onSecondary && (
            <Button variant="outline" onClick={onSecondary}>
              {secondaryLabel}
            </Button>
          )}
          <Button variant="outline" onClick={openReport}>Report a Problem</Button>
          {showSwitchToStable && (
            <Button
              variant="outline"
              className="sx-error-stable-btn"
              data-testid="switch-to-stable-button"
              onClick={() => switchChannel('stable', { source: 'error', keepPage: false, navigate: onSwitchToStable })}
            >
              Switch to Stable
            </Button>
          )}
        </div>
      </div>

      {showTrace && (
        <div className="sx-error-trace-wrap" data-testid="error-stack-trace">
          <div className="sx-error-trace-head">
            <div className="sx-error-trace-title">
              <span className="sx-error-trace-name">Error Details</span>
              <span className="sx-error-trace-meta">
                {resolvedChannel} · {route} · {build}
              </span>
            </div>
            <Button
              variant="outline"
              size="compact"
              className="sx-error-copy"
              data-testid="copy-error-button"
              data-state={copyState}
              onClick={() => void handleCopyError()}
            >
              {copyState === 'copied' ? (
                <Check size={16} strokeWidth={2.4} aria-hidden="true" />
              ) : (
                <Copy size={16} strokeWidth={2} aria-hidden="true" />
              )}
              <span>{copyLabel}</span>
            </Button>
          </div>
          <pre className="sx-error-trace-pre" ref={traceRef} tabIndex={0} aria-label="Error details">
            {traceText}
          </pre>
          <span className="sx-error-live" aria-live="polite">
            {copyAnnouncement}
          </span>
        </div>
      )}
    </section>
  )
}

type CopyState = 'idle' | 'copied' | 'failed'

function copyShortcut(): string {
  return typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.userAgent) ? '⌘C' : 'Ctrl+C'
}

/** When copying is blocked, select the details so the person can copy them by hand. */
function selectTrace(node: HTMLPreElement | null): void {
  if (!node) return
  const selection = window.getSelection()
  if (!selection) return
  const range = document.createRange()
  range.selectNodeContents(node)
  selection.removeAllRanges()
  selection.addRange(range)
  node.focus({ preventScroll: false })
}
