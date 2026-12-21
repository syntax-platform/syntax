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
  target: TargetId | 'boot'
  operation: string
  message: string
  kind: 'render-crash' | 'hang-recovery' | 'invalid-contribution'
}

export interface ReplacementConflict {
  target: PartTargetId
  targetLabel: string
  winnerId: string
  winnerName: string
  contenders: ReadonlyArray<{ modId: string; modName: string }>
}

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
  conflict: ReplacementConflict | null
}

export interface ResolvedSlot<T extends SlotTargetId = SlotTargetId> {
  items: readonly BoundEntry<AddContribution<T>>[]
}

export interface ModSystemSnapshot {
  safeMode: boolean
  faults: readonly ModFault[]
  conflicts: readonly ReplacementConflict[]
  disabledModIds: readonly string[]
}

export const MOD_INFLIGHT_STORAGE_KEY = 'syntax.mods.inflight.v1'
export const MOD_QUARANTINE_STORAGE_KEY = 'syntax.mods.quarantine.v1'

interface InflightBootMark {
  modId: string
  modName: string
  modVersion: string
  target: TargetId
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
const listeners = new Set<() => void>()

let regSeq = 0
let safeMode = false
let lastInflightModId: string | null = null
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

export function initPartsBootGuard(urlOverride?: { search?: string; hash?: string }): void {
  const search = urlOverride?.search ?? (typeof window !== 'undefined' ? window.location.search : '')
  const hash = urlOverride?.hash ?? (typeof window !== 'undefined' ? window.location.hash : '')

  safeMode = isSafeModeUrl(search, hash)
  if (safeMode) {
    logInfo('mods', 'mod.safe_mode', 'Started without extensions (safe mode).', {
      step: 'boot',
      cause: 'safe_url_flag',
    })
  }

  if (typeof localStorage !== 'undefined') {
    try {
      const stuck = localStorage.getItem(MOD_INFLIGHT_STORAGE_KEY)
      if (stuck) {
        localStorage.removeItem(MOD_INFLIGHT_STORAGE_KEY)
        const parsed = JSON.parse(stuck) as Partial<InflightBootMark>
        if (parsed.modId && parsed.modName) {
          const modVersion = parsed.modVersion ?? '0.0.0'
          const target: TargetId | 'boot' =
            parsed.target && parsed.target in TARGETS ? parsed.target : 'boot'
          const q = readQuarantine()
          q[parsed.modId] = { name: parsed.modName, version: modVersion, target }
          writeQuarantine(q)
          disabledMods.add(parsed.modId)
          faultsByMod.set(parsed.modId, {
            modId: parsed.modId,
            modName: parsed.modName,
            modVersion,
            target,
            operation: 'render',
            message: `${parsed.modName} froze the page and was turned off.`,
            kind: 'hang-recovery',
          })
          logError(
            'mods',
            'mod.hang_recovered',
            `${parsed.modName} froze the page and was turned off.`,
            {
              modId: parsed.modId,
              modName: parsed.modName,
              version: modVersion,
              target,
              step: 'boot',
              cause: 'inflight_boot_mark',
            },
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

  lastInflightModId = null
  emit()
}

export function markModInflight(
  modId: string,
  modName: string,
  modVersion: string,
  target: TargetId,
): void {
  if (lastInflightModId === modId) return
  lastInflightModId = modId
  if (typeof localStorage === 'undefined') return
  try {
    const payload: InflightBootMark = { modId, modName, modVersion, target }
    localStorage.setItem(MOD_INFLIGHT_STORAGE_KEY, JSON.stringify(payload))
  } catch {
    // Ignore storage limits.
  }
}

export function clearModInflight(): void {
  if (lastInflightModId === null) return
  lastInflightModId = null
  if (typeof localStorage === 'undefined') return
  try {
    localStorage.removeItem(MOD_INFLIGHT_STORAGE_KEY)
  } catch {
    // Ignore storage limits.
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

function rebuildAllCaches(): void {
  const nextParts = new Map<PartTargetId, ResolvedPart<any>>()
  const nextSlots = new Map<SlotTargetId, ResolvedSlot<any>>()
  const conflicts: ReplacementConflict[] = []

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
      const replacements: BoundEntry<ReplaceContribution<any>>[] = []
      const wrappers: BoundEntry<WrapContribution<any>>[] = []
      let hiddenBy: { modId: string; modName: string } | null = null
      const tokenBag: Record<string, string> = {}

      for (const { def, version, seq } of activeMods) {
        for (const c of def.contributions) {
          if (c.target !== partId) continue
          if (c.op === 'hide' && !hiddenBy) {
            hiddenBy = { modId: def.id, modName: def.name }
          } else if (c.op === 'replace') {
            replacements.push({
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
            Object.assign(tokenBag, c.tokens)
          }
        }
      }

      wrappers.sort(compareOrderedEntries)

      let winner: BoundEntry<ReplaceContribution<any>> | null = null
      let conflict: ReplacementConflict | null = null

      if (replacements.length > 0) {
        const preferred = preferredWinnerByTarget.get(partId)
        winner =
          (preferred ? replacements.find(r => r.modId === preferred) : null) ?? replacements[0]!
        if (replacements.length > 1) {
          const contenders = replacements.map(r => ({ modId: r.modId, modName: r.modName }))
          conflict = Object.freeze({
            target: partId,
            targetLabel: spec.label,
            winnerId: winner.modId,
            winnerName: winner.modName,
            contenders: Object.freeze(contenders),
          })
          conflicts.push(conflict)
          const key = `${partId}:${winner.modId}:${contenders.map(c => c.modId).join(',')}`
          if (!loggedConflicts.has(key)) {
            loggedConflicts.add(key)
            logWarn(
              'mods',
              'mod.replacement_conflict',
              `Multiple mods replace "${spec.label}". Showing "${winner.modName}".`,
              {
                modId: winner.modId,
                modName: winner.modName,
                version: winner.modVersion,
                target: partId,
                step: 'resolve',
                cause: 'multiple_replacements',
                winner: winner.modId,
                contenders: contenders.map(c => c.modId),
              },
            )
          }
        }
      }

      nextParts.set(
        partId,
        Object.freeze({
          hiddenBy,
          replacement: winner,
          wrappers: Object.freeze(wrappers),
          tokens: Object.freeze(tokenBag),
          conflict,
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
  disabledMods.delete(modId)
  faultsByMod.delete(modId)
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

export function selectReplacementWinner(target: PartTargetId, modId: string): void {
  preferredWinnerByTarget.set(target, modId)
  emit()
}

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
  loggedConflicts.clear()
  regSeq = registeredMods.size
  safeMode = false
  lastInflightModId = null
  emit()
}
