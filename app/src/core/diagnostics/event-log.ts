// The one event log (spec 08 sections 6.1 to 6.6, DECISIONS 46). Pure: the clock and the id
// source are injected, so tests are exact. Persistence (persist.ts) and the browser wiring
// (index.ts) are separate.
import type { EventData, EventLevel, EventPhase, HostEvent, MessageCode, SyntaxEvent } from '@syntax/api'

/** What a caller passes. The log fills id, time, syntaxVersion and session. */
export type EventInput = {
  level: EventLevel
  event: HostEvent | 'extension.log'
  source?: SyntaxEvent['source']
  extensionId?: string
  extensionVersion?: string
  phase?: EventPhase
  durationMs?: number
  code?: MessageCode
  message?: string
  cause?: SyntaxEvent['cause']
  hint?: string
  data?: EventData
}

export interface EventLogOptions {
  syntaxVersion: string
  session: string
  /** Keep debug events in memory (Developer mode, syntax dev). Never persisted either way. */
  keepDebug?: boolean
  now?: () => number
  ringSize?: number
}

export interface EventLog {
  emit(input: EventInput): SyntaxEvent | undefined
  /** Newest last. */
  events(): readonly SyntaxEvent[]
  subscribe(listener: (event: SyntaxEvent, kind: 'added' | 'folded') => void): () => void
  readonly session: string
  readonly syntaxVersion: string
}

const FOLD_WINDOW_MS = 60_000
const RATE_WINDOW_MS = 10_000
const RATE_LIMIT = 100
const MESSAGE_MAX = 200
const CAUSE_MESSAGE_MAX = 500
const STACK_FRAMES_MAX = 30
const DATA_STRING_MAX = 200

/** "s_" plus six base-36 characters, random per page load. */
export function newSessionId(random: () => number = Math.random): string {
  let id = 's_'
  for (let i = 0; i < 6; i++) id += Math.floor(random() * 36).toString(36)
  return id
}

function clip(text: string | undefined, max: number): string | undefined {
  if (text === undefined) return undefined
  return text.length > max ? `${text.slice(0, max - 1)}…` : text
}

/** Drops query strings and fragments from URLs, where tokens and learner input can hide. */
export function stripUrlDetails(text: string): string {
  return text.replace(/\b((?:https?|blob|file):\/\/[^\s?#'")]*)[?#][^\s'")]*/g, '$1')
}

function cleanData(data: EventData | undefined): EventData | undefined {
  if (!data) return undefined
  const out: EventData = {}
  for (const [key, value] of Object.entries(data)) {
    if (typeof value === 'string') out[key] = clip(stripUrlDetails(value), DATA_STRING_MAX) as string
    else if (Array.isArray(value)) {
      out[key] = value
        .slice(0, 20)
        .filter((item): item is string | number => typeof item === 'string' || (typeof item === 'number' && Number.isFinite(item)))
        .map(item => (typeof item === 'string' ? (clip(stripUrlDetails(item), DATA_STRING_MAX) as string) : item))
    } else if (value === null || typeof value === 'boolean' || (typeof value === 'number' && Number.isFinite(value))) out[key] = value
  }
  return out
}

function cleanCause(cause: SyntaxEvent['cause']): SyntaxEvent['cause'] {
  if (!cause) return undefined
  return {
    name: clip(String(cause.name), 80) as string,
    message: clip(stripUrlDetails(String(cause.message)), CAUSE_MESSAGE_MAX) as string,
    ...(cause.stack ? { stack: stripUrlDetails(String(cause.stack)).split('\n').slice(0, STACK_FRAMES_MAX + 1).map(line => clip(line, 300)).join('\n') } : {}),
    ...(cause.owner ? { owner: cause.owner } : {}),
  }
}

/**
 * Turns anything thrown into the event cause shape. An Error keeps its name, message and stack.
 * Anything else keeps only its type: thrown objects can hold answers, tokens or other content,
 * so they are never serialized. Never throws (circular objects, BigInt, hostile getters).
 */
export function causeOf(error: unknown): NonNullable<SyntaxEvent['cause']> {
  try {
    if (error instanceof Error) {
      return { name: String(error.name), message: String(error.message), ...(typeof error.stack === 'string' ? { stack: error.stack } : {}) }
    }
  } catch {
    // A hostile getter on an Error subclass falls through to the type-only description.
  }
  const type = error === null ? 'null' : Array.isArray(error) ? 'array' : typeof error
  return { name: 'NonError', message: `A ${type} value was thrown instead of an Error.` }
}

export function createEventLog(options: EventLogOptions): EventLog {
  const now = options.now ?? Date.now
  const ringSize = options.ringSize ?? 5000
  const ring: SyntaxEvent[] = []
  const listeners = new Set<(event: SyntaxEvent, kind: 'added' | 'folded') => void>()
  const lastByFoldKey = new Map<string, SyntaxEvent>()
  const rate = new Map<string, { windowStart: number; count: number; warned: boolean }>()
  const foldKeyOf = new WeakMap<SyntaxEvent, string>()
  let sequence = 0

  const notify = (event: SyntaxEvent, kind: 'added' | 'folded') => {
    for (const listener of listeners) {
      try {
        listener(event, kind)
      } catch {
        // A broken listener must never break logging.
      }
    }
  }

  const add = (input: EventInput): SyntaxEvent | undefined => {
    if (input.level === 'debug' && !options.keepDebug) return undefined
    const at = now()
    const time = new Date(at).toISOString()

    // Extension lines fold only with the same level and message, so a different line is never hidden.
    const extensionLine = input.event === 'extension.log' ? clip(input.message ?? '', MESSAGE_MAX) : ''
    const foldKey = [input.event, input.level, input.extensionId ?? '', input.code ?? '', clip(input.cause?.message ?? '', CAUSE_MESSAGE_MAX), extensionLine].join('\u0000')
    const previous = lastByFoldKey.get(foldKey)
    if (previous && at - Date.parse(previous.lastTime ?? previous.time) < FOLD_WINDOW_MS) {
      previous.count = (previous.count ?? 1) + 1
      previous.lastTime = time
      notify(previous, 'folded')
      return previous
    }

    const event: SyntaxEvent = {
      id: `${options.session}.${++sequence}`,
      time,
      level: input.level,
      event: input.event,
      source: input.source ?? (input.event === 'extension.log' ? 'extension' : 'syntax'),
      syntaxVersion: options.syntaxVersion,
      session: options.session,
      ...(input.extensionId ? { extensionId: input.extensionId } : {}),
      ...(input.extensionVersion ? { extensionVersion: input.extensionVersion } : {}),
      ...(input.phase ? { phase: input.phase } : {}),
      ...(input.durationMs !== undefined ? { durationMs: Math.round(input.durationMs) } : {}),
      ...(input.code ? { code: input.code } : {}),
      ...(input.message ? { message: clip(input.message, MESSAGE_MAX) } : {}),
      ...(input.cause ? { cause: cleanCause(input.cause) } : {}),
      ...(input.hint ? { hint: input.hint } : {}),
      ...(input.data ? { data: cleanData(input.data) } : {}),
    }
    ring.push(event)
    foldKeyOf.set(event, foldKey)
    while (ring.length > ringSize) {
      // An evicted event can no longer absorb repeats.
      const evicted = ring.shift() as SyntaxEvent
      const key = foldKeyOf.get(evicted)
      if (key !== undefined && lastByFoldKey.get(key) === evicted) lastByFoldKey.delete(key)
    }
    lastByFoldKey.set(foldKey, event)
    if (lastByFoldKey.size > 1000) lastByFoldKey.delete(lastByFoldKey.keys().next().value as string)
    notify(event, 'added')
    return event
  }

  return {
    session: options.session,
    syntaxVersion: options.syntaxVersion,
    events: () => ring,
    subscribe(listener) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    emit(input) {
      // Extension lines are rate limited per extension; host events are only folded.
      if (input.event === 'extension.log' && input.extensionId) {
        const at = now()
        const bucket = rate.get(input.extensionId) ?? { windowStart: at, count: 0, warned: false }
        if (at - bucket.windowStart >= RATE_WINDOW_MS) {
          bucket.windowStart = at
          bucket.count = 0
          bucket.warned = false
        }
        rate.set(input.extensionId, bucket)
        if (rate.size > 200) {
          for (const [id, b] of rate) if (at - b.windowStart >= RATE_WINDOW_MS) rate.delete(id)
        }
        if (++bucket.count > RATE_LIMIT) {
          // One warning at the first dropped line of each window, so it appears even if the
          // extension never logs again. Later windows fold into it with a count.
          if (!bucket.warned) {
            bucket.warned = true
            add({
              level: 'warn', event: 'log.rate-limited', extensionId: input.extensionId, code: 'EXT_LOG_RATE_LIMITED',
              message: `Over ${RATE_LIMIT} log lines in 10 seconds; the rest of this window is dropped.`,
              data: { limit: RATE_LIMIT, windowMs: RATE_WINDOW_MS },
            })
          }
          return undefined
        }
      }
      return add(input)
    },
  }
}
