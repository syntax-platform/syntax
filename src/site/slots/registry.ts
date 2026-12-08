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
  /** Optional bundle/module URL used for runtime error stack attribution. */
  sourceUrl?: string
  /** Core contributions stay active in safe mode and are never quarantined as external mods. */
  core?: boolean
  contributions: readonly ModContribution[]
}

export function add<T extends SlotTargetId>(
  target: T,
  render: ComponentType<TargetModels[T]>,
  opts?: { order?: number },
): AddContribution<T> {
  return { op: 'add', target, render, order: opts?.order }
}

export function replace<T extends PartTargetId>(
  target: T,
  render: ComponentType<TargetModels[T]>,
): ReplaceContribution<T> {
  return { op: 'replace', target, render }
}

export function wrap<T extends PartTargetId>(
  target: T,
  render: ComponentType<{ model: TargetModels[T]; children: ReactNode }>,
  opts?: { order?: number },
): WrapContribution<T> {
  return { op: 'wrap', target, render, order: opts?.order }
}

export function hide<T extends HideableTargetId>(target: T): HideContribution<T> {
  return { op: 'hide', target }
}

export function tokens<T extends TokenTargetId>(
  target: T,
  tokenMap: TokenMap,
): TokensContribution<T> {
  return { op: 'tokens', target, tokens: tokenMap }
}

export function defineMod(def: ModDefinition): ModDefinition {
  return def
}

export interface ModFault {
  modId: string
  modName: string
  modVersion: string
  target: TargetId | 'boot' | 'runtime'
  operation: string
  message: string
  kind: 'render-crash' | 'runtime-error' | 'hang-recovery' | 'invalid-contribution'
}

export interface ConflictContender {
  modId: string
  modName: string
  op: 'replace' | 'hide' | 'wrap' | 'tokens'
}

export interface PartConflict {
  target: PartTargetId
  targetLabel: string
  winnerId: string
  winnerName: string
  contenders: readonly ConflictContender[]
  reason: 'override' | 'tokens'
}

export type ReplacementConflict = PartConflict

export interface BoundEntry<C extends ModContribution = ModContribution> {
  modId: string
  modName: string
  modVersion: string
  core: boolean
  seq: number
  contribution: C
}

export interface ResolvedPart<T extends PartTargetId = PartTargetId> {
  hiddenBy: { modId: string; modName: string } | null
  replacement: BoundEntry<ReplaceContribution<T>> | null
  wrappers: readonly BoundEntry<WrapContribution<T>>[]
  tokens: Readonly<Record<string, string>>
  conflict: PartConflict | null
  tokenConflict: PartConflict | null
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

interface InflightBootFrame {
  frameId: number
  modId: string
  modName: string
  modVersion: string
  target: TargetId
}

interface PendingStabilityRecord {
  modId: string
  modName: string
  modVersion: string
  target: TargetId
}

interface PersistedBootMark {
  version: 2
  inflight: InflightBootFrame[]
  pendingStability: PendingStabilityRecord[]
  armedAt: number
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
const preferredTokenWinnerByTarget = new Map<PartTargetId, string>()
const loggedConflicts = new Set<string>()
const loggedDroppedWrapChildren = new Set<string>()
const listeners = new Set<() => void>()

let regSeq = 0
let safeMode = false
let nextFrameId = 0
let inflightStack: InflightBootFrame[] = []
const pendingStabilityByMod = new Map<string, PendingStabilityRecord>()
let stabilityTimer: ReturnType<typeof setTimeout> | null = null
let stabilityHeartbeatMs = STABILITY_HEARTBEAT_MS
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

function readSafeModeLatch(): boolean {
  if (typeof sessionStorage === 'undefined') return false
  try {
    return sessionStorage.getItem(MOD_SAFE_MODE_STORAGE_KEY) === '1'
  } catch {
    return false
  }
}

function writeSafeModeLatch(active: boolean): void {
  if (typeof sessionStorage === 'undefined') return
  try {
    if (active) {
      sessionStorage.setItem(MOD_SAFE_MODE_STORAGE_KEY, '1')
    } else {
      sessionStorage.removeItem(MOD_SAFE_MODE_STORAGE_KEY)
    }
  } catch {
    // Ignore storage limits in private browsing modes.
  }
}

function readQuarantine(): Record<string, QuarantinedRecord> {
  if (typeof localStorage === 'undefined') return {}
  try {
    const raw = localStorage.getItem(MOD_QUARANTINE_STORAGE_KEY)
    if (!raw) return {}
    const parsed = JSON.parse(raw) as Record<string, QuarantinedRecord | string>
    const result: Record<string, QuarantinedRecord> = {}
    for (const [id, value] of Object.entries(parsed)) {
      if (typeof value === 'string') {
        result[id] = { name: value, version: '0.0.0', target: 'boot' }
      } else if (value && typeof value.name === 'string') {
        result[id] = {
          name: value.name,
          version: typeof value.version === 'string' ? value.version : '0.0.0',
          target: value.target ?? 'boot',
        }
      }
    }
    return result
  } catch {
    return {}
  }
}

function writeQuarantine(next: Record<string, QuarantinedRecord>): void {
  if (typeof localStorage === 'undefined') return
  try {
    if (Object.keys(next).length === 0) {
      localStorage.removeItem(MOD_QUARANTINE_STORAGE_KEY)
    } else {
      localStorage.setItem(MOD_QUARANTINE_STORAGE_KEY, JSON.stringify(next))
    }
  } catch {
    // Ignore storage limits in private browsing modes.
  }
}

function persistBootMark(): void {
  if (typeof localStorage === 'undefined') return
  try {
    if (inflightStack.length === 0 && pendingStabilityByMod.size === 0) {
      localStorage.removeItem(MOD_INFLIGHT_STORAGE_KEY)
      return
    }
    const payload: PersistedBootMark = {
      version: 2,
      inflight: inflightStack.slice(),
      pendingStability: [...pendingStabilityByMod.values()],
      armedAt: Date.now(),
    }
    localStorage.setItem(MOD_INFLIGHT_STORAGE_KEY, JSON.stringify(payload))
  } catch {
    // Ignore storage limits.
  }
}

function clearStabilityTimer(): void {
  if (stabilityTimer !== null) {
    clearTimeout(stabilityTimer)
    stabilityTimer = null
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
  }, stabilityHeartbeatMs)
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
  if (qIdx >= 0 && hasSafeFlag(hash.slice(qIdx + 1))) return true
  return false
}

function stripSafeParamFromQuery(query: string): string {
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
    const nextSearch = stripSafeParamFromQuery(window.location.search)
    let nextHash = window.location.hash
    const qIdx = nextHash.indexOf('?')
    if (qIdx >= 0) {
      const hashPath = nextHash.slice(0, qIdx)
      const hashQuery = stripSafeParamFromQuery(nextHash.slice(qIdx + 1))
      nextHash = `${hashPath}${hashQuery}`
    }
    const nextUrl = `${window.location.pathname}${nextSearch}${nextHash}`
    window.history.replaceState(null, '', nextUrl)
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
  disabledMods.add(record.modId)
  faultsByMod.set(record.modId, {
    modId: record.modId,
    modName: record.modName,
    modVersion,
    target,
    operation: cause === 'inflight_boot_stack' ? 'render' : 'post-mount',
    message: `${record.modName} froze the page and was turned off.`,
    kind: 'hang-recovery',
  })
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
  const latchedSafe = readSafeModeLatch()
  safeMode = urlSafe || latchedSafe

  if (urlSafe) {
    writeSafeModeLatch(true)
  }

  if (safeMode) {
    logInfo('mods', 'mod.safe_mode', 'Started without extensions (safe mode).', {
      step: 'boot',
      cause: urlSafe ? 'safe_url_flag' : 'safe_session_latch',
    })
  }

  if (typeof localStorage !== 'undefined') {
    try {
      const stuck = localStorage.getItem(MOD_INFLIGHT_STORAGE_KEY)
      if (stuck) {
        localStorage.removeItem(MOD_INFLIGHT_STORAGE_KEY)
        const parsed = JSON.parse(stuck) as
          | Partial<PersistedBootMark>
          | Partial<PendingStabilityRecord>

        if ('version' in parsed && parsed.version === 2) {
          const inflight = Array.isArray(parsed.inflight) ? parsed.inflight : []
          const pending = Array.isArray(parsed.pendingStability) ? parsed.pendingStability : []
          if (inflight.length > 0) {
            // Top of the in-flight stack is the exact mod that hung during render or effect.
            const top = inflight[inflight.length - 1]
            if (top?.modId && top?.modName) {
              quarantineStuckRecord(top, 'inflight_boot_stack')
            }
          } else if (pending.length > 0) {
            // Main thread froze during the 3-second stability window (for example a post-mount timer).
            for (const rec of pending) {
              if (rec?.modId && rec?.modName) {
                quarantineStuckRecord(rec, 'stability_heartbeat_missed')
              }
            }
          }
        } else if ('modId' in parsed && parsed.modId && parsed.modName) {
          quarantineStuckRecord(
            {
              modId: parsed.modId,
              modName: parsed.modName,
              modVersion: parsed.modVersion,
              target: parsed.target,
            },
            'inflight_boot_stack',
          )
        }
      }

      const q = readQuarantine()
      for (const [modId, record] of Object.entries(q)) {
        disabledMods.add(modId)
        if (!faultsByMod.has(modId)) {
          faultsByMod.set(modId, {
            modId,
            modName: record.name,
            modVersion: record.version,
            target: record.target,
            operation: 'render',
            message: `${record.name} froze the page and was turned off.`,
            kind: 'hang-recovery',
          })
        }
      }
    } catch {
      // Ignore malformed storage values.
    }
  }

  clearStabilityTimer()
  inflightStack = []
  pendingStabilityByMod.clear()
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

export function getInflightModStack(): readonly InflightBootFrame[] {
  return inflightStack.slice()
}

export function setStabilityHeartbeatMsForTest(ms: number): void {
  stabilityHeartbeatMs = ms
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

export function attributeErrorToMod(input: {
  error?: unknown
  filename?: string
  message?: string
}): ModAttribution | null {
  const stack = input.error instanceof Error ? (input.error.stack ?? '') : ''
  const msg =
    input.message ??
    (input.error instanceof Error
      ? input.error.message
      : typeof input.error === 'string'
        ? input.error
        : '')
  const file = input.filename ?? ''
  const combined = `${file}\n${stack}\n${msg}`

  const urlMatch = combined.match(/\/(?:ext|mods)\/([a-zA-Z0-9._-]+)\//)
  if (urlMatch?.[1]) {
    const reg = registeredMods.get(urlMatch[1])
    if (reg && !reg.def.core) {
      return { modId: reg.def.id, modName: reg.def.name, modVersion: reg.version }
    }
  }

  const tagMatch = combined.match(/\[mod:([a-zA-Z0-9._-]+)\]/)
  if (tagMatch?.[1]) {
    const reg = registeredMods.get(tagMatch[1])
    if (reg && !reg.def.core) {
      return { modId: reg.def.id, modName: reg.def.name, modVersion: reg.version }
    }
  }

  for (const reg of registeredMods.values()) {
    if (reg.def.core) continue
    if (reg.def.sourceUrl && (file.includes(reg.def.sourceUrl) || stack.includes(reg.def.sourceUrl))) {
      return { modId: reg.def.id, modName: reg.def.name, modVersion: reg.version }
    }
  }

  for (const reg of registeredMods.values()) {
    if (reg.def.core) continue
    const idPattern = new RegExp(`(?:^|[/(:\\s])${escapeRegExp(reg.def.id)}(?:[/):\\s]|$)`)
    if (idPattern.test(file) || idPattern.test(stack)) {
      return { modId: reg.def.id, modName: reg.def.name, modVersion: reg.version }
    }
  }

  return null
}

export function reportModRuntimeError(
  modId: string,
  modName: string,
  modVersion: string,
  source: 'error' | 'unhandledrejection',
  error: unknown,
): void {
  if (disabledMods.has(modId)) return
  disabledMods.add(modId)
  const errMsg =
    error instanceof Error
      ? error.message
      : typeof error === 'string' && error.trim()
        ? error
        : 'Unexpected runtime error'
  const fault: ModFault = {
    modId,
    modName,
    modVersion,
    target: 'runtime',
    operation: source,
    message: `${modName} hit an error (${errMsg}) and was turned off.`,
    kind: 'runtime-error',
  }
  faultsByMod.set(modId, fault)
  logError('mods', 'mod.runtime_error', fault.message, {
    modId,
    modName,
    version: modVersion,
    target: 'runtime',
    operation: source,
    step: 'runtime',
    cause: errMsg,
    error: errMsg,
  })
  emit()
}

function handleWindowError(event: ErrorEvent): void {
  const attribution = attributeErrorToMod({
    error: event.error,
    filename: event.filename,
    message: event.message,
  })
  if (!attribution) return
  reportModRuntimeError(
    attribution.modId,
    attribution.modName,
    attribution.modVersion,
    'error',
    event.error ?? event.message,
  )
}

function handleUnhandledRejection(event: PromiseRejectionEvent): void {
  const attribution = attributeErrorToMod({
    error: event.reason,
    message: typeof event.reason === 'string' ? event.reason : undefined,
  })
  if (!attribution) return
  reportModRuntimeError(
    attribution.modId,
    attribution.modName,
    attribution.modVersion,
    'unhandledrejection',
    event.reason,
  )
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
  if (!spec) {
    return `Unknown target "${String(c.target)}". Valid targets: ${Object.keys(TARGETS).join(', ')}.`
  }
  if (c.op === 'add' && spec.kind !== 'slot') {
    return `Target "${c.target}" is a part, not a slot. Use replace or wrap instead of add.`
  }
  if ((c.op === 'replace' || c.op === 'wrap' || c.op === 'hide') && spec.kind !== 'part') {
    return `Target "${c.target}" is a slot. Use add instead of ${c.op}.`
  }
  if (c.op === 'hide' && !spec.allowHide) {
    return `Target "${c.target}" is required and cannot be hidden.`
  }
  if (c.op === 'tokens') {
    if (!spec.allowTokens) {
      return `Target "${c.target}" does not accept token overrides.`
    }
    for (const key of Object.keys(c.tokens)) {
      if (!key.startsWith('--sx-')) {
        return `Invalid token "${key}" in ${mod.name}. Only --sx-* tokens are allowed.`
      }
    }
  }
  return null
}

function compareOrderedEntries<C extends { order?: number }>(
  a: BoundEntry<C & ModContribution>,
  b: BoundEntry<C & ModContribution>,
): number {
  const orderDiff = (a.contribution.order ?? 0) - (b.contribution.order ?? 0)
  if (orderDiff !== 0) return orderDiff
  const idDiff = a.modId.localeCompare(b.modId)
  if (idDiff !== 0) return idDiff
  return a.seq - b.seq
}

function logConflictOnce(conflict: PartConflict, version: string, cause: string): void {
  const key = `${conflict.reason}:${conflict.target}:${conflict.winnerId}:${conflict.contenders.map(c => c.modId).join(',')}`
  if (loggedConflicts.has(key)) return
  loggedConflicts.add(key)
  logWarn(
    'mods',
    'mod.part_conflict',
    `Multiple mods change "${conflict.targetLabel}". Showing "${conflict.winnerName}".`,
    {
      modId: conflict.winnerId,
      modName: conflict.winnerName,
      version,
      target: conflict.target,
      step: 'resolve',
      cause,
      reason: conflict.reason,
      winner: conflict.winnerId,
      contenders: conflict.contenders.map(c => c.modId),
    },
  )
}

function rebuildAllCaches(): void {
  const nextParts = new Map<PartTargetId, ResolvedPart<any>>()
  const nextSlots = new Map<SlotTargetId, ResolvedSlot<any>>()
  const conflicts: PartConflict[] = []

  const activeMods = [...registeredMods.values()]
    .filter(entry => {
      if (entry.def.core) return true
      if (safeMode) return false
      return !disabledMods.has(entry.def.id)
    })
    .sort((a, b) => a.seq - b.seq)

  for (const spec of Object.values(TARGETS)) {
    if (spec.kind === 'slot') {
      const items: BoundEntry<AddContribution<any>>[] = []
      for (const { def, version, seq } of activeMods) {
        for (const c of def.contributions) {
          if (c.op === 'add' && c.target === spec.id) {
            items.push({
              modId: def.id,
              modName: def.name,
              modVersion: version,
              core: Boolean(def.core),
              seq,
              contribution: c,
            })
          }
        }
      }
      items.sort(compareOrderedEntries)
      nextSlots.set(spec.id as SlotTargetId, Object.freeze({ items: Object.freeze(items) }))
    } else {
      const partId = spec.id as PartTargetId
      const exclusiveEntries: Array<
        BoundEntry<ReplaceContribution<any>> | BoundEntry<HideContribution<any>>
      > = []
      const wrappers: BoundEntry<WrapContribution<any>>[] = []
      const tokenEntries: BoundEntry<TokensContribution<any>>[] = []

      for (const { def, version, seq } of activeMods) {
        for (const c of def.contributions) {
          if (c.target !== partId) continue
          if (c.op === 'hide') {
            exclusiveEntries.push({
              modId: def.id,
              modName: def.name,
              modVersion: version,
              core: Boolean(def.core),
              seq,
              contribution: c,
            })
          } else if (c.op === 'replace') {
            exclusiveEntries.push({
              modId: def.id,
              modName: def.name,
              modVersion: version,
              core: Boolean(def.core),
              seq,
              contribution: c,
            })
          } else if (c.op === 'wrap') {
            wrappers.push({
              modId: def.id,
              modName: def.name,
              modVersion: version,
              core: Boolean(def.core),
              seq,
              contribution: c,
            })
          } else if (c.op === 'tokens') {
            tokenEntries.push({
              modId: def.id,
              modName: def.name,
              modVersion: version,
              core: Boolean(def.core),
              seq,
              contribution: c,
            })
          }
        }
      }

      const hasHide = exclusiveEntries.some(e => e.contribution.op === 'hide')

      // Unified conflict rule across replace, hide, and wrap:
      // 1) replace and hide compete in one exclusive contender pool (first-registered wins).
      // 2) If any mod hides the part while another wraps it, wrappers join the same pool so
      //    hide cannot silently drop a wrapper without a visible conflict and live switch.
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
      let activeWrappers: BoundEntry<WrapContribution<any>>[] = wrappers.slice().sort(compareOrderedEntries)
      let conflict: PartConflict | null = null

      if (renderPool.length > 0) {
        const preferred = preferredWinnerByTarget.get(partId)
        const winner = (preferred ? renderPool.find(r => r.modId === preferred) : null) ?? renderPool[0]!

        if (winner.contribution.op === 'hide') {
          hiddenBy = { modId: winner.modId, modName: winner.modName }
          winnerReplacement = null
          activeWrappers = []
        } else if (winner.contribution.op === 'replace') {
          winnerReplacement = winner as BoundEntry<ReplaceContribution<any>>
        } else {
          // A wrapper won over a competing hide: keep default (or first replace if any) visible and wrapped.
          winnerReplacement =
            (exclusiveEntries.find(
              e => e.contribution.op === 'replace',
            ) as BoundEntry<ReplaceContribution<any>> | undefined) ?? null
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
            contenders: Object.freeze(contenders),
            reason: 'override',
          })
          conflicts.push(conflict)
          logConflictOnce(conflict, winner.modVersion, 'conflicting_part_contributions')
        }
      }

      // Token overrides follow the exact same first-registered-wins conflict rule per --sx-* key.
      const tokenBag: Record<string, string> = {}
      const preferredTokenWinner = preferredTokenWinnerByTarget.get(partId)
      const orderedTokenEntries = preferredTokenWinner
        ? [
            ...tokenEntries.filter(e => e.modId === preferredTokenWinner),
            ...tokenEntries.filter(e => e.modId !== preferredTokenWinner),
          ]
        : tokenEntries

      const tokenOwnersByKey = new Map<string, BoundEntry<TokensContribution<any>>[]>()
      for (const entry of orderedTokenEntries) {
        for (const [key, value] of Object.entries(entry.contribution.tokens)) {
          if (!(key in tokenBag)) {
            tokenBag[key] = value
          }
          const list = tokenOwnersByKey.get(key) ?? []
          list.push(entry)
          tokenOwnersByKey.set(key, list)
        }
      }

      let tokenConflict: PartConflict | null = null
      const collidingTokenMods = new Map<string, BoundEntry<TokensContribution<any>>>()
      for (const owners of tokenOwnersByKey.values()) {
        if (owners.length > 1) {
          for (const owner of owners) {
            if (!collidingTokenMods.has(owner.modId)) {
              collidingTokenMods.set(owner.modId, owner)
            }
          }
        }
      }
      if (collidingTokenMods.size > 1) {
        const list = [...collidingTokenMods.values()]
        const winner = list[0]!
        const contenders: ConflictContender[] = list.map(entry => ({
          modId: entry.modId,
          modName: entry.modName,
          op: 'tokens',
        }))
        tokenConflict = Object.freeze({
          target: partId,
          targetLabel: spec.label,
          winnerId: winner.modId,
          winnerName: winner.modName,
          contenders: Object.freeze(contenders),
          reason: 'tokens',
        })
        conflicts.push(tokenConflict)
        logConflictOnce(tokenConflict, winner.modVersion, 'conflicting_token_keys')
      }

      nextParts.set(
        partId,
        Object.freeze({
          hiddenBy,
          replacement: winnerReplacement,
          wrappers: Object.freeze(activeWrappers),
          tokens: Object.freeze(tokenBag),
          conflict,
          tokenConflict,
        }),
      )
    }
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
    disabledMods.add(def.id)
    if (!faultsByMod.has(def.id)) {
      faultsByMod.set(def.id, {
        modId: def.id,
        modName: quarantined.name,
        modVersion: quarantined.version,
        target: quarantined.target,
        operation: 'render',
        message: `${quarantined.name} froze the page and was turned off.`,
        kind: 'hang-recovery',
      })
    }
  }

  regSeq += 1
  const entry: RegisteredMod = { def, version, seq: regSeq }
  registeredMods.set(def.id, entry)
  if (!def.core) {
    logInfo('mods', 'mod.registered', `Registered mod "${def.name}".`, {
      modId: def.id,
      modName: def.name,
      version,
      step: 'register',
      targets: def.contributions.map(c => `${c.op}:${c.target}`),
    })
  }
  emit()

  let active = true
  return () => {
    if (!active) return
    active = false
    const current = registeredMods.get(def.id)
    if (current === entry) {
      unregisterMod(def.id)
    }
  }
}

export function unregisterMod(modId: string): void {
  registeredMods.delete(modId)
  // Keep quarantined mods disabled and visible across unmount/remount until explicitly re-enabled.
  if (!(modId in readQuarantine())) {
    disabledMods.delete(modId)
    faultsByMod.delete(modId)
  }
  emit()
}

export function reportModCrash(
  modId: string,
  modName: string,
  modVersion: string,
  target: TargetId,
  operation: string,
  error: Error,
): void {
  if (disabledMods.has(modId)) return
  disabledMods.add(modId)
  const fault: ModFault = {
    modId,
    modName,
    modVersion,
    target,
    operation,
    message: `${modName} crashed in ${TARGETS[target].label} (${error.message}) and was turned off.`,
    kind: 'render-crash',
  }
  faultsByMod.set(modId, fault)
  logError('mods', 'mod.render_crash', fault.message, {
    modId,
    modName,
    version: modVersion,
    target,
    operation,
    step: 'render',
    cause: error.message,
    error: error.message,
  })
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
  logWarn(
    'mods',
    'mod.wrap_dropped_children',
    `${modName} wrapped "${TARGETS[target].label}" without rendering its children.`,
    {
      modId,
      modName,
      version: modVersion,
      target,
      step: 'render',
      cause: 'wrap_omitted_children',
    },
  )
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

export function selectPartWinner(
  target: PartTargetId,
  modId: string,
  reason: 'override' | 'tokens' = 'override',
): void {
  if (reason === 'tokens') {
    preferredTokenWinnerByTarget.set(target, modId)
  } else {
    preferredWinnerByTarget.set(target, modId)
  }
  emit()
}

export const selectReplacementWinner = selectPartWinner

export function getResolvedPart<T extends PartTargetId>(target: T): ResolvedPart<T> {
  return partCache.get(target) as ResolvedPart<T>
}

export function getResolvedSlot<T extends SlotTargetId>(target: T): ResolvedSlot<T> {
  return slotCache.get(target) as ResolvedSlot<T>
}

export function getModSystemSnapshot(): ModSystemSnapshot {
  return statusSnapshot
}

export function subscribeMods(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function isModRegistered(modId: string): boolean {
  return registeredMods.has(modId)
}

export function resetPartsRegistry(opts?: { includeCore?: boolean }): void {
  if (opts?.includeCore) {
    registeredMods.clear()
  } else {
    for (const [id, entry] of registeredMods.entries()) {
      if (!entry.def.core) {
        registeredMods.delete(id)
      }
    }
  }
  disabledMods.clear()
  faultsByMod.clear()
  preferredWinnerByTarget.clear()
  preferredTokenWinnerByTarget.clear()
  loggedConflicts.clear()
  loggedDroppedWrapChildren.clear()
  regSeq = registeredMods.size
  safeMode = false
  writeSafeModeLatch(false)
  clearStabilityTimer()
  stabilityHeartbeatMs = STABILITY_HEARTBEAT_MS
  inflightStack = []
  pendingStabilityByMod.clear()
  if (typeof localStorage !== 'undefined') {
    try {
      localStorage.removeItem(MOD_INFLIGHT_STORAGE_KEY)
    } catch {
      // Ignore storage limits.
    }
  }
  emit()
}
