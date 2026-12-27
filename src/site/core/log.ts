import { channelOf } from './channelRule'

export type LogLevel = 'debug' | 'info' | 'warn' | 'error'

export interface LogExtensionContext {
  id: string
  version?: string
}

export interface LogEntry {
  /** Its own name, for the address of one entry. */
  id: string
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

export type LogListener = () => void

const MAX_BUFFER = 250
let buffer: LogEntry[] = []
let snapshot: readonly LogEntry[] = []
let activeChannelOverride: 'stable' | 'beta' | 'alpha' | 'dev' | 'local' | null = null
let activeRouteOverride: string | null = null
const listeners = new Set<LogListener>()

function createSessionId(): string {
  const timePart = Date.now().toString(36)
  const randPart = Math.random().toString(36).slice(2, 8)
  return `sx-${timePart}-${randPart}`
}

const SESSION_ID = createSessionId()
let noted = 0

export function getLogSessionId(): string {
  return SESSION_ID
}

export function setLogChannel(channel: 'stable' | 'beta' | 'alpha' | 'dev' | 'local' | null): void {
  activeChannelOverride = channel
}

export function setLogRoute(route: string | null): void {
  activeRouteOverride = route
}

function resolveCurrentRoute(): string {
  if (activeRouteOverride) return activeRouteOverride
  return typeof window === 'undefined' ? '/' : window.location.pathname || '/'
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
  const host = typeof window === 'undefined' ? '' : window.location.hostname
  return (activeChannelOverride ?? channelOf(import.meta.env?.VITE_SYNTAX_CHANNEL ?? '', host)) !== 'stable'
}

/** What is still to be printed. Four lines go to the console for each thing noted, and no press waits for that. */
const unprinted: LogEntry[] = []

function printAll(): void {
  for (const entry of unprinted.splice(0)) print(entry)
}

function dispatchLog(entry: LogEntry): void {
  buffer.push(entry)
  if (buffer.length > MAX_BUFFER) {
    buffer.splice(0, buffer.length - MAX_BUFFER)
  }
  notifyListeners()
  if (entry.level === 'debug') return
  unprinted.push(entry)
  if (entry.level !== 'info' || typeof requestIdleCallback !== 'function') printAll()
  else if (unprinted.length === 1) requestIdleCallback(printAll, { timeout: 2000 })
}

function print(entry: LogEntry): void {
  const verbose = isVerboseConsoleChannel()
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
    id: `${SESSION_ID.slice(3)}-${++noted}`,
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
