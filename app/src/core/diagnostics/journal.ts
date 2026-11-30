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
  /** False when the page could not hold its Web Lock; such a record never drives a decision. */
  guarded?: boolean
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
/**
 * True when the URL asks for Safe Mode: safeMode=1 or safeMode=true in the query or the hash query
 * (the same rule as the current runtime's isSafeMode), a bare or truthy "safe" flag, or #/recovery.
 */
export function wantsSafeMode(url: URL): boolean {
  const hashQuery = url.hash.includes('?') ? new URLSearchParams(url.hash.slice(url.hash.indexOf('?') + 1)) : new URLSearchParams()
  const truthy = (value: string | null, allowBare: boolean) => value === '1' || value === 'true' || (allowBare && value === '')
  return [url.searchParams, hashQuery].some(params => truthy(params.get('safeMode'), false) || truthy(params.get('safe'), true))
    || url.hash.startsWith('#/recovery')
}

export function decideStart(input: {
  url: URL
  previous: readonly SessionEntry[]
  heldLocks: ReadonlySet<string>
  /**
   * 'held': this page holds its lock and the lock query worked.
   * 'missing': the browser has no Web Locks; every unfinished session counts as dead (spec 03 5.1).
   * 'unknown': locks exist but timed out or failed; liveness cannot be known, so no automatic recovery.
   */
  locks?: 'held' | 'missing' | 'unknown'
}): StartDecision {
  const decision: StartDecision = { mode: 'normal', reason: 'healthy', turnOff: [], sessionCrashes: [], failedStarts: 0, ignoredHidden: [] }
  const manual = wantsSafeMode(input.url)
  const locks = input.locks ?? 'held'
  if (locks === 'unknown') return manual ? { ...decision, mode: 'safe', reason: 'manual' } : decision

  // A session is alive when its lock is held. With locks, a record written without its lock
  // cannot be judged and never drives a decision.
  const alive = (s: SessionEntry) => locks === 'held' && (input.heldLocks.has(s.id) || s.guarded === false)
  const deadIds = new Set<string>()
  const hiddenIds = new Set<string>()
  for (const s of input.previous) {
    if (s.phase === 'closed' || alive(s)) continue
    if (s.hidden) {
      hiddenIds.add(s.id)
      decision.ignoredHidden.push(s.id)
    } else deadIds.add(s.id)
  }

  for (const session of input.previous) {
    if (!deadIds.has(session.id)) continue
    if (session.step) {
      decision.turnOff.push({ extensionId: session.step.extensionId, buildHash: session.step.buildHash, step: session.step, sessionId: session.id })
    } else if (session.phase === 'stable') {
      decision.sessionCrashes.push({
        sessionId: session.id,
        ...(session.screen ? { extensionId: session.screen.extensionId, route: session.screen.route } : {}),
      })
    }
  }

  // Consecutive failed starts, newest first. A failed start is a dead start that never became
  // stable. Live tabs, hidden discards and Safe Mode sessions are skipped; a clean close, a
  // stable session or leaving Safe Mode ends the streak. An attributed death normally ends it
  // too, because turning the extension off is the fix; but if the next start turned that
  // extension off and still died, both deaths count (spec 08 row 35).
  let newerTurnedOff = new Set<string>()
  for (const session of input.previous) {
    if (session.exitSafeMode) break
    if (session.mode === 'safe' || alive(session) || hiddenIds.has(session.id)) continue
    if (!deadIds.has(session.id) || session.phase === 'stable') break
    if (session.step && !newerTurnedOff.has(session.step.extensionId)) break
    decision.failedStarts++
    newerTurnedOff = new Set(session.turnedOff ?? [])
  }

  if (manual) return { ...decision, mode: 'safe', reason: 'manual' }
  // Recovery only when the latest start was a Safe Mode start that died before settling.
  const latest = input.previous.find(s => !alive(s))
  if (latest && deadIds.has(latest.id) && latest.mode === 'safe' && latest.phase !== 'stable') return { ...decision, mode: 'recovery', reason: 'safe-mode-failed' }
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
  /** Starts writing. Nothing reaches storage before this, so no record is published unguarded by accident. */
  begin(mode: 'normal' | 'safe', state: { guarded: boolean; hidden: boolean }): SessionEntry
  setMode(mode: 'normal' | 'safe'): void
  phase(next: Exclude<SessionPhase, 'booting'>): void
  hidden(value: boolean): void
  step<T>(step: Omit<JournalStep, 'at'>, run: () => T): T
  /**
   * Brackets async work. By default the step clears after the first macrotask, because only the
   * synchronous part can freeze the page. With hold, it stays until the work settles: module
   * evaluation starts later than the import() call that asks for it.
   */
  stepAsync<T>(step: Omit<JournalStep, 'at'>, run: () => Promise<T>, options?: { hold?: boolean }): Promise<T>
  screen(value: SessionEntry['screen'] | undefined): void
  markTurnedOff(extensionId: string): void
  markExitSafeMode(): void
  /** Other sessions, newest first. */
  previous(): SessionEntry[]
}

const PHASES: readonly SessionPhase[] = ['booting', 'ready', 'stable', 'closed']
const STEP_KINDS: readonly JournalStepKind[] = ['activate', 'deactivate', 'migrate', 'command', 'render', 'grade']

/** Every field a decision reads must have the right type, or the record is discarded. */
function isEntry(value: unknown, id: string): value is SessionEntry {
  if (!value || typeof value !== 'object') return false
  const s = value as Partial<SessionEntry>
  if (s.v !== 1 || s.id !== id || typeof s.startedAt !== 'number' || !Number.isFinite(s.startedAt)) return false
  if (!PHASES.includes(s.phase as SessionPhase) || (s.mode !== 'normal' && s.mode !== 'safe') || typeof s.hidden !== 'boolean') return false
  if (s.guarded !== undefined && typeof s.guarded !== 'boolean') return false
  if (s.exitSafeMode !== undefined && s.exitSafeMode !== true) return false
  if (s.turnedOff !== undefined && !(Array.isArray(s.turnedOff) && s.turnedOff.every(t => typeof t === 'string'))) return false
  if (s.step !== undefined) {
    const step = s.step as Partial<JournalStep>
    if (!step || !STEP_KINDS.includes(step.kind as JournalStepKind) || typeof step.extensionId !== 'string' || typeof step.buildHash !== 'string') return false
  }
  if (s.screen !== undefined && (typeof s.screen?.extensionId !== 'string' || typeof s.screen?.route !== 'string')) return false
  return true
}

export function createJournal(options: JournalOptions): Journal {
  const now = options.now ?? Date.now
  const keyPrefix = `${options.prefix}syntax.boot.v1:`
  let durable = options.storage !== null
  let begun = false
  let entry: SessionEntry = {
    v: 1, id: options.session, startedAt: now(), syntaxVersion: options.syntaxVersion, mode: 'normal', phase: 'booting', hidden: false,
  }

  const write = () => {
    if (!begun || !durable || !options.storage) return
    try {
      options.storage.setItem(keyPrefix + entry.id, JSON.stringify(entry))
    } catch {
      durable = false
      // A stale earlier record would mislead the next start; remove it if storage still allows.
      try {
        options.storage.removeItem(keyPrefix + entry.id)
      } catch {
        // Nothing more can be done; the snapshot reports durable: false.
      }
    }
  }

  const readAll = (): SessionEntry[] => {
    const storage = options.storage
    if (!storage) return []
    const found: SessionEntry[] = []
    try {
      // Collect keys first: deleting while enumerating would skip the next key.
      const keys: string[] = []
      for (let i = 0; i < storage.length; i++) {
        const key = storage.key(i)
        if (key?.startsWith(keyPrefix) && key !== keyPrefix + entry.id) keys.push(key)
      }
      for (const key of keys) {
        let parsed: unknown = null
        try {
          parsed = JSON.parse(storage.getItem(key) ?? 'null')
        } catch {
          parsed = null
        }
        if (isEntry(parsed, key.slice(keyPrefix.length))) found.push(parsed)
        else storage.removeItem(key)
      }
    } catch {
      return []
    }
    return found.sort((a, b) => b.startedAt - a.startedAt)
  }

  const prune = () => {
    const storage = options.storage
    if (!storage) return
    // Only closed or day-old records are pruned, so another tab's live record is never removed.
    const dayAgo = now() - 24 * 60 * 60 * 1000
    for (const old of readAll().slice(KEEP_SESSIONS).filter(s => s.phase === 'closed' || s.startedAt < dayAgo)) {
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
    begin(mode, state) {
      begun = true
      entry = { ...entry, mode, phase: 'booting', startedAt: now(), guarded: state.guarded, hidden: state.hidden }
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
    async stepAsync(step, run, stepOptions) {
      const full: JournalStep = { ...step, at: now() }
      entry = { ...entry, step: full }
      write()
      if (!stepOptions?.hold) clearStepSoon(full)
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
