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
import type { Diagnostics, StartDecision } from '../../core/diagnostics'
import { causeOf } from '../../core/diagnostics'
import { LoadError, prepareModuleGraph, type ModuleGraph } from './loader.ts'
import { readPackage } from './package.ts'
import { RegistrationError, Registry } from './registry.ts'
import { Scope } from './scope.ts'
import type { ExtensionStorage, InstallRecord } from './storage.ts'

const ACTIVATE_SLOW_MS = 10_000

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

interface Running {
  scope: Scope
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

  const fail = (record: InstallRecord, code: MessageCode, error: unknown, phase: 'load' | 'evaluate' | 'activate', values: Record<string, string> = {}) => {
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
  }

  const makeContext = (record: InstallRecord, scope: Scope, graph: ModuleGraph): ExtensionContext => {
    const id = record.id
    const logLine = (level: 'debug' | 'info' | 'warn' | 'error') => (message: string, fields?: LogFields) => {
      log.emit({ level, event: 'extension.log', source: 'extension', extensionId: id, extensionVersion: record.manifest.version, message: String(message), ...(fields ? { data: fields } : {}) })
    }
    const register = <T>(registry: Registry<T>, path: string, value: T): Registration => {
      try {
        const entry = registry.register(id, path, value)
        const remove = scope.add(entry.dispose, `${registry.key} ${entry.id}`)
        return { id: entry.id, dispose: remove }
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
          if (record.manifest.kind !== 'course') throw new Error('Only a course extension can register a course. Set "kind": "course" in syntax.json.')
          return register(registries.courses, 'course', course)
        },
      },
      blocks: { register: block => register(registries.blocks, block.definition.id, block) },
      screens: { register: (path, screen) => register(registries.screens, path, screen) },
      commands: { register: (path, command) => register(registries.commands, path, command) },
      asset: path => graph.asset(path),
      onStop: cleanup => scope.add(cleanup, 'onStop'),
    }
  }

  const stop = async (id: ExtensionId) => {
    const run = running.get(id)
    if (!run) return
    running.delete(id)
    const failures = await run.scope.dispose()
    run.style?.remove()
    run.graph.dispose()
    for (const failure of failures) {
      log.emit({
        level: 'warn', event: 'extension.cleanup.failed', phase: 'deactivate', extensionId: id, code: 'EXT_CLEANUP_FAILED',
        cause: causeOf(failure.error), data: { label: failure.label },
      })
    }
    log.emit({ level: 'info', event: 'extension.deactivate.succeeded', phase: 'deactivate', extensionId: id })
  }

  /**
   * Starts one extension. Resolves when it is active, has failed, or has taken 10 seconds; a slow
   * start never holds up the others (spec 01 section 7.3) and finishes or fails whenever it settles.
   */
  const activate = async (record: InstallRecord) => {
    const id = record.id
    const startedAt = performance.now()
    const scope = new Scope(id)
    const step = { kind: 'activate' as const, extensionId: id, version: record.manifest.version, buildHash: record.revision }
    setStatus(id, { state: 'activating' })

    const graph = await storage.files(record)
      .then(files => prepareModuleGraph({ owner: id, files, host }))
      .catch((error: unknown) => {
        if (error instanceof LoadError) fail(record, error.code, error, 'load', error.values)
        else fail(record, 'STORAGE_UNAVAILABLE', error, 'load')
        return undefined
      })
    if (!graph) return

    const run: Running = { scope, graph }
    if (graph.stylesheet !== undefined) {
      run.style = document.createElement('style')
      run.style.dataset.syntaxExtension = id
      run.style.textContent = graph.stylesheet
      document.head.append(run.style)
    }
    running.set(id, run)
    const current = () => running.get(id) === run
    const giveUp = async (code: MessageCode, error: unknown, phase: 'evaluate' | 'activate') => {
      if (!current()) return
      await stop(id)
      fail(record, code, error, phase)
    }

    // The journal step covers exactly the moments this extension's code can freeze the page:
    // evaluating its modules, then the synchronous part of activate().
    const work = (async () => {
      let definition: ExtensionDefinition | undefined
      try {
        definition = (await diagnostics.journal.stepAsync(step, () => graph.import(), { hold: true })).default as ExtensionDefinition | undefined
      } catch (error) {
        return giveUp('EXT_EVALUATE_THREW', error, 'evaluate')
      }
      if (!current()) return
      if (typeof definition?.activate !== 'function') {
        return giveUp('EXT_NO_DEFAULT_EXPORT', new Error('main.js has no default export with activate().'), 'evaluate')
      }
      const ready = definition
      try {
        await diagnostics.journal.step(step, () => ready.activate(makeContext(record, scope, graph)))
      } catch (error) {
        return giveUp('EXT_START_THREW', error, 'activate')
      }
      if (!current()) return
      setStatus(id, { state: 'active', since: Date.now() })
      log.emit({ level: 'info', event: 'extension.activate.succeeded', phase: 'activate', extensionId: id, extensionVersion: record.manifest.version, durationMs: performance.now() - startedAt })
    })()

    let timer: ReturnType<typeof setTimeout> | undefined
    const slow = new Promise<'slow'>(resolve => { timer = setTimeout(() => resolve('slow'), ACTIVATE_SLOW_MS) })
    const outcome = await Promise.race([work, slow])
    clearTimeout(timer)
    if (outcome === 'slow' && current()) {
      setStatus(id, { state: 'activating', slow: true })
      log.emit({ level: 'warn', event: 'extension.activate.slow', phase: 'activate', extensionId: id, code: 'EXT_START_SLOW', hint: formatMessage(messages.EXT_START_SLOW.hint, { seconds: ACTIVATE_SLOW_MS / 1000 }), data: { seconds: ACTIVATE_SLOW_MS / 1000 } })
    }
  }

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

    /** Obeys the start decision, then activates every enabled install in order. */
    start: (decision: StartDecision) => serial(async () => {
      mode = decision.mode
      for (const record of await storage.list()) records.set(record.id, record)
      for (const turnOff of decision.turnOff) {
        const record = records.get(turnOff.extensionId as ExtensionId)
        if (!record || record.revision !== turnOff.buildHash || !record.enabled) continue
        await storage.setEnabled(record.id, false)
        records.set(record.id, { ...record, enabled: false })
        diagnostics.journal.markTurnedOff(record.id)
        setStatus(record.id, { state: 'paused', reason: 'previous-start-died' })
        log.emit({ level: 'warn', event: 'extension.paused', phase: 'boot', extensionId: record.id, code: 'BOOT_PREVIOUS_START_DIED' })
        const spec = messages.BOOT_PREVIOUS_START_DIED
        options.notify({ code: 'BOOT_PREVIOUS_START_DIED', extensionId: record.id, title: formatMessage(spec.title, { name: record.manifest.name }), body: formatMessage(spec.body, { name: record.manifest.name }) })
      }
      for (const record of records.values()) {
        if (!record.enabled) {
          if (!statuses.has(record.id)) setStatus(record.id, { state: 'disabled' })
          continue
        }
        if (mode !== 'normal') {
          setStatus(record.id, { state: 'paused', reason: 'safe-mode' })
          continue
        }
        await activate(record)
      }
      changed()
    }),

    /** Reads, validates and stores a .syntax file, then starts it (unless in Safe Mode). */
    installFile: (file: Blob): Promise<InstallOutcome> => serial(async () => {
      const read = await readPackage(file)
      if (!read.ok) {
        const first = read.diagnostics[0]
        log.emit({ level: 'error', event: 'extension.install.failed', phase: 'install', code: first.code, hint: first.hint, data: { codes: read.diagnostics.map(d => d.code) } })
        return { ok: false, diagnostics: read.diagnostics }
      }
      let stored: Awaited<ReturnType<ExtensionStorage['install']>>
      try {
        stored = await storage.install(read.pkg)
      } catch (error) {
        const quota = error instanceof DOMException && error.name === 'QuotaExceededError'
        const d = diagnostic(quota ? 'STORAGE_FULL' : 'STORAGE_UNAVAILABLE', { name: read.pkg.manifest.name })
        log.emit({ level: 'error', event: 'storage.write.failed', phase: 'install', extensionId: read.pkg.manifest.id, code: d.code, hint: d.hint, cause: causeOf(error) })
        return { ok: false, diagnostics: [d] }
      }
      const { record, unchanged } = stored
      records.set(record.id, record)
      log.emit({ level: 'info', event: 'extension.install.succeeded', phase: 'install', extensionId: record.id, extensionVersion: record.manifest.version, data: { unchanged, files: record.paths.length, bytes: record.bytes } })
      if (!unchanged || !running.has(record.id)) {
        await stop(record.id)
        if (record.enabled && mode === 'normal') await activate(record)
        else setStatus(record.id, mode === 'normal' ? { state: 'disabled' } : { state: 'paused', reason: 'safe-mode' })
      }
      changed()
      return { ok: true, record, unchanged }
    }),

    enable: (id: ExtensionId) => serial(async () => {
      const record = records.get(id)
      if (!record) return
      await storage.setEnabled(id, true)
      const next = { ...record, enabled: true }
      records.set(id, next)
      await stop(id)
      if (mode === 'normal') await activate(next)
      else setStatus(id, { state: 'paused', reason: 'safe-mode' })
    }),

    disable: (id: ExtensionId) => serial(async () => {
      const record = records.get(id)
      if (!record) return
      await stop(id)
      await storage.setEnabled(id, false)
      records.set(id, { ...record, enabled: false })
      setStatus(id, { state: 'disabled' })
    }),

    uninstall: (id: ExtensionId) => serial(async () => {
      await stop(id)
      await storage.uninstall(id)
      records.delete(id)
      statuses.delete(id)
      log.emit({ level: 'info', event: 'extension.uninstall.succeeded', phase: 'uninstall', extensionId: id })
      changed()
    }),

    /** Everything an extension currently has registered, for leak checks and the inspector. */
    ownedBy: (id: ExtensionId): Identifier[] => Object.values(registries).flatMap(registry => registry.ownedBy(id)),
    isRunning: (id: ExtensionId) => running.has(id),
  }
}

export type ExtensionRuntime = ReturnType<typeof createRuntime>
