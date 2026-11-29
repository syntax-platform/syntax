// The boot journal (spec 03 section 5, DECISIONS 12). Each page load writes only its own key,
// so tabs never race, and holds a Web Lock for its lifetime, so the next start can tell a dead
// page (lock free) from another open tab (lock held). Writes are synchronous and tiny because
// they must survive a tab that freezes or is killed a moment later.

export type JournalStepKind = 'activate' | 'deactivate' | 'migrate' | 'command' | 'render' | 'grade'

export interface JournalStep {
  kind: JournalStepKind
  extensionId: string
  version: string
  /** Host-computed content hash of the installed build. */
  buildHash: string
  /** Command id, route pattern or block id. Never content. */
  detail?: string
  at: number
}

export type SessionPhase = 'booting' | 'ready' | 'stable' | 'closed'

export interface SessionEntry {
  v: 1
  id: string
  startedAt: number
  syntaxVersion: string
  mode: 'normal' | 'safe'
  phase: SessionPhase
  hidden: boolean
  step?: JournalStep
  screen?: { extensionId: string; route: string }
  exitSafeMode?: true
  turnedOff?: string[]
}

/** The subset of Storage the journal uses, so tests can pass a Map-backed fake. */
export interface JournalStorage {
  readonly length: number
  key(index: number): string | null
  getItem(key: string): string | null
  setItem(key: string, value: string): void
  removeItem(key: string): void
}

export interface StartDecision {
  mode: 'normal' | 'safe' | 'recovery'
  reason: 'manual' | 'healthy' | 'attributed' | 'unattributed' | 'safe-mode-failed'
  turnOff: { extensionId: string; buildHash: string; step: JournalStep; sessionId: string }[]
  sessionCrashes: { sessionId: string; extensionId?: string; route?: string }[]
  failedStarts: number
  /** Dead sessions ignored because the page was hidden (mobile discard, background kill). */
  ignoredHidden: string[]
}

const KEEP_SESSIONS = 10

/**
 * Decides how this start runs, from the previous sessions (newest first) and which of them are
 * still open in another tab. Pure, so every rule is tested on fixture journals.
 */
export function decideStart(input: {
  url: URL
  previous: readonly SessionEntry[]
  heldLocks: ReadonlySet<string>
  /** False when the browser has no Web Locks: every unfinished session then counts as dead. */
  locksAvailable?: boolean
}): StartDecision {
  const decision: StartDecision = { mode: 'normal', reason: 'healthy', turnOff: [], sessionCrashes: [], failedStarts: 0, ignoredHidden: [] }
  const manual = input.url.searchParams.has('safeMode') || input.url.searchParams.has('safe') || input.url.hash.startsWith('#/recovery')

  const locksAvailable = input.locksAvailable ?? true
  const unfinished = input.previous.filter(s => s.phase !== 'closed' && !(locksAvailable && input.heldLocks.has(s.id)))
  const dead = unfinished.filter(s => {
    if (s.hidden) decision.ignoredHidden.push(s.id)
    return !s.hidden
  })
  const deadIds = new Set(dead.map(s => s.id))

  for (const session of dead) {
    if (session.step) {
      decision.turnOff.push({ extensionId: session.step.extensionId, buildHash: session.step.buildHash, step: session.step, sessionId: session.id })
    } else if (session.phase === 'stable') {
      decision.sessionCrashes.push({
        sessionId: session.id,
        ...(session.screen ? { extensionId: session.screen.extensionId, route: session.screen.route } : {}),
      })
    }
  }

  // Consecutive failed starts, newest first: a dead start that never became stable, whether or not
  // a step was blamed. Safe sessions are skipped; a session that left Safe Mode resets the count.
  for (const session of input.previous) {
    if (session.exitSafeMode) break
    if (session.mode === 'safe') continue
    if (!deadIds.has(session.id) || session.phase === 'stable') break
    if (session.step) {
      // An attributed death counts only if the session before it had already turned something off
      // and the start still died (spec 08 row 35); otherwise the turn-off is the fix.
      if (!session.turnedOff?.length) break
    }
    decision.failedStarts++
  }

  if (manual) return { ...decision, mode: 'safe', reason: 'manual' }
  const newestDead = input.previous.find(s => deadIds.has(s.id))
  if (newestDead && newestDead.mode === 'safe' && newestDead.phase !== 'stable') return { ...decision, mode: 'recovery', reason: 'safe-mode-failed' }
  if (decision.failedStarts >= 2) return { ...decision, mode: 'safe', reason: 'unattributed' }
  if (decision.turnOff.length) return { ...decision, reason: 'attributed' }
  return decision
}

export interface JournalOptions {
  storage: JournalStorage | null
  /** Key prefix, already scoped to the channel (Stable and Dev share an origin). */
  prefix: string
  session: string
  syntaxVersion: string
  now?: () => number
}

export interface Journal {
  readonly current: SessionEntry
  /** False when storage threw and the journal only lives in memory for this session. */
  readonly durable: boolean
  begin(mode: 'normal' | 'safe'): SessionEntry
  setMode(mode: 'normal' | 'safe'): void
  phase(next: Exclude<SessionPhase, 'booting'>): void
  hidden(value: boolean): void
  step<T>(step: Omit<JournalStep, 'at'>, run: () => T): T
  stepAsync<T>(step: Omit<JournalStep, 'at'>, run: () => Promise<T>): Promise<T>
  screen(value: SessionEntry['screen'] | undefined): void
  markTurnedOff(extensionId: string): void
  markExitSafeMode(): void
  /** Other sessions, newest first. */
  previous(): SessionEntry[]
}

function isEntry(value: unknown): value is SessionEntry {
  if (!value || typeof value !== 'object') return false
  const s = value as Partial<SessionEntry>
  return s.v === 1 && typeof s.id === 'string' && typeof s.startedAt === 'number' && typeof s.phase === 'string'
}

export function createJournal(options: JournalOptions): Journal {
  const now = options.now ?? Date.now
  const keyPrefix = `${options.prefix}syntax.boot.v1:`
  let durable = options.storage !== null
  let entry: SessionEntry = {
    v: 1, id: options.session, startedAt: now(), syntaxVersion: options.syntaxVersion, mode: 'normal', phase: 'booting', hidden: false,
  }

  const write = () => {
    if (!durable || !options.storage) return
    try {
      options.storage.setItem(keyPrefix + entry.id, JSON.stringify(entry))
    } catch {
      durable = false
    }
  }

  const readAll = (): SessionEntry[] => {
    const storage = options.storage
    if (!storage) return []
    const found: SessionEntry[] = []
    try {
      for (let i = 0; i < storage.length; i++) {
        const key = storage.key(i)
        if (!key?.startsWith(keyPrefix) || key === keyPrefix + entry.id) continue
        try {
          const parsed = JSON.parse(storage.getItem(key) ?? 'null')
          if (isEntry(parsed)) found.push(parsed)
          else storage.removeItem(key)
        } catch {
          storage.removeItem(key)
        }
      }
    } catch {
      return []
    }
    return found.sort((a, b) => b.startedAt - a.startedAt)
  }

  const prune = () => {
    const storage = options.storage
    if (!storage) return
    for (const old of readAll().slice(KEEP_SESSIONS)) {
      try {
        storage.removeItem(keyPrefix + old.id)
      } catch {
        return
      }
    }
  }

  const clearStepSoon = (step: JournalStep) => {
    // Only the synchronous part of an async step can freeze the page, so clear after the first
    // macrotask at the latest (spec 03 section 5.2).
    setTimeout(() => {
      if (entry.step === step) {
        const { step: _cleared, ...rest } = entry
        entry = rest
        write()
      }
    }, 0)
  }

  return {
    get current() {
      return entry
    },
    get durable() {
      return durable
    },
    begin(mode) {
      entry = { ...entry, mode, phase: 'booting', startedAt: now() }
      write()
      prune()
      return entry
    },
    setMode(mode) {
      entry = { ...entry, mode }
      write()
    },
    phase(next) {
      entry = { ...entry, phase: next }
      write()
    },
    hidden(value) {
      if (entry.hidden === value) return
      entry = { ...entry, hidden: value }
      write()
    },
    step(step, run) {
      const full: JournalStep = { ...step, at: now() }
      entry = { ...entry, step: full }
      write()
      try {
        return run()
      } finally {
        if (entry.step === full) {
          const { step: _cleared, ...rest } = entry
          entry = rest
          write()
        }
      }
    },
    async stepAsync(step, run) {
      const full: JournalStep = { ...step, at: now() }
      entry = { ...entry, step: full }
      write()
      clearStepSoon(full)
      try {
        return await run()
      } finally {
        if (entry.step === full) {
          const { step: _cleared, ...rest } = entry
          entry = rest
          write()
        }
      }
    },
    screen(value) {
      const { screen: _old, ...rest } = entry
      entry = value ? { ...rest, screen: value } : rest
      write()
    },
    markTurnedOff(extensionId) {
      entry = { ...entry, turnedOff: [...new Set([...(entry.turnedOff ?? []), extensionId])] }
      write()
    },
    markExitSafeMode() {
      entry = { ...entry, exitSafeMode: true }
      write()
    },
    previous: readAll,
  }
}
