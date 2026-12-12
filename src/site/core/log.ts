export type LogLevel = 'debug' | 'info' | 'warn' | 'error'

export interface LogExtensionContext {
  id: string
  version?: string
}

export interface LogEntry {
  time: string
  level: LogLevel
  area: string
  event: string
  message: string
  data?: Record<string, unknown>
  route: string
  sessionId: string
  extension?: LogExtensionContext
}

export type LogSender = (entry: LogEntry) => void
export type LogListener = () => void

const MAX_BUFFER = 250
let buffer: LogEntry[] = []
let snapshot: readonly LogEntry[] = []
let customSender: LogSender | null = null
let activeChannelOverride: 'stable' | 'beta' | 'dev' | 'local' | null = null
let activeRouteOverride: string | null = null
const listeners = new Set<LogListener>()

function createSessionId(): string {
  const timePart = Date.now().toString(36)
  const randPart = Math.random().toString(36).slice(2, 8)
  return `sx-${timePart}-${randPart}`
}

const SESSION_ID = createSessionId()

export function getLogSessionId(): string {
  return SESSION_ID
}

export function setLogSender(sender: LogSender | null): void {
  customSender = sender
}

export function setLogChannel(channel: 'stable' | 'beta' | 'dev' | 'local' | null): void {
  activeChannelOverride = channel
}

export function setLogRoute(route: string | null): void {
  activeRouteOverride = route
}

function resolveCurrentRoute(): string {
  if (activeRouteOverride) return activeRouteOverride
  if (typeof window !== 'undefined') {
    const hash = window.location.hash.replace(/^#/, '')
    if (hash) {
      const clean = hash.split('?')[0] || '/'
      return clean.startsWith('/') ? clean : `/${clean}`
    }
    return window.location.pathname || '/'
  }
  return '/'
}

function notifyListeners(): void {
  snapshot = buffer.slice()
  for (const listener of listeners) {
    try {
      listener()
    } catch {
      // Never let a log subscriber break logging.
    }
  }
}

export function subscribeLogEntries(listener: LogListener): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export function getLogEntries(): readonly LogEntry[] {
  return snapshot
}

export function getRecentLogEntries(limit = 30): readonly LogEntry[] {
  if (limit <= 0) return []
  return snapshot.slice(-limit)
}

export function clearLogEntries(): void {
  buffer = []
  notifyListeners()
}

export function formatLogEntriesForReport(entries: readonly LogEntry[] = getRecentLogEntries(30)): string {
  if (entries.length === 0) return '(no recent log entries)'
  return entries
    .map(entry => {
      const extPart = entry.extension
        ? ` ext=${entry.extension.id}${entry.extension.version ? `@${entry.extension.version}` : ''}`
        : ''
      const dataPart = entry.data ? ` ${JSON.stringify(entry.data)}` : ''
      return `${entry.time} [${entry.level.toUpperCase()}] ${entry.area} ${entry.event} (${entry.route})${extPart}: ${entry.message}${dataPart}`
    })
    .join('\n')
}

function isVerboseConsoleChannel(): boolean {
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
  notifyListeners()

  if (customSender) {
    try {
      customSender(entry)
    } catch {
      // Never let a downstream log sender break the UI.
    }
  }

  const verbose = isVerboseConsoleChannel()
  if (entry.level === 'debug') {
    return
  }

  const line = JSON.stringify(entry)

  if (verbose && typeof console.groupCollapsed === 'function') {
    console.groupCollapsed(`[Syntax:${entry.area}] ${entry.event} (${entry.route}): ${entry.message}`)
    if (entry.level === 'error') {
      console.error(line)
    } else if (entry.level === 'warn') {
      console.warn(line)
    } else {
      console.info(line)
    }
    if (entry.data) {
      console.log('data', entry.data)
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
  } else if (verbose) {
    console.info(line)
  }
}

export function log(
  level: LogLevel,
  area: string,
  event: string,
  message: string,
  data?: Record<string, unknown>,
  extension?: LogExtensionContext,
): LogEntry {
  const cleanData = data && Object.keys(data).length > 0 ? data : undefined
  const cleanExtension =
    extension && extension.id
      ? {
          id: extension.id,
          ...(extension.version ? { version: extension.version } : {}),
        }
      : undefined

  const entry: LogEntry = {
    time: new Date().toISOString(),
    level,
    area,
    event,
    message,
    route: resolveCurrentRoute(),
    sessionId: SESSION_ID,
    ...(cleanData ? { data: cleanData } : {}),
    ...(cleanExtension ? { extension: cleanExtension } : {}),
  }

  dispatchLog(entry)
  return entry
}

export function logDebug(
  area: string,
  event: string,
  message: string,
  data?: Record<string, unknown>,
  extension?: LogExtensionContext,
): LogEntry {
  return log('debug', area, event, message, data, extension)
}

export function logInfo(
  area: string,
  event: string,
  message: string,
  data?: Record<string, unknown>,
  extension?: LogExtensionContext,
): LogEntry {
  return log('info', area, event, message, data, extension)
}

export function logWarn(
  area: string,
  event: string,
  message: string,
  data?: Record<string, unknown>,
  extension?: LogExtensionContext,
): LogEntry {
  return log('warn', area, event, message, data, extension)
}

export function logError(
  area: string,
  event: string,
  message: string,
  data?: Record<string, unknown>,
  extension?: LogExtensionContext,
): LogEntry {
  return log('error', area, event, message, data, extension)
}
