// Starts the diagnostics spine for this page load: the event log, its persistence, and the boot
// journal with its session lock. startDiagnostics() runs before the shell renders and resolves
// with the start decision the extension runtime obeys. window.__syntax.diagnostics() returns one
// copyable snapshot for people, support and agents.
import { diagnostic, type SyntaxEvent } from '@syntax/api'
import { channelStatePrefix } from '../channelState.ts'
import { causeOf, createEventLog, newSessionId, type EventLog } from './event-log.ts'
import { createJournal, decideStart, type Journal, type JournalStorage, type StartDecision } from './journal.ts'
import { persistEventLog, type Persistence } from './persist.ts'

export { causeOf } from './event-log.ts'
export type { EventInput, EventLog } from './event-log.ts'
export type { Journal, JournalStep, StartDecision } from './journal.ts'

const STABLE_AFTER_MS = 10_000
const LOCK_WAIT_MS = 1000

export interface DiagnosticsSnapshot {
  schema: 'syntax.diagnostics/1'
  syntaxVersion: string
  session: string
  channel: string
  startDecision: StartDecision | null
  journal: { durable: boolean; current: Journal['current']; previous: Journal['current'][] }
  locks: 'held' | 'unavailable' | 'timed-out'
  persistence: 'on' | 'off'
  events: SyntaxEvent[]
}

export interface Diagnostics {
  readonly log: EventLog
  readonly journal: Journal
  readonly decision: Promise<StartDecision>
  /** Keeps the start from counting as ready until this settles (activations settled or marked slow). */
  holdReady(work: Promise<unknown>): void
  /** Names the extension that owns a stack trace. Set by the extension runtime. */
  setAttribution(ownerOfStack: (stack: string | undefined) => string | undefined): void
  /** The shell has painted. The start is ready once held work has settled too. */
  markReady(): void
  markBootFailed(): void
  snapshot(): DiagnosticsSnapshot
}

declare global {
  interface Window {
    /** True when index.html is showing the static recovery page. */
    __syntaxRecovery?: boolean
    __syntaxShowRecovery?: () => void
    __syntax?: { diagnostics(): DiagnosticsSnapshot; extensions?: Record<string, (...args: never[]) => unknown> }
  }
}

function safeLocalStorage(): JournalStorage | null {
  try {
    const storage = window.localStorage
    const probe = `${channelStatePrefix}syntax.boot.v1.probe`
    storage.setItem(probe, '1')
    storage.removeItem(probe)
    return storage
  } catch {
    return null
  }
}

let started: Diagnostics | undefined

export function startDiagnostics(): Diagnostics {
  if (started) return started
  const startupUrl = new URL(window.location.href)
  const session = newSessionId()
  const syntaxVersion = import.meta.env.VITE_RELEASE_TAG || 'dev'
  const devMode = import.meta.env.DEV || import.meta.env.VITE_CHANNEL === 'dev'
  const log = createEventLog({ syntaxVersion, session, keepDebug: devMode })
  const journal = createJournal({ storage: safeLocalStorage(), prefix: channelStatePrefix, session, syntaxVersion })
  let locks = 'unavailable' as DiagnosticsSnapshot['locks']
  let persistence: Persistence | undefined
  let persistenceOn = true
  let decided: StartDecision | null = null

  try {
    persistence = persistEventLog(
      log,
      `${channelStatePrefix}syntax-diagnostics`,
      error => {
        persistenceOn = false
        log.emit({ level: 'warn', event: 'storage.open.failed', phase: 'storage', code: 'STORAGE_UNAVAILABLE', message: 'Diagnostics are kept in memory only for this session.', cause: causeOf(error), hint: diagnostic('STORAGE_UNAVAILABLE').hint })
      },
      error => {
        log.emit({ level: 'warn', event: 'storage.write.failed', phase: 'storage', code: 'STORAGE_UNAVAILABLE', message: 'Old diagnostics could not be pruned; new ones are still saved.', cause: causeOf(error), hint: diagnostic('STORAGE_UNAVAILABLE').hint })
      },
    )
  } catch (error) {
    persistenceOn = false
    log.emit({ level: 'warn', event: 'storage.open.failed', phase: 'storage', code: 'STORAGE_UNAVAILABLE', cause: causeOf(error), hint: diagnostic('STORAGE_UNAVAILABLE').hint })
  }

  // Hold this page's lock before writing its journal entry, so a tab starting at the same moment
  // never mistakes this live page for a dead one.
  const lockName = (id: string) => `${channelStatePrefix}syntax.session.${id}`
  const holdLock = (): Promise<void> => {
    const webLocks = typeof navigator !== 'undefined' ? navigator.locks : undefined
    if (!webLocks) return Promise.resolve()
    return new Promise(resolve => {
      const timeout = setTimeout(() => {
        locks = 'timed-out'
        resolve()
      }, LOCK_WAIT_MS)
      webLocks
        .request(lockName(session), () => {
          clearTimeout(timeout)
          locks = 'held'
          resolve()
          return new Promise<void>(() => {})
        })
        .catch(() => {
          clearTimeout(timeout)
          resolve()
        })
    })
  }

  const decision = (async (): Promise<StartDecision> => {
    await holdLock()
    journal.begin('normal', { guarded: locks === 'held', hidden: document.visibilityState === 'hidden' })
    // A new tab can publish after the lock query. Only re-read the sessions we saw before it.
    // Re-reading them also picks up any clean closes while the query was in flight.
    const candidates = journal.previous().map(entry => entry.id)
    let held = new Set<string>()
    let queryWorked = false
    if (locks === 'held') {
      try {
        const state = await navigator.locks.query()
        const prefix = lockName('')
        held = new Set((state.held ?? []).map(lock => lock.name ?? '').filter(name => name.startsWith(prefix)).map(name => name.slice(prefix.length)))
        queryWorked = true
      } catch {
        locks = 'unavailable'
      }
    }
    const previous = journal.previous(candidates)
    const lockState = locks === 'held' && queryWorked ? 'held' : typeof navigator !== 'undefined' && navigator.locks ? 'unknown' : 'missing'
    const result = decideStart({ url: startupUrl, previous, heldLocks: held, locks: lockState })
    if (result.mode !== 'normal') journal.setMode('safe')
    if (startupUrl.searchParams.get('recoveryExit') === '1') {
      journal.markExitSafeMode()
      const currentUrl = new URL(window.location.href)
      currentUrl.searchParams.delete('recoveryExit')
      history.replaceState(history.state, '', currentUrl)
    }
    if (result.turnOff.length || result.failedStarts || result.sessionCrashes.length) {
      log.emit({
        level: 'warn', event: 'boot.previous-start.found', phase: 'boot', code: 'BOOT_PREVIOUS_START_DIED',
        message: `Previous start ended early: ${result.reason}.`,
        data: { reason: result.reason, failedStarts: result.failedStarts, turnOff: result.turnOff.map(t => t.extensionId), crashes: result.sessionCrashes.length },
      })
    }
    if (result.mode === 'safe' && result.reason !== 'manual') {
      log.emit({ level: 'fatal', event: 'safe-mode.entered', phase: 'boot', code: 'SAFE_MODE_ENTERED', hint: diagnostic('SAFE_MODE_ENTERED').hint, data: { failedStarts: result.failedStarts } })
    }
    decided = result
    return result
  })()

  document.addEventListener('visibilitychange', () => journal.hidden(document.visibilityState === 'hidden'))
  // A page put in the back/forward cache is not running, so it is closed while it waits; if the
  // browser restores it, it carries on in the phase it had and takes its lock again.
  let phaseBeforeHide: Exclude<Journal['current']['phase'], 'booting' | 'closed'> | undefined
  window.addEventListener('pagehide', event => {
    const current = journal.current.phase
    phaseBeforeHide = event.persisted && current !== 'booting' && current !== 'closed' ? current : undefined
    journal.phase('closed')
    void persistence?.flush()
  })
  window.addEventListener('pageshow', event => {
    if (!event.persisted) return
    journal.hidden(document.visibilityState === 'hidden')
    if (phaseBeforeHide) journal.phase(phaseBeforeHide)
    navigator.locks?.request(lockName(session), { ifAvailable: true }, lock => (lock ? new Promise<void>(() => {}) : undefined)).catch(() => {})
  })
  let ownerOfStack: (stack: string | undefined) => string | undefined = () => undefined
  const ownedCause = (error: unknown) => {
    const cause = causeOf(error)
    const extensionId = ownerOfStack(cause.stack)
    return extensionId ? { ...cause, owner: { extensionId, confidence: 'certain' as const } } : cause
  }
  window.addEventListener('error', event => {
    log.emit({ level: 'error', event: 'app.error.found', code: 'APP_UNCAUGHT_ERROR', cause: ownedCause(event.error ?? event.message), hint: diagnostic('APP_UNCAUGHT_ERROR').hint })
  })
  window.addEventListener('unhandledrejection', event => {
    log.emit({ level: 'error', event: 'app.error.found', code: 'APP_UNCAUGHT_ERROR', cause: ownedCause(event.reason), hint: diagnostic('APP_UNCAUGHT_ERROR').hint, data: { kind: 'unhandled-rejection' } })
  })

  log.emit({ level: 'info', event: 'app.started', phase: 'boot', data: { channel: channelStatePrefix || 'stable' } })

  let ready = false
  let bootFailed = false
  const held: Promise<unknown>[] = []
  started = {
    log,
    journal,
    decision,
    holdReady(work) {
      held.push(work)
    },
    setAttribution(find) {
      ownerOfStack = find
    },
    markBootFailed() {
      bootFailed = true
    },
    markReady() {
      if (ready) return
      ready = true
      void decision.then(() => Promise.allSettled(held)).then(() => {
        if (bootFailed || decided?.mode === 'recovery' || journal.current.phase !== 'booting') return
        journal.phase('ready')
        log.emit({ level: 'info', event: 'boot.ready', phase: 'boot', durationMs: performance.now() })
        setTimeout(() => {
          if (!bootFailed && journal.current.phase === 'ready') journal.phase('stable')
        }, STABLE_AFTER_MS)
      })
    },
    snapshot: () => ({
      schema: 'syntax.diagnostics/1',
      syntaxVersion,
      session,
      channel: channelStatePrefix ? channelStatePrefix.slice(7, -1) : 'stable',
      startDecision: decided,
      journal: { durable: journal.durable, current: journal.current, previous: journal.previous() },
      locks,
      persistence: persistenceOn ? 'on' : 'off',
      events: [...log.events()].slice(-200),
    }),
  }
  window.__syntax = { ...window.__syntax, diagnostics: () => started!.snapshot() }
  return started
}
