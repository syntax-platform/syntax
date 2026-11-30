// The V1 extension runtime (spec 01 sections 6 and 7, DECISIONS 2 revised, 12, 46, B12).
// Turns stored installs into running extensions and back. Each activation runs inside a boot
// journal step, so a freeze is pinned on the extension next start; every registration belongs
// to the extension's scope and disappears when it stops; every failure carries a catalogued code.
// All operations go through one serial queue, so install, enable, disable and start never interleave.
import {
  diagnostic, formatMessage, messages,
  type CommandRegistration, type CourseRegistration, type ExtensionContext, type ExtensionDefinition,
  type ExtensionId, type Identifier, type LogFields, type MessageCode, type Registration, type ScreenRegistration,
} from '@syntax/api'
import type { RegisteredBlock } from '@syntax/lesson'
import type { Diagnostics, JournalStep, StartDecision } from '../../core/diagnostics'
import { causeOf } from '../../core/diagnostics'
import { LoadError, prepareModuleGraph, type ModuleGraph } from './loader.ts'
import { readPackage } from './package.ts'
import { RegistrationError, Registry } from './registry.ts'
import { Scope, type Cleanup } from './scope.ts'
import type { ExtensionStorage, InstallRecord } from './storage.ts'

const ACTIVATE_SLOW_MS = 10_000
const STOP_TIMEOUT_MS = 2_000

export type ExtensionStatus =
  | { state: 'disabled' }
  | { state: 'paused'; reason: 'safe-mode' | 'previous-start-died' }
  | { state: 'activating'; slow?: true }
  | { state: 'active'; since: number }
  | { state: 'failed'; code: MessageCode; title: string; body: string; hint: string; eventId?: string }

export interface ExtensionNotice {
  code: MessageCode
  extensionId?: string
  title: string
  body: string
}

export interface Registries {
  courses: Registry<CourseRegistration>
  blocks: Registry<RegisteredBlock>
  screens: Registry<ScreenRegistration>
  commands: Registry<CommandRegistration>
}

type Revision = Pick<InstallRecord, 'id' | 'manifest' | 'revision'>

interface Running {
  record: Revision
  scope: Scope
  cleanups: Set<Cleanup>
  stopping?: Promise<void>
  graph: ModuleGraph
  style?: HTMLStyleElement
}

export type InstallOutcome =
  | { ok: true; record: InstallRecord; unchanged: boolean }
  | { ok: false; diagnostics: ReturnType<typeof diagnostic>[] }

export function createRuntime(options: {
  diagnostics: Diagnostics
  storage: ExtensionStorage
  /** Host module specifier to absolute URL. */
  host: Record<string, string>
  /** Shows a learner-facing message (a toast). */
  notify(notice: ExtensionNotice): void
}) {
  const { diagnostics, storage, host } = options
  const log = diagnostics.log
  const registries: Registries = {
    courses: new Registry('syntax:course'),
    blocks: new Registry('syntax:block'),
    screens: new Registry('syntax:screen'),
    commands: new Registry('syntax:command'),
  }
  const running = new Map<ExtensionId, Running>()
  const statuses = new Map<ExtensionId, ExtensionStatus>()
  const records = new Map<ExtensionId, InstallRecord>()
  const listeners = new Set<() => void>()
  let version = 0
  let mode: StartDecision['mode'] = 'normal'
  let queue: Promise<unknown> = Promise.resolve()

  const changed = () => {
    version++
    for (const listener of [...listeners]) listener()
  }
  const setStatus = (id: ExtensionId, status: ExtensionStatus) => {
    statuses.set(id, status)
    changed()
  }
  const serial = <T>(task: () => Promise<T>): Promise<T> => {
    const next = queue.then(task, task)
    queue = next.catch(() => undefined)
    return next
  }

  const fail = (record: Revision, code: MessageCode, error: unknown, phase: 'load' | 'evaluate' | 'activate', values: Record<string, string> = {}) => {
    const name = record.manifest.name
    const spec = messages[code]
    const filled = { name, ...values }
    const cause = causeOf(error)
    const event = log.emit({
      level: 'error', event: phase === 'load' ? 'extension.load.failed' : 'extension.activate.failed', phase,
      extensionId: record.id, extensionVersion: record.manifest.version, code,
      cause: { ...cause, owner: { extensionId: record.id, confidence: 'certain' } },
      hint: formatMessage(spec.hint, filled), data: { revision: record.revision.slice(0, 12) },
    })
    const status: ExtensionStatus = {
      state: 'failed', code, title: formatMessage(spec.title, filled), body: formatMessage(spec.body, filled),
      hint: formatMessage(spec.hint, filled), ...(event ? { eventId: event.id } : {}),
    }
    setStatus(record.id, status)
    options.notify({ code, extensionId: record.id, title: status.title, body: status.body })
    return diagnostic(code, filled)
  }

  const storageFailure = (record: { id: ExtensionId; manifest?: Revision['manifest'] }, error: unknown, phase: 'install' | 'storage' | 'uninstall' | 'boot') => {
    const quota = error instanceof DOMException && error.name === 'QuotaExceededError'
    const problem = diagnostic(quota && record.manifest ? 'STORAGE_FULL' : 'STORAGE_UNAVAILABLE', record.manifest ? { name: record.manifest.name } : {})
    log.emit({ level: 'error', event: 'storage.write.failed', phase, extensionId: record.id, code: problem.code, hint: problem.hint, cause: causeOf(error) })
    return problem
  }

  const stepFor = (record: Revision, kind: JournalStep['kind'], detail?: string) => ({
    kind, extensionId: record.id, version: record.manifest.version, buildHash: record.revision, detail,
  })

  const runCleanup = (run: Running, cleanup: Cleanup) => diagnostics.journal.step(stepFor(run.record, 'deactivate'), cleanup)
  const cleanupFailed = (id: ExtensionId, label: string, error?: unknown) => {
    log.emit({
      level: 'warn', event: 'extension.cleanup.failed', phase: 'deactivate', extensionId: id, code: 'EXT_CLEANUP_FAILED',
      ...(error === undefined ? {} : { cause: causeOf(error) }), data: { label },
    })
  }

  const makeContext = (run: Running): ExtensionContext => {
    const { record, scope, graph } = run
    const id = record.id
    const logLine = (level: 'debug' | 'info' | 'warn' | 'error') => (message: string, fields?: LogFields) => {
      if (scope.disposed) return
      log.emit({ level, event: 'extension.log', source: 'extension', extensionId: id, extensionVersion: record.manifest.version, message: String(message), ...(fields ? { data: fields } : {}) })
    }
    const register = <T>(registry: Registry<T>, path: string, value: T): Registration => {
      scope.assertAlive()
      try {
        const entry = registry.register(id, path, value)
        const remove = scope.add(entry.dispose, `${registry.key} ${entry.id}`)
        return { id: entry.id, dispose: () => { if (!scope.disposed) remove() } }
      } catch (error) {
        if (error instanceof RegistrationError) {
          log.emit({
            level: 'error', event: 'contribution.register.refused', extensionId: id, code: error.code,
            hint: formatMessage(messages[error.code].hint, { name: record.manifest.name, ...error.values }), data: { registry: registry.key },
          })
        }
        throw error
      }
    }
    return {
      id,
      version: record.manifest.version,
      manifest: record.manifest,
      signal: scope.signal,
      log: { debug: logLine('debug'), info: logLine('info'), warn: logLine('warn'), error: logLine('error') },
      courses: {
        register(course) {
          scope.assertAlive()
          if (record.manifest.kind !== 'course') throw new Error('Only a course extension can register a course. Set "kind": "course" in syntax.json.')
          return register(registries.courses, 'course', course)
        },
      },
      blocks: { register: block => register(registries.blocks, block.definition.id, block) },
      screens: { register: (path, screen) => register(registries.screens, path, screen) },
      commands: { register: (path, command) => register(registries.commands, path, command) },
      asset: async path => {
        scope.assertAlive()
        return graph.asset(path)
      },
      onStop(cleanup) {
        scope.assertAlive()
        const entry = () => cleanup()
        run.cleanups.add(entry)
        return () => {
          if (scope.disposed || !run.cleanups.delete(entry)) return
          try {
            void Promise.resolve(runCleanup(run, entry)).catch(error => cleanupFailed(id, 'onStop', error))
          } catch (error) {
            cleanupFailed(id, 'onStop', error)
          }
        }
      },
    }
  }

  const stop = (run: Running) => run.stopping ??= (async () => {
    const id = run.record.id
    run.style?.remove()
    const failures = await run.scope.dispose()
    for (const failure of failures) cleanupFailed(id, failure.label, failure.error)

    const pending = new Set([...run.cleanups].reverse())
    run.cleanups.clear()
    let timer: ReturnType<typeof setTimeout> | undefined
    const deadline = new Promise<void>(resolve => { timer = setTimeout(resolve, STOP_TIMEOUT_MS) })
    const callbacks = Promise.all([...pending].map(async cleanup => {
      try {
        await runCleanup(run, cleanup)
      } catch (error) {
        if (pending.has(cleanup)) cleanupFailed(id, 'onStop', error)
      } finally {
        pending.delete(cleanup)
      }
    }))
    try {
      await Promise.race([deadline, callbacks])
      for (const _ of pending) cleanupFailed(id, 'onStop')
      pending.clear()
    } finally {
      clearTimeout(timer)
      run.graph.dispose()
    }
    log.emit({ level: 'info', event: 'extension.deactivate.succeeded', phase: 'deactivate', extensionId: id })
  })()

  const stopCurrent = async (id: ExtensionId) => {
    const run = running.get(id)
    if (!run) return
    await stop(run)
    if (running.get(id) === run) running.delete(id)
  }

  /**
   * Starts one extension. A slow start releases the queue and can still settle later.
   */
  const activate = async (record: Revision, readFiles: () => Promise<Map<string, Blob>>) => {
    const id = record.id
    const startedAt = performance.now()
    const step = stepFor(record, 'activate')
    setStatus(id, { state: 'activating' })
    let files: Map<string, Blob>
    try {
      files = await readFiles()
    } catch (error) {
      return fail(record, 'STORAGE_UNAVAILABLE', error, 'load')
    }

    let graph: ModuleGraph
    try {
      graph = await prepareModuleGraph({ owner: id, files, host, onEvaluate: () => diagnostics.journal.beginStep(step) })
    } catch (error) {
      return error instanceof LoadError
        ? fail(record, error.code, error, 'load', error.values)
        : fail(record, 'EXT_EVALUATE_THREW', error, 'evaluate')
    }

    const scope = new Scope(id)
    const run: Running = { record, scope, graph, cleanups: new Set() }
    if (graph.stylesheet !== undefined) {
      run.style = document.createElement('style')
      run.style.dataset.syntaxExtension = id
      run.style.textContent = graph.stylesheet
      document.head.append(run.style)
    }
    running.set(id, run)
    const current = () => running.get(id) === run && !scope.disposed
    const giveUp = async (code: MessageCode, error: unknown, phase: 'evaluate' | 'activate') => {
      if (!current()) return
      await stop(run)
      if (running.get(id) !== run) return
      running.delete(id)
      return fail(record, code, error, phase, error instanceof LoadError ? error.values : {})
    }

    const work = (async () => {
      let definition: ExtensionDefinition | undefined
      try {
        definition = (await graph.import()).default as ExtensionDefinition | undefined
      } catch (error) {
        return giveUp(error instanceof LoadError ? error.code : 'EXT_EVALUATE_THREW', error, 'evaluate')
      }
      if (!current()) return
      if (typeof definition?.activate !== 'function') {
        return giveUp('EXT_NO_DEFAULT_EXPORT', undefined, 'evaluate')
      }
      try {
        await diagnostics.journal.step(step, () => definition.activate(makeContext(run)))
      } catch (error) {
        return giveUp(error instanceof LoadError ? error.code : 'EXT_START_THREW', error, 'activate')
      }
      if (!current()) return
      setStatus(id, { state: 'active', since: Date.now() })
      log.emit({ level: 'info', event: 'extension.activate.succeeded', phase: 'activate', extensionId: id, extensionVersion: record.manifest.version, durationMs: performance.now() - startedAt })
    })()

    let timer: ReturnType<typeof setTimeout> | undefined
    const slow = new Promise<'slow'>(resolve => { timer = setTimeout(() => resolve('slow'), ACTIVATE_SLOW_MS) })
    const outcome = await Promise.race([work, slow])
    clearTimeout(timer)
    if (outcome !== 'slow') return outcome
    // If failure was already known at the deadline, finish its bounded cleanup before returning.
    if (run.stopping) return work
    if (current()) {
      setStatus(id, { state: 'activating', slow: true })
      log.emit({ level: 'warn', event: 'extension.activate.slow', phase: 'activate', extensionId: id, code: 'EXT_START_SLOW', hint: formatMessage(messages.EXT_START_SLOW.hint, { seconds: ACTIVATE_SLOW_MS / 1000 }), data: { seconds: ACTIVATE_SLOW_MS / 1000 } })
    }
  }

  const startSaved = async (record: InstallRecord) => {
    if (!record.enabled) setStatus(record.id, { state: 'disabled' })
    else if (mode !== 'normal') setStatus(record.id, { state: 'paused', reason: 'safe-mode' })
    else await activate(record, () => storage.files(record))
  }

  const changeEnabled = (id: ExtensionId, enabled: boolean) => serial(async () => {
    let record: InstallRecord | undefined
    try {
      ({ record } = await storage.setEnabled(id, enabled))
    } catch (error) {
      const problem = storageFailure({ id, manifest: records.get(id)?.manifest }, error, 'storage')
      throw Object.assign(new Error(problem.message), problem)
    }
    await stopCurrent(id)
    if (record) {
      records.set(id, record)
      await startSaved(record)
    } else {
      records.delete(id)
      statuses.delete(id)
      changed()
    }
  })

  return {
    registries,
    get mode() {
      return mode
    },
    status: (id: ExtensionId): ExtensionStatus => statuses.get(id) ?? { state: 'disabled' },
    installs: (): InstallRecord[] => [...records.values()],
    subscribe(listener: () => void) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    getVersion: () => version,

    runningRecord: (id: ExtensionId) => {
      const run = running.get(id)
      return run && !run.scope.disposed ? run.record : undefined
    },

    /** Obeys the start decision, then activates every enabled install in order. */
    start: (decision: StartDecision) => serial(async () => {
      mode = decision.mode
      for (const record of await storage.list()) records.set(record.id, record)
      for (const turnOff of decision.turnOff) {
        const id = turnOff.extensionId as ExtensionId
        try {
          const { record, changed: turnedOff } = await storage.setEnabled(id, false, turnOff.buildHash)
          if (record) records.set(id, record)
          else records.delete(id)
          diagnostics.journal.markHandled(turnOff.sessionId, turnedOff ? id : undefined)
          if (!record || !turnedOff) continue
          setStatus(id, { state: 'paused', reason: 'previous-start-died' })
          log.emit({ level: 'warn', event: 'extension.paused', phase: 'boot', extensionId: id, code: 'BOOT_PREVIOUS_START_DIED' })
          const problem = diagnostic('BOOT_PREVIOUS_START_DIED', { name: record.manifest.name })
          const spec = messages[problem.code]
          const values = { name: record.manifest.name }
          options.notify({ code: problem.code, extensionId: id, title: formatMessage(spec.title, values), body: formatMessage(spec.body, values) })
        } catch (error) {
          storageFailure({ id, manifest: records.get(id)?.manifest }, error, 'boot')
        }
      }
      for (const record of records.values()) {
        if (!statuses.has(record.id)) await startSaved(record)
      }
      changed()
    }),

    /** Starts a candidate in memory before committing it as the installed revision. */
    installFile: (file: Blob): Promise<InstallOutcome> => serial(async () => {
      const read = await readPackage(file)
      if (!read.ok) {
        const first = read.diagnostics[0]
        log.emit({ level: 'error', event: 'extension.install.failed', phase: 'install', code: first.code, hint: first.hint, data: { codes: read.diagnostics.map(d => d.code) } })
        return { ok: false, diagnostics: read.diagnostics }
      }
      const pkg = read.pkg
      const id = pkg.manifest.id
      let previous: InstallRecord | undefined
      try {
        previous = await storage.get(id)
      } catch (error) {
        return { ok: false, diagnostics: [storageFailure({ id, manifest: pkg.manifest }, error, 'install')] }
      }

      const live = running.get(id)
      const activateNow = mode === 'normal' && (previous?.enabled ?? true)
      const keepLive = activateNow && live?.record.revision === pkg.revision && !live.scope.disposed
      if (!keepLive) {
        await stopCurrent(id)
        if (activateNow) {
          const problem = await activate({ id, manifest: pkg.manifest, revision: pkg.revision }, async () => pkg.files)
          if (problem) {
            if (previous) {
              records.set(id, previous)
              await startSaved(previous)
            } else if (records.delete(id)) changed()
            return { ok: false, diagnostics: [problem] }
          }
        }
      }

      let problem: ReturnType<typeof diagnostic>
      let restore = previous
      try {
        const stored = await storage.install(pkg, previous)
        if (stored.ok) {
          const { record, unchanged } = stored
          records.set(id, record)
          if (!activateNow) await startSaved(record)
          log.emit({ level: 'info', event: 'extension.install.succeeded', phase: 'install', extensionId: id, extensionVersion: record.manifest.version, data: { unchanged, files: record.paths.length, bytes: record.bytes } })
          changed()
          return { ok: true, record, unchanged }
        }
        problem = diagnostic('STORAGE_INSTALL_CHANGED', { name: pkg.manifest.name })
        restore = stored.record
      } catch (error) {
        problem = storageFailure({ id, manifest: pkg.manifest }, error, 'install')
      }

      if (!keepLive || restore !== previous) {
        await stopCurrent(id)
        if (restore) {
          records.set(id, restore)
          await startSaved(restore)
        } else {
          records.delete(id)
          statuses.delete(id)
          changed()
        }
      }
      return { ok: false, diagnostics: [problem] }
    }),

    enable: (id: ExtensionId) => changeEnabled(id, true),
    disable: (id: ExtensionId) => changeEnabled(id, false),

    uninstall: (id: ExtensionId) => serial(async () => {
      let removed: InstallRecord | undefined
      try {
        removed = await storage.uninstall(id)
      } catch (error) {
        const problem = storageFailure({ id, manifest: records.get(id)?.manifest }, error, 'uninstall')
        throw Object.assign(new Error(problem.message), problem)
      }
      await stopCurrent(id)
      records.delete(id)
      statuses.delete(id)
      if (removed) log.emit({
        level: 'info', event: 'extension.uninstall.succeeded', phase: 'uninstall',
        extensionId: id, extensionVersion: removed.manifest.version,
      })
      changed()
    }),

    async runCommand(id: Identifier): Promise<boolean> {
      const command = registries.commands.get(id)
      const run = running.get(id.split(':', 1)[0] as ExtensionId)
      if (!command || !run || run.scope.disposed) return false
      try {
        await diagnostics.journal.step(stepFor(run.record, 'command', id), () => command.run())
        return true
      } catch (error) {
        const problem = diagnostic('COMMAND_THREW', { name: run.record.manifest.name })
        log.emit({
          level: 'error', event: 'extension.command.failed', phase: 'command', extensionId: run.record.id,
          code: problem.code, hint: problem.hint, cause: causeOf(error), data: { commandId: id },
        })
        const spec = messages.COMMAND_THREW
        const values = { name: run.record.manifest.name }
        options.notify({ code: problem.code, extensionId: run.record.id, title: formatMessage(spec.title, values), body: formatMessage(spec.body, values) })
        return false
      }
    },

    /** Everything an extension currently has registered, for leak checks and the inspector. */
    ownedBy: (id: ExtensionId): Identifier[] => Object.values(registries).flatMap(registry => registry.ownedBy(id)),
    isRunning: (id: ExtensionId) => running.get(id)?.scope.disposed === false,
  }
}

export type ExtensionRuntime = ReturnType<typeof createRuntime>
