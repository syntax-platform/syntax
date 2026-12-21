import type { ComponentType, ReactNode } from 'react'
import { logError, logInfo, logWarn } from '../../site/log'
import type { LibraryCourse, LibraryStripState } from '../../site/library/libraryModel'

export interface LibraryTargetModels {
  'library.add-button@1': { onNavigate: (path: string) => void }
  'library.strip@1': {
    states: readonly LibraryStripState[]
    activeState: LibraryStripState
    onSelect: (next: LibraryStripState) => void
  }
  'library.before-grid@1': {
    count: number
    total: number
    activeState: LibraryStripState
    activeSubject: string | null
    searchValue: string
  }
  'library.grid@1': {
    count: number
    total: number
    activeState: LibraryStripState
    activeSubject: string | null
    searchValue: string
  }
  'library.card.cover@1': {
    course: LibraryCourse
    isOffline: boolean
    justAdded: boolean
  }
  'library.card.badge@1': {
    course: LibraryCourse
  }
}

export type TargetId = keyof LibraryTargetModels
export type SlotTargetId = 'library.before-grid@1' | 'library.card.badge@1'
export type PartTargetId = Exclude<TargetId, SlotTargetId>
export type HideableTargetId = 'library.add-button@1' | 'library.strip@1'
export type TokenTargetId = 'library.strip@1'

export interface TargetSpec {
  id: TargetId
  kind: 'part' | 'slot'
  label: string
  allowHide: boolean
  allowTokens: boolean
}

export const LIBRARY_TARGETS: Record<TargetId, TargetSpec> = {
  'library.add-button@1': {
    id: 'library.add-button@1',
    kind: 'part',
    label: 'Add a course button',
    allowHide: true,
    allowTokens: false,
  },
  'library.strip@1': {
    id: 'library.strip@1',
    kind: 'part',
    label: 'Library filter strip',
    allowHide: true,
    allowTokens: true,
  },
  'library.before-grid@1': {
    id: 'library.before-grid@1',
    kind: 'slot',
    label: 'Area above the course grid',
    allowHide: false,
    allowTokens: false,
  },
  'library.grid@1': {
    id: 'library.grid@1',
    kind: 'part',
    label: 'Course grid',
    allowHide: false,
    allowTokens: false,
  },
  'library.card.cover@1': {
    id: 'library.card.cover@1',
    kind: 'part',
    label: 'Course cover',
    allowHide: false,
    allowTokens: false,
  },
  'library.card.badge@1': {
    id: 'library.card.badge@1',
    kind: 'slot',
    label: 'Course card badge',
    allowHide: false,
    allowTokens: false,
  },
}

export type TokenMap = Record<`--sx-${string}`, string>

export interface AddContribution<T extends SlotTargetId = SlotTargetId> {
  op: 'add'
  target: T
  order?: number
  render: ComponentType<LibraryTargetModels[T]>
}

export interface ReplaceContribution<T extends PartTargetId = PartTargetId> {
  op: 'replace'
  target: T
  render: ComponentType<LibraryTargetModels[T]>
}

export interface WrapContribution<T extends PartTargetId = PartTargetId> {
  op: 'wrap'
  target: T
  order?: number
  render: ComponentType<{ model: LibraryTargetModels[T]; children: ReactNode }>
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

export function add<T extends SlotTargetId>(
  target: T,
  render: ComponentType<LibraryTargetModels[T]>,
  opts?: { order?: number },
): AddContribution<T> {
  return { op: 'add', target, render, order: opts?.order }
}

export function replace<T extends PartTargetId>(
  target: T,
  render: ComponentType<LibraryTargetModels[T]>,
): ReplaceContribution<T> {
  return { op: 'replace', target, render }
}

export function wrap<T extends PartTargetId>(
  target: T,
  render: ComponentType<{ model: LibraryTargetModels[T]; children: ReactNode }>,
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

const INFLIGHT_KEY = 'syntax.trial.parts.inflight'
const QUARANTINE_KEY = 'syntax.trial.parts.quarantine'

interface RegisteredMod {
  def: ModDefinition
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

function readQuarantine(): Record<string, string> {
  if (typeof localStorage === 'undefined') return {}
  try {
    const raw = localStorage.getItem(QUARANTINE_KEY)
    return raw ? (JSON.parse(raw) as Record<string, string>) : {}
  } catch {
    return {}
  }
}

function writeQuarantine(next: Record<string, string>): void {
  if (typeof localStorage === 'undefined') return
  try {
    localStorage.setItem(QUARANTINE_KEY, JSON.stringify(next))
  } catch {
    // ignore storage limits
  }
}

export function initPartsBootGuard(): void {
  if (typeof window === 'undefined') return
  const params = new URLSearchParams(window.location.search)
  safeMode = params.get('safe') === '1'
  try {
    const stuck = localStorage.getItem(INFLIGHT_KEY)
    if (stuck) {
      localStorage.removeItem(INFLIGHT_KEY)
      const parsed = JSON.parse(stuck) as { modId: string; modName: string; target: TargetId }
      const q = readQuarantine()
      q[parsed.modId] = parsed.modName
      writeQuarantine(q)
      disabledMods.add(parsed.modId)
      faultsByMod.set(parsed.modId, {
        modId: parsed.modId,
        modName: parsed.modName,
        target: parsed.target,
        operation: 'render',
        message: `${parsed.modName} froze the page and was turned off.`,
        kind: 'hang-recovery',
      })
      logError('trial.parts', 'mod.hang_recovered', `${parsed.modName} froze the page and was turned off.`, {
        modId: parsed.modId,
        target: parsed.target,
      })
    } else {
      const q = readQuarantine()
      for (const [modId, modName] of Object.entries(q)) {
        disabledMods.add(modId)
        if (!faultsByMod.has(modId)) {
          faultsByMod.set(modId, {
            modId,
            modName,
            target: 'boot',
            operation: 'render',
            message: `${modName} froze the page and was turned off.`,
            kind: 'hang-recovery',
          })
        }
      }
    }
  } catch {
    // ignore
  }
  emit()
}

let lastInflightModId: string | null = null

export function markModInflight(modId: string, modName: string, target: TargetId): void {
  if (lastInflightModId === modId) return
  lastInflightModId = modId
  if (typeof localStorage === 'undefined') return
  try {
    localStorage.setItem(INFLIGHT_KEY, JSON.stringify({ modId, modName, target }))
  } catch {
    // ignore
  }
}

export function clearModInflight(): void {
  if (lastInflightModId === null) return
  lastInflightModId = null
  if (typeof localStorage === 'undefined') return
  try {
    localStorage.removeItem(INFLIGHT_KEY)
  } catch {
    // ignore
  }
}

function validateContribution(mod: ModDefinition, c: ModContribution): string | null {
  const spec = LIBRARY_TARGETS[c.target as TargetId]
  if (!spec) {
    return `Unknown target "${String(c.target)}". Valid targets: ${Object.keys(LIBRARY_TARGETS).join(', ')}.`
  }
  if (c.op === 'add' && spec.kind !== 'slot') {
    return `Target "${c.target}" is a part, not an additive slot. Use replace or wrap instead of add.`
  }
  if ((c.op === 'replace' || c.op === 'wrap' || c.op === 'hide') && spec.kind !== 'part') {
    return `Target "${c.target}" is an additive slot. Use add instead of ${c.op}.`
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

function rebuildAllCaches(): void {
  const nextParts = new Map<PartTargetId, ResolvedPart<any>>()
  const nextSlots = new Map<SlotTargetId, ResolvedSlot<any>>()
  const conflicts: ReplacementConflict[] = []

  const activeMods = safeMode
    ? []
    : [...registeredMods.values()]
        .filter(entry => !disabledMods.has(entry.def.id))
        .sort((a, b) => a.seq - b.seq)

  for (const spec of Object.values(LIBRARY_TARGETS)) {
    if (spec.kind === 'slot') {
      const items: BoundEntry<AddContribution<any>>[] = []
      for (const { def } of activeMods) {
        for (const c of def.contributions) {
          if (c.op === 'add' && c.target === spec.id) {
            items.push({ modId: def.id, modName: def.name, contribution: c })
          }
        }
      }
      items.sort((a, b) => (a.contribution.order ?? 0) - (b.contribution.order ?? 0))
      nextSlots.set(spec.id as SlotTargetId, Object.freeze({ items: Object.freeze(items) }))
    } else {
      const partId = spec.id as PartTargetId
      const replacements: BoundEntry<ReplaceContribution<any>>[] = []
      const wrappers: BoundEntry<WrapContribution<any>>[] = []
      let hiddenBy: { modId: string; modName: string } | null = null
      const tokenBag: Record<string, string> = {}

      for (const { def } of activeMods) {
        for (const c of def.contributions) {
          if (c.target !== partId) continue
          if (c.op === 'hide' && !hiddenBy) {
            hiddenBy = { modId: def.id, modName: def.name }
          } else if (c.op === 'replace') {
            replacements.push({ modId: def.id, modName: def.name, contribution: c })
          } else if (c.op === 'wrap') {
            wrappers.push({ modId: def.id, modName: def.name, contribution: c })
          } else if (c.op === 'tokens') {
            Object.assign(tokenBag, c.tokens)
          }
        }
      }

      wrappers.sort((a, b) => (a.contribution.order ?? 0) - (b.contribution.order ?? 0))

      let winner: BoundEntry<ReplaceContribution<any>> | null = null
      let conflict: ReplacementConflict | null = null

      if (replacements.length > 0) {
        const preferred = preferredWinnerByTarget.get(partId)
        winner =
          (preferred ? replacements.find(r => r.modId === preferred) : null) ??
          replacements[0]!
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
              'trial.parts',
              'mod.replacement_conflict',
              `Multiple mods replace "${spec.label}". Showing "${winner.modName}" (first registered).`,
              { target: partId, winner: winner.modId, contenders: contenders.map(c => c.modId) },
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
  for (const c of def.contributions) {
    const err = validateContribution(def, c)
    if (err) {
      disabledMods.add(def.id)
      faultsByMod.set(def.id, {
        modId: def.id,
        modName: def.name,
        target: (c.target in LIBRARY_TARGETS ? c.target : 'boot') as TargetId | 'boot',
        operation: c.op,
        message: err,
        kind: 'invalid-contribution',
      })
      logError('trial.parts', 'mod.invalid_contribution', err, { modId: def.id, target: c.target })
      emit()
      return () => unregisterMod(def.id)
    }
  }

  regSeq += 1
  registeredMods.set(def.id, { def, seq: regSeq })
  logInfo('trial.parts', 'mod.registered', `Registered mod "${def.name}".`, {
    modId: def.id,
    targets: def.contributions.map(c => `${c.op}:${c.target}`),
  })
  emit()
  return () => unregisterMod(def.id)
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
  target: TargetId,
  operation: string,
  error: Error,
): void {
  if (disabledMods.has(modId)) return
  disabledMods.add(modId)
  const fault: ModFault = {
    modId,
    modName,
    target,
    operation,
    message: `${modName} crashed in ${LIBRARY_TARGETS[target].label} (${error.message}) and was turned off.`,
    kind: 'render-crash',
  }
  faultsByMod.set(modId, fault)
  logError('trial.parts', 'mod.render_crash', fault.message, {
    modId,
    target,
    operation,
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

export function resetPartsRegistry(): void {
  registeredMods.clear()
  disabledMods.clear()
  faultsByMod.clear()
  preferredWinnerByTarget.clear()
  loggedConflicts.clear()
  regSeq = 0
  safeMode = false
  emit()
}
