export type LogLevel = 'info' | 'warn' | 'error'

export interface LogEntry {
  ts: string
  level: LogLevel
  scope: string
  event: string
  message: string
  details?: Record<string, unknown>
  data?: Record<string, unknown>
}

export type LogSender = (entry: LogEntry) => void

const MAX_BUFFER = 200
const buffer: LogEntry[] = []
let customSender: LogSender | null = null
let activeChannelOverride: 'stable' | 'beta' | 'dev' | 'local' | null = null

export function setLogSender(sender: LogSender | null): void {
  customSender = sender
}

export function setLogChannel(channel: 'stable' | 'beta' | 'dev' | 'local' | null): void {
  activeChannelOverride = channel
}

export function getLogEntries(): readonly LogEntry[] {
  return buffer.slice()
}

export function clearLogEntries(): void {
  buffer.length = 0
}

function isGroupedConsoleChannel(): boolean {
  if (activeChannelOverride) {
    return activeChannelOverride !== 'stable'
  }
  const env = (import.meta.env?.VITE_SYNTAX_CHANNEL ?? '').trim().toLowerCase()
  if (env === 'stable') return false
  if (env === 'dev' || env === 'beta' || env === 'local') return true
  if (typeof window !== 'undefined') {
    const host = window.location.hostname.toLowerCase()
    const path = window.location.pathname.toLowerCase()
    if (
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === '::1' ||
      host.startsWith('dev.') ||
      host.includes('-dev.') ||
      host.startsWith('beta.') ||
      host.includes('-beta.') ||
      path === '/dev' ||
      path.startsWith('/dev/') ||
      path === '/syntax-dev' ||
      path.startsWith('/syntax-dev/') ||
      path === '/beta' ||
      path.startsWith('/beta/') ||
      path === '/syntax-beta' ||
      path.startsWith('/syntax-beta/')
    ) {
      return true
    }
  }
  return Boolean(import.meta.env?.DEV)
}

function dispatchLog(entry: LogEntry): void {
  buffer.push(entry)
  if (buffer.length > MAX_BUFFER) {
    buffer.splice(0, buffer.length - MAX_BUFFER)
  }

  if (customSender) {
    try {
      customSender(entry)
    } catch {
      // Never let a downstream log sender break the UI.
    }
  }

  const grouped = isGroupedConsoleChannel()
  const line = JSON.stringify(entry)

  if (grouped && typeof console.groupCollapsed === 'function') {
    console.groupCollapsed(`[Syntax:${entry.scope}] ${entry.event}: ${entry.message}`)
    if (entry.level === 'error') {
      console.error(line)
    } else if (entry.level === 'warn') {
      console.warn(line)
    } else {
      console.info(line)
    }
    if (entry.details) {
      console.log('details', entry.details)
    }
    if (typeof console.groupEnd === 'function') {
      console.groupEnd()
    }
    return
  }

  if (entry.level === 'error') {
    console.error(line)
  } else if (entry.level === 'warn') {
    console.warn(line)
  } else if (grouped) {
    console.info(line)
  }
}

export function log(
  level: LogLevel,
  scope: string,
  event: string,
  message: string,
  details?: Record<string, unknown>,
): LogEntry {
  const cleanDetails = details && Object.keys(details).length > 0 ? details : undefined
  const entry: LogEntry = {
    ts: new Date().toISOString(),
    level,
    scope,
    event,
    message,
    ...(cleanDetails ? { details: cleanDetails, data: cleanDetails } : {}),
  }

  dispatchLog(entry)
  return entry
}

export function logInfo(
  scope: string,
  event: string,
  message: string,
  details?: Record<string, unknown>,
): LogEntry {
  return log('info', scope, event, message, details)
}

export function logWarn(
  scope: string,
  event: string,
  message: string,
  details?: Record<string, unknown>,
): LogEntry {
  return log('warn', scope, event, message, details)
}

export function logError(
  scope: string,
  event: string,
  message: string,
  details?: Record<string, unknown>,
): LogEntry {
  return log('error', scope, event, message, details)
}
