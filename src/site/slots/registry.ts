import type { ComponentType, ReactNode } from 'react'
import { logError, logInfo, logWarn } from '../log'
import {
  TARGETS,
  type HideableTargetId,
  type PartTargetId,
  type SlotTargetId,
  type TargetId,
  type TargetModels,
  type TokenTargetId,
} from './targets'

export type TokenMap = Record<`--sx-${string}`, string>

export interface AddContribution<T extends SlotTargetId = SlotTargetId> {
  op: 'add'
  target: T
  order?: number
  render: ComponentType<TargetModels[T]>
}
export interface ReplaceContribution<T extends PartTargetId = PartTargetId> {
  op: 'replace'
  target: T
  render: ComponentType<TargetModels[T]>
}
export interface WrapContribution<T extends PartTargetId = PartTargetId> {
  op: 'wrap'
  target: T
  order?: number
  render: ComponentType<{ model: TargetModels[T]; children: ReactNode }>
}
export interface HideContribution<T extends HideableTargetId = HideableTargetId> {
  op: 'hide'
  target: T
}
export interface TokensContribution<T extends TokenTargetId = TokenTargetId> {
  op: 'tokens'
  target: T
  tokens: TokenMap
}

export type ModContribution =
  | AddContribution<any>
  | ReplaceContribution<any>
  | WrapContribution<any>
  | HideContribution<any>
  | TokensContribution<any>

export interface ModDefinition {
  id: string
  name: string
  version?: string
  contributions: readonly ModContribution[]
}

export const add = <T extends SlotTargetId>(
  target: T,
  render: ComponentType<TargetModels[T]>,
  opts?: { order?: number },
): AddContribution<T> => ({ op: 'add', target, render, order: opts?.order })

export const replace = <T extends PartTargetId>(
  target: T,
  render: ComponentType<TargetModels[T]>,
): ReplaceContribution<T> => ({ op: 'replace', target, render })

export const wrap = <T extends PartTargetId>(
  target: T,
  render: ComponentType<{ model: TargetModels[T]; children: ReactNode }>,
  opts?: { order?: number },
): WrapContribution<T> => ({ op: 'wrap', target, render, order: opts?.order })

export const hide = <T extends HideableTargetId>(target: T): HideContribution<T> => ({
  op: 'hide',
  target,
})

export const tokens = <T extends TokenTargetId>(
  target: T,
  tokenMap: TokenMap,
): TokensContribution<T> => ({ op: 'tokens', target, tokens: tokenMap })

export const defineMod = (def: ModDefinition): ModDefinition => def

export interface ModFault {
  modId: string
  modName: string
  modVersion: string
  target: TargetId | 'boot' | 'runtime'
  operation: string
  message: string
  nextStep?: string
  kind:
    | 'render-crash'
    | 'runtime-error'
    | 'hang-recovery'
    | 'invalid-contribution'
    | 'load-error'
    | 'dependency-error'
}

export interface ConflictContender {
  modId: string
  modName: string
  op: 'replace' | 'hide' | 'wrap'
}

export interface PartConflict {
  target: PartTargetId
  targetLabel: string
  winnerId: string
  winnerName: string
  winnerOp: 'replace' | 'hide' | 'wrap'
  contenders: readonly ConflictContender[]
}

export interface BoundEntry<C extends ModContribution = ModContribution> {
  modId: string
  modName: string
  modVersion: string
  seq: number
  contribution: C
}

export interface ResolvedPart<T extends PartTargetId = PartTargetId> {
  hiddenBy: { modId: string; modName: string } | null
  replacement: BoundEntry<ReplaceContribution<T>> | null
  wrappers: readonly BoundEntry<WrapContribution<T>>[]
  tokens: Readonly<Record<string, string>>
  conflict: PartConflict | null
}

export interface ResolvedSlot<T extends SlotTargetId = SlotTargetId> {
  items: readonly BoundEntry<AddContribution<T>>[]
}

export interface ModSystemSnapshot {
  safeMode: boolean
  faults: readonly ModFault[]
  conflicts: readonly PartConflict[]
  disabledModIds: readonly string[]
}

export interface ModAttribution {
  modId: string
  modName: string
  modVersion: string
}

export const MOD_INFLIGHT_STORAGE_KEY = 'syntax.mods.inflight.v1'
export const MOD_QUARANTINE_STORAGE_KEY = 'syntax.mods.quarantine.v1'
export const MOD_SAFE_MODE_STORAGE_KEY = 'syntax.mods.safe-mode.v1'
export const STABILITY_HEARTBEAT_MS = 3000

interface BootFrame {
  frameId: number
  modId: string
  modName: string
  modVersion: string
  target: TargetId
}
interface PersistedFrame {
  modId: string
  modName: string
  modVersion: string
  target: TargetId
}
interface PersistedBootMark {
  inflight: PersistedFrame[]
  pendingStability: PersistedFrame[]
}
interface QuarantinedRecord {
  name: string
  version: string
  target: TargetId | 'boot'
}
interface RegisteredMod {
  def: ModDefinition
  version: string
  seq: number
}

const registeredMods = new Map<string, RegisteredMod>()
const disabledMods = new Set<string>()
const faultsByMod = new Map<string, ModFault>()
const preferredWinnerByTarget = new Map<PartTargetId, string>()
const loggedConflicts = new Set<string>()
const loggedDroppedWrapChildren = new Set<string>()
const listeners = new Set<() => void>()

let regSeq = 0
let safeMode = false
let nextFrameId = 0
let inflightStack: BootFrame[] = []
const pendingStabilityByMod = new Map<string, PersistedFrame>()
let lastPersistedBootPayload: string | null = null
let stabilityTimer: ReturnType<typeof setTimeout> | null = null
let globalErrorHandlersInstalled = false
let cleanUnloadInstalled = false

let partCache = new Map<PartTargetId, ResolvedPart<any>>()
let slotCache = new Map<SlotTargetId, ResolvedSlot<any>>()
let statusSnapshot: ModSystemSnapshot = Object.freeze({
  safeMode: false,
  faults: Object.freeze([]),
  conflicts: Object.freeze([]),
  disabledModIds: Object.freeze([]),
})

function emit(): void {
  rebuildAllCaches()
  for (const fn of listeners) fn()
}

function tryStorage<T>(getStore: () => Storage | undefined, fn: (s: Storage) => T, fallback: T): T {
  try {
    const store = getStore()
    return store ? fn(store) : fallback
  } catch {
    return fallback
  }
}

const getLocal = () => (typeof localStorage !== 'undefined' ? localStorage : undefined)
const getSession = () => (typeof sessionStorage !== 'undefined' ? sessionStorage : undefined)

function formatThrownMessage(error: unknown, fallback = 'Unexpected error'): string {
  if (error instanceof Error && error.message.trim()) return error.message
  if (typeof error === 'string' && error.trim()) return error
  if (error !== null && error !== undefined) {
    if (typeof error === 'object' && 'message' in error) {
      const msg = (error as { message?: unknown }).message
      if (typeof msg === 'string' && msg.trim()) return msg
    }
    const text = String(error)
    if (text && text !== '[object Object]') return text
  }
  return fallback
}

const readSafeModeLatch = (): boolean =>
  tryStorage(getSession, s => s.getItem(MOD_SAFE_MODE_STORAGE_KEY) === '1', false)

const writeSafeModeLatch = (active: boolean): void => {
  tryStorage(
    getSession,
    s =>
      active
        ? s.setItem(MOD_SAFE_MODE_STORAGE_KEY, '1')
        : s.removeItem(MOD_SAFE_MODE_STORAGE_KEY),
    undefined,
  )
}

function readQuarantine(): Record<string, QuarantinedRecord> {
  return tryStorage(
    getLocal,
    s => {
      const raw = s.getItem(MOD_QUARANTINE_STORAGE_KEY)
      if (!raw) return {}
      const parsed = JSON.parse(raw) as Record<string, Partial<QuarantinedRecord>>
      const result: Record<string, QuarantinedRecord> = {}
      for (const [id, value] of Object.entries(parsed)) {
        if (value && typeof value.name === 'string') {
          result[id] = {
            name: value.name,
            version: typeof value.version === 'string' ? value.version : '0.0.0',
            target: value.target && value.target in TARGETS ? (value.target as TargetId) : 'boot',
          }
        }
      }
      return result
    },
    {},
  )
}

function writeQuarantine(next: Record<string, QuarantinedRecord>): void {
  tryStorage(
    getLocal,
    s =>
      Object.keys(next).length === 0
        ? s.removeItem(MOD_QUARANTINE_STORAGE_KEY)
        : s.setItem(MOD_QUARANTINE_STORAGE_KEY, JSON.stringify(next)),
    undefined,
  )
}

function recordHangFault(
  modId: string,
  modName: string,
  modVersion: string,
  target: TargetId | 'boot',
  operation: string,
): void {
  disabledMods.add(modId)
  if (!faultsByMod.has(modId)) {
    faultsByMod.set(modId, {
      modId,
      modName,
      modVersion,
      target,
      operation,
      message: `${modName} froze the page and was turned off.`,
      kind: 'hang-recovery',
    })
  }
}

/** Deduplicate inflight stack by modId keeping the top-most occurrence last, so card grids write once. */
function buildDedupedInflight(): PersistedFrame[] {
  const seen = new Set<string>()
  const reversed: PersistedFrame[] = []
  for (let i = inflightStack.length - 1; i >= 0; i -= 1) {
    const f = inflightStack[i]!
    if (seen.has(f.modId)) continue
    seen.add(f.modId)
    reversed.push({ modId: f.modId, modName: f.modName, modVersion: f.modVersion, target: f.target })
  }
  return reversed.reverse()
}

function persistBootMark(): void {
  const inflight = buildDedupedInflight()
  const pendingStability = [...pendingStabilityByMod.values()]
  const nextPayload =
    inflight.length === 0 && pendingStability.length === 0
      ? null
      : JSON.stringify({ inflight, pendingStability } satisfies PersistedBootMark)

  if (nextPayload === lastPersistedBootPayload) return
  lastPersistedBootPayload = nextPayload
  tryStorage(
    getLocal,
    s =>
      nextPayload === null
        ? s.removeItem(MOD_INFLIGHT_STORAGE_KEY)
        : s.setItem(MOD_INFLIGHT_STORAGE_KEY, nextPayload),
    undefined,
  )
}

function clearStabilityTimer(): void {
  if (stabilityTimer !== null) {
    clearTimeout(stabilityTimer)
    stabilityTimer = null
  }
}

function clearModBootTracking(modId: string): void {
  const hadInflight = inflightStack.some(f => f.modId === modId)
  if (hadInflight) inflightStack = inflightStack.filter(f => f.modId !== modId)
  const hadPending = pendingStabilityByMod.delete(modId)
  if (hadInflight || hadPending) {
    if (inflightStack.length === 0 && pendingStabilityByMod.size === 0) clearStabilityTimer()
    persistBootMark()
  }
}

function armStabilityHeartbeat(): void {
  clearStabilityTimer()
  stabilityTimer = setTimeout(() => {
    stabilityTimer = null
    if (inflightStack.length > 0) {
      armStabilityHeartbeat()
      return
    }
    if (pendingStabilityByMod.size > 0) {
      pendingStabilityByMod.clear()
      persistBootMark()
    }
  }, STABILITY_HEARTBEAT_MS)
}

function handleCleanUnload(): void {
  if (inflightStack.length === 0 && pendingStabilityByMod.size > 0) {
    clearStabilityTimer()
    pendingStabilityByMod.clear()
    persistBootMark()
  }
}

function ensureCleanUnloadListener(): void {
  if (cleanUnloadInstalled || typeof window === 'undefined') return
  cleanUnloadInstalled = true
  window.addEventListener('pagehide', handleCleanUnload)
  window.addEventListener('beforeunload', handleCleanUnload)
}

function hasSafeFlag(query: string): boolean {
  const clean = query.startsWith('?') ? query.slice(1) : query
  if (!clean) return false
  const params = new URLSearchParams(clean)
  if (!params.has('safe')) return false
  const value = (params.get('safe') ?? '').trim().toLowerCase()
  return value !== '0' && value !== 'false'
}

export function isSafeModeUrl(search: string, hash = ''): boolean {
  if (hasSafeFlag(search)) return true
  const qIdx = hash.indexOf('?')
  return qIdx >= 0 && hasSafeFlag(hash.slice(qIdx + 1))
}

function stripSafeParam(query: string): string {
  const clean = query.startsWith('?') ? query.slice(1) : query
  if (!clean) return ''
  const params = new URLSearchParams(clean)
  params.delete('safe')
  const next = params.toString()
  return next ? `?${next}` : ''
}

function stripSafeParamFromLocation(): void {
  if (typeof window === 'undefined' || typeof window.history?.replaceState !== 'function') return
  try {
    const nextSearch = stripSafeParam(window.location.search)
    let nextHash = window.location.hash
    const qIdx = nextHash.indexOf('?')
    if (qIdx >= 0) nextHash = `${nextHash.slice(0, qIdx)}${stripSafeParam(nextHash.slice(qIdx + 1))}`
    window.history.replaceState(null, '', `${window.location.pathname}${nextSearch}${nextHash}`)
  } catch {
    // Ignore history restrictions in non-standard test environments.
  }
}

function quarantineStuckRecord(
  record: { modId: string; modName: string; modVersion?: string; target?: string },
  cause: 'inflight_boot_stack' | 'stability_heartbeat_missed',
): void {
  const modVersion = record.modVersion ?? '0.0.0'
  const target: TargetId | 'boot' =
    record.target && record.target in TARGETS ? (record.target as TargetId) : 'boot'
  const q = readQuarantine()
  q[record.modId] = { name: record.modName, version: modVersion, target }
  writeQuarantine(q)
  faultsByMod.delete(record.modId)
  recordHangFault(
    record.modId,
    record.modName,
    modVersion,
    target,
    cause === 'inflight_boot_stack' ? 'render' : 'post-mount',
  )
  logError('mods', 'mod.hang_recovered', `${record.modName} froze the page and was turned off.`, {
    modId: record.modId,
    modName: record.modName,
    version: modVersion,
    target,
    step: 'boot',
    cause,
  })
}

export function initPartsBootGuard(urlOverride?: { search?: string; hash?: string }): void {
  const search = urlOverride?.search ?? (typeof window !== 'undefined' ? window.location.search : '')
  const hash = urlOverride?.hash ?? (typeof window !== 'undefined' ? window.location.hash : '')

  const urlSafe = isSafeModeUrl(search, hash)
  safeMode = urlSafe || readSafeModeLatch()
  if (urlSafe) writeSafeModeLatch(true)
  if (safeMode) {
    logInfo('mods', 'mod.safe_mode', 'Started without extensions (safe mode).', {
      step: 'boot',
      cause: urlSafe ? 'safe_url_flag' : 'safe_session_latch',
    })
  }

  tryStorage(
    getLocal,
    s => {
      const stuck = s.getItem(MOD_INFLIGHT_STORAGE_KEY)
      if (stuck) {
        s.removeItem(MOD_INFLIGHT_STORAGE_KEY)
        const parsed = JSON.parse(stuck) as Partial<PersistedBootMark>
        const inflight = Array.isArray(parsed.inflight) ? parsed.inflight : []
        const pending = Array.isArray(parsed.pendingStability) ? parsed.pendingStability : []
        if (inflight.length > 0) {
          const top = inflight[inflight.length - 1]
          if (top?.modId && top?.modName) quarantineStuckRecord(top, 'inflight_boot_stack')
        } else {
          for (const rec of pending) {
            if (rec?.modId && rec?.modName) quarantineStuckRecord(rec, 'stability_heartbeat_missed')
          }
        }
      }
      for (const [modId, rec] of Object.entries(readQuarantine())) {
        recordHangFault(modId, rec.name, rec.version, rec.target, 'render')
      }
    },
    undefined,
  )

  clearStabilityTimer()
  inflightStack = []
  pendingStabilityByMod.clear()
  lastPersistedBootPayload = null
  ensureCleanUnloadListener()
  installGlobalModErrorHandlers()
  emit()
}

export function exitSafeMode(): void {
  const wasSafe = safeMode || readSafeModeLatch()
  safeMode = false
  writeSafeModeLatch(false)
  stripSafeParamFromLocation()
  if (wasSafe) {
    logInfo('mods', 'mod.safe_mode_exited', 'Exited safe mode and turned extensions back on.', {
      step: 'runtime',
      cause: 'user_action',
    })
  }
  emit()
}

export function pushModInflight(
  modId: string,
  modName: string,
  modVersion: string,
  target: TargetId,
): number {
  nextFrameId += 1
  const frameId = nextFrameId
  inflightStack.push({ frameId, modId, modName, modVersion, target })
  pendingStabilityByMod.set(modId, { modId, modName, modVersion, target })
  persistBootMark()
  armStabilityHeartbeat()
  return frameId
}

export function popModInflight(frameId: number): void {
  const idx = inflightStack.findIndex(frame => frame.frameId === frameId)
  if (idx === -1) return
  inflightStack.splice(idx, 1)
  persistBootMark()
}

export const getInflightModStack = (): readonly BootFrame[] => inflightStack.slice()

export function attributeErrorToMod(input: {
  error?: unknown
  filename?: string
  message?: string
}): ModAttribution | null {
  const stack = input.error instanceof Error ? (input.error.stack ?? '') : ''
  const msg = input.message ?? (input.error instanceof Error ? input.error.message : typeof input.error === 'string' ? input.error : '')
  const combined = `${input.filename ?? ''}\n${stack}\n${msg}`

  const matchedId =
    combined.match(/\/(?:ext|mods)\/([a-zA-Z0-9._-]+)\//)?.[1] ??
    combined.match(/\[mod:([a-zA-Z0-9._-]+)\]/)?.[1] ??
    (inflightStack.length > 0 ? inflightStack[inflightStack.length - 1]!.modId : null)

  if (!matchedId) return null
  const reg = registeredMods.get(matchedId)
  return reg ? { modId: reg.def.id, modName: reg.def.name, modVersion: reg.version } : null
}

function disableWithFault(
  fault: ModFault,
  event: 'mod.render_crash' | 'mod.runtime_error',
  step: 'render' | 'runtime',
  errMsg: string,
): void {
  clearModBootTracking(fault.modId)
  if (disabledMods.has(fault.modId)) return
  disabledMods.add(fault.modId)
  faultsByMod.set(fault.modId, fault)
  logError('mods', event, fault.message, {
    modId: fault.modId,
    modName: fault.modName,
    version: fault.modVersion,
    target: fault.target,
    operation: fault.operation,
    step,
    cause: errMsg,
    error: errMsg,
  })
  emit()
}

export function reportModRuntimeError(
  modId: string,
  modName: string,
  modVersion: string,
  source: 'error' | 'unhandledrejection',
  error: unknown,
): void {
  const errMsg = formatThrownMessage(error, 'Unexpected runtime error')
  disableWithFault(
    {
      modId,
      modName,
      modVersion,
      target: 'runtime',
      operation: source,
      message: `${modName} hit an error (${errMsg}) and was turned off.`,
      kind: 'runtime-error',
    },
    'mod.runtime_error',
    'runtime',
    errMsg,
  )
}

export function reportModCrash(
  modId: string,
  modName: string,
  modVersion: string,
  target: TargetId,
  operation: string,
  error: unknown,
): void {
  const errMsg = formatThrownMessage(error, 'Unexpected render error')
  disableWithFault(
    {
      modId,
      modName,
      modVersion,
      target,
      operation,
      message: `${modName} crashed in ${TARGETS[target].label} (${errMsg}) and was turned off.`,
      kind: 'render-crash',
    },
    'mod.render_crash',
    'render',
    errMsg,
  )
}

function handleWindowError(event: ErrorEvent): void {
  // React dev mode dispatches a synthetic window error for render throws that ModBoundary catches.
  if (
    event.error instanceof Error &&
    event.error.stack &&
    /renderWithHooks|mountIndeterminateComponent|beginWork/.test(event.error.stack)
  ) {
    return
  }
  const attr = attributeErrorToMod({
    error: event.error,
    filename: event.filename,
    message: event.message,
  })
  if (attr) reportModRuntimeError(attr.modId, attr.modName, attr.modVersion, 'error', event.error ?? event.message)
}

function handleUnhandledRejection(event: PromiseRejectionEvent): void {
  const attr = attributeErrorToMod({
    error: event.reason,
    message: typeof event.reason === 'string' ? event.reason : undefined,
  })
  if (attr) reportModRuntimeError(attr.modId, attr.modName, attr.modVersion, 'unhandledrejection', event.reason)
}

export function installGlobalModErrorHandlers(): () => void {
  if (typeof window === 'undefined') return () => {}
  if (!globalErrorHandlersInstalled) {
    globalErrorHandlersInstalled = true
    window.addEventListener('error', handleWindowError)
    window.addEventListener('unhandledrejection', handleUnhandledRejection)
  }
  return () => {
    if (!globalErrorHandlersInstalled) return
    globalErrorHandlersInstalled = false
    window.removeEventListener('error', handleWindowError)
    window.removeEventListener('unhandledrejection', handleUnhandledRejection)
  }
}

function validateContribution(mod: ModDefinition, c: ModContribution): string | null {
  const spec = TARGETS[c.target as TargetId]
  if (!spec) return `Unknown target "${String(c.target)}". Valid targets: ${Object.keys(TARGETS).join(', ')}.`
  if (c.op === 'add' && spec.kind !== 'slot') {
    return `Target "${c.target}" is a part, not a slot. Use replace or wrap instead of add.`
  }
  if ((c.op === 'replace' || c.op === 'wrap' || c.op === 'hide') && spec.kind !== 'part') {
    return `Target "${c.target}" is a slot. Use add instead of ${c.op}.`
  }
  if (c.op === 'hide' && !spec.allowHide) return `Target "${c.target}" is required and cannot be hidden.`
  if (c.op === 'tokens') {
    if (!spec.allowTokens) return `Target "${c.target}" does not accept token overrides.`
    for (const key of Object.keys(c.tokens)) {
      if (!key.startsWith('--sx-')) return `Invalid token "${key}" in ${mod.name}. Only --sx-* tokens are allowed.`
    }
  }
  return null
}

const makeBoundEntry = <C extends ModContribution>(mod: RegisteredMod, contribution: C): BoundEntry<C> => ({
  modId: mod.def.id,
  modName: mod.def.name,
  modVersion: mod.version,
  seq: mod.seq,
  contribution,
})

function compareOrderedEntries<C extends { order?: number }>(
  a: BoundEntry<C & ModContribution>,
  b: BoundEntry<C & ModContribution>,
): number {
  return (a.contribution.order ?? 0) - (b.contribution.order ?? 0) || a.modId.localeCompare(b.modId) || a.seq - b.seq
}

function rebuildAllCaches(): void {
  const nextParts = new Map<PartTargetId, ResolvedPart<any>>()
  const nextSlots = new Map<SlotTargetId, ResolvedSlot<any>>()
  const conflicts: PartConflict[] = []

  const activeMods = safeMode
    ? []
    : [...registeredMods.values()]
        .filter(entry => !disabledMods.has(entry.def.id))
        .sort((a, b) => a.seq - b.seq)

  for (const spec of Object.values(TARGETS)) {
    if (spec.kind === 'slot') {
      const items: BoundEntry<AddContribution<any>>[] = []
      for (const mod of activeMods) {
        for (const c of mod.def.contributions) {
          if (c.op === 'add' && c.target === spec.id) items.push(makeBoundEntry(mod, c))
        }
      }
      items.sort(compareOrderedEntries)
      nextSlots.set(spec.id as SlotTargetId, Object.freeze({ items: Object.freeze(items) }))
      continue
    }

    const partId = spec.id as PartTargetId
    const exclusiveEntries: Array<
      BoundEntry<ReplaceContribution<any>> | BoundEntry<HideContribution<any>>
    > = []
    const wrappers: BoundEntry<WrapContribution<any>>[] = []
    const tokenBag: Record<string, string> = {}

    for (const mod of activeMods) {
      for (const c of mod.def.contributions) {
        if (c.target !== partId) continue
        if (c.op === 'hide') exclusiveEntries.push(makeBoundEntry(mod, c))
        else if (c.op === 'replace') exclusiveEntries.push(makeBoundEntry(mod, c))
        else if (c.op === 'wrap') wrappers.push(makeBoundEntry(mod, c))
        else if (c.op === 'tokens') {
          for (const [k, v] of Object.entries(c.tokens)) {
            if (!(k in tokenBag)) tokenBag[k] = v
          }
        }
      }
    }

    const hasHide = exclusiveEntries.some(e => e.contribution.op === 'hide')
    type RenderContender =
      | BoundEntry<ReplaceContribution<any>>
      | BoundEntry<HideContribution<any>>
      | BoundEntry<WrapContribution<any>>

    const renderPool: RenderContender[] = [...exclusiveEntries]
    if (hasHide && wrappers.length > 0) {
      const seenModIds = new Set(renderPool.map(e => e.modId))
      for (const w of wrappers) {
        if (!seenModIds.has(w.modId)) {
          seenModIds.add(w.modId)
          renderPool.push(w)
        }
      }
      renderPool.sort((a, b) => a.seq - b.seq)
    }

    let hiddenBy: { modId: string; modName: string } | null = null
    let winnerReplacement: BoundEntry<ReplaceContribution<any>> | null = null
    let activeWrappers = wrappers.slice().sort(compareOrderedEntries)
    let conflict: PartConflict | null = null

    if (renderPool.length > 0) {
      const preferred = preferredWinnerByTarget.get(partId)
      const winner = (preferred ? renderPool.find(r => r.modId === preferred) : null) ?? renderPool[0]!
      const winnerOp = winner.contribution.op

      if (winnerOp === 'hide') {
        hiddenBy = { modId: winner.modId, modName: winner.modName }
        activeWrappers = []
      } else if (winnerOp === 'replace') {
        winnerReplacement = winner as BoundEntry<ReplaceContribution<any>>
      } else {
        winnerReplacement =
          (exclusiveEntries.find(e => e.contribution.op === 'replace') as
            | BoundEntry<ReplaceContribution<any>>
            | undefined) ?? null
      }

      if (renderPool.length > 1) {
        const contenders: ConflictContender[] = renderPool.map(r => ({
          modId: r.modId,
          modName: r.modName,
          op: r.contribution.op,
        }))
        conflict = Object.freeze({
          target: partId,
          targetLabel: spec.label,
          winnerId: winner.modId,
          winnerName: winner.modName,
          winnerOp,
          contenders: Object.freeze(contenders),
        })
        conflicts.push(conflict)
        const key = `${partId}:${winner.modId}:${contenders.map(c => c.modId).join(',')}`
        if (!loggedConflicts.has(key)) {
          loggedConflicts.add(key)
          logWarn('mods', 'mod.part_conflict', `Multiple mods change "${spec.label}". Showing "${winner.modName}".`, {
            modId: winner.modId,
            modName: winner.modName,
            version: winner.modVersion,
            target: partId,
            step: 'resolve',
            cause: 'conflicting_part_contributions',
            winner: winner.modId,
            contenders: contenders.map(c => c.modId),
          })
        }
      }
    }

    nextParts.set(
      partId,
      Object.freeze({
        hiddenBy,
        replacement: winnerReplacement,
        wrappers: Object.freeze(activeWrappers),
        tokens: Object.freeze(tokenBag),
        conflict,
      }),
    )
  }

  partCache = nextParts
  slotCache = nextSlots
  statusSnapshot = Object.freeze({
    safeMode,
    faults: Object.freeze([...faultsByMod.values()]),
    conflicts: Object.freeze(conflicts),
    disabledModIds: Object.freeze([...disabledMods]),
  })
}

rebuildAllCaches()

export function registerMod(def: ModDefinition): () => void {
  const version = def.version ?? '0.1.0'
  for (const c of def.contributions) {
    const err = validateContribution(def, c)
    if (err) {
      disabledMods.add(def.id)
      const target: TargetId | 'boot' = c.target in TARGETS ? (c.target as TargetId) : 'boot'
      faultsByMod.set(def.id, {
        modId: def.id,
        modName: def.name,
        modVersion: version,
        target,
        operation: c.op,
        message: err,
        kind: 'invalid-contribution',
      })
      logError('mods', 'mod.invalid_contribution', err, {
        modId: def.id,
        modName: def.name,
        version,
        target: String(c.target),
        step: 'register',
        cause: err,
      })
      emit()
      return () => unregisterMod(def.id)
    }
  }

  const quarantined = readQuarantine()[def.id]
  if (quarantined) {
    recordHangFault(def.id, quarantined.name, quarantined.version, quarantined.target, 'render')
  }

  regSeq += 1
  const entry: RegisteredMod = { def, version, seq: regSeq }
  registeredMods.set(def.id, entry)
  logInfo('mods', 'mod.registered', `Registered mod "${def.name}".`, {
    modId: def.id,
    modName: def.name,
    version,
    step: 'register',
    targets: def.contributions.map(c => `${c.op}:${c.target}`),
  })
  emit()

  let active = true
  return () => {
    if (!active) return
    active = false
    if (registeredMods.get(def.id) === entry) unregisterMod(def.id)
  }
}

export function unregisterMod(modId: string): void {
  registeredMods.delete(modId)
  clearModBootTracking(modId)
  if (!(modId in readQuarantine())) {
    disabledMods.delete(modId)
    faultsByMod.delete(modId)
  }
  emit()
}

export function reportWrapDroppedChildren(
  modId: string,
  modName: string,
  modVersion: string,
  target: PartTargetId,
): void {
  const key = `${modId}:${target}`
  if (loggedDroppedWrapChildren.has(key)) return
  loggedDroppedWrapChildren.add(key)
  logWarn('mods', 'mod.wrap_dropped_children', `${modName} wrapped "${TARGETS[target].label}" without rendering its children.`, {
    modId,
    modName,
    version: modVersion,
    target,
    step: 'render',
    cause: 'wrap_omitted_children',
  })
}

export function reportModLoadFailure(input: {
  modId: string
  modName: string
  modVersion: string
  kind: 'load-error' | 'dependency-error'
  message: string
  nextStep?: string
  cause: string
  step: string
  details?: Record<string, unknown>
}): void {
  clearModBootTracking(input.modId)
  disabledMods.add(input.modId)
  faultsByMod.set(input.modId, {
    modId: input.modId,
    modName: input.modName,
    modVersion: input.modVersion,
    target: 'boot',
    operation: input.step,
    message: input.message,
    ...(input.nextStep ? { nextStep: input.nextStep } : {}),
    kind: input.kind,
  })
  const event = input.kind === 'dependency-error' ? 'extension.dependency_error' : 'extension.load_error'
  logError('extensions', event, input.message, {
    extensionId: input.modId,
    modId: input.modId,
    name: input.modName,
    version: input.modVersion,
    step: input.step,
    cause: input.cause,
    ...(input.nextStep ? { nextStep: input.nextStep } : {}),
    ...(input.details ?? {}),
  })
  emit()
}

export function isModQuarantined(modId: string): boolean {
  return modId in readQuarantine()
}

export function dismissModFault(modId: string): void {
  faultsByMod.delete(modId)
  emit()
}

export function reenableMod(modId: string): void {
  disabledMods.delete(modId)
  faultsByMod.delete(modId)
  const q = readQuarantine()
  if (modId in q) {
    delete q[modId]
    writeQuarantine(q)
  }
  emit()
}

export function selectPartWinner(target: PartTargetId, modId: string): void {
  preferredWinnerByTarget.set(target, modId)
  emit()
}

export const getResolvedPart = <T extends PartTargetId>(target: T): ResolvedPart<T> =>
  partCache.get(target) as ResolvedPart<T>

export const getResolvedSlot = <T extends SlotTargetId>(target: T): ResolvedSlot<T> =>
  slotCache.get(target) as ResolvedSlot<T>

export const getModSystemSnapshot = (): ModSystemSnapshot => statusSnapshot

export function subscribeMods(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function resetPartsRegistry(): void {
  registeredMods.clear()
  disabledMods.clear()
  faultsByMod.clear()
  preferredWinnerByTarget.clear()
  loggedConflicts.clear()
  loggedDroppedWrapChildren.clear()
  regSeq = 0
  safeMode = false
  writeSafeModeLatch(false)
  clearStabilityTimer()
  inflightStack = []
  pendingStabilityByMod.clear()
  lastPersistedBootPayload = null
  tryStorage(getLocal, s => s.removeItem(MOD_INFLIGHT_STORAGE_KEY), undefined)
  emit()
}
