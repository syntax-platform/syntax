import type { ReactNode } from 'react'
import { logError, logInfo, logWarn } from '../../site/log'
import type { LibraryCourse, LibraryStripState } from '../../site/library/libraryModel'

export interface LibraryTreeContexts {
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

export type TreeNodeId = keyof LibraryTreeContexts
export type ManyInputId = 'library.before-grid@1' | 'library.card.badge@1'
export type OneNodeId = Exclude<TreeNodeId, ManyInputId>
export type OptionalNodeId = 'library.add-button@1' | 'library.strip@1'
export type TokenNodeId = 'library.strip@1'

export interface TreeNodeSpec<K extends TreeNodeId = TreeNodeId> {
  id: K
  parent: string
  input: string
  label: string
  cardinality: 'one' | 'many'
  optional: boolean
  tokenable: boolean
}

export interface ScreenTreeDefinition {
  screenId: string
  nodes: Readonly<Record<TreeNodeId, TreeNodeSpec>>
}

export function defineScreenTree(
  screenId: string,
  nodes: Record<TreeNodeId, TreeNodeSpec>,
): ScreenTreeDefinition {
  return Object.freeze({ screenId, nodes: Object.freeze(nodes) })
}

export const LIBRARY_SCREEN_TREE = defineScreenTree('library.root@1', {
  'library.add-button@1': {
    id: 'library.add-button@1',
    parent: 'library.root@1',
    input: 'addButton',
    label: 'Add a course button',
    cardinality: 'one',
    optional: true,
    tokenable: false,
  },
  'library.strip@1': {
    id: 'library.strip@1',
    parent: 'library.root@1',
    input: 'strip',
    label: 'Library filter strip',
    cardinality: 'one',
    optional: true,
    tokenable: true,
  },
  'library.before-grid@1': {
    id: 'library.before-grid@1',
    parent: 'library.root@1',
    input: 'beforeGrid',
    label: 'Area above the course grid',
    cardinality: 'many',
    optional: true,
    tokenable: false,
  },
  'library.grid@1': {
    id: 'library.grid@1',
    parent: 'library.root@1',
    input: 'grid',
    label: 'Course grid',
    cardinality: 'one',
    optional: false,
    tokenable: false,
  },
  'library.card.cover@1': {
    id: 'library.card.cover@1',
    parent: 'library.grid@1',
    input: 'cardCover',
    label: 'Course cover',
    cardinality: 'one',
    optional: false,
    tokenable: false,
  },
  'library.card.badge@1': {
    id: 'library.card.badge@1',
    parent: 'library.card.cover@1',
    input: 'cardBadge',
    label: 'Course card badge',
    cardinality: 'many',
    optional: true,
    tokenable: false,
  },
})

export type TreeTokenMap = Record<`--sx-${string}`, string>

export interface AttachBlueprint<K extends ManyInputId = ManyInputId> {
  kind: 'attach'
  target: K
  order?: number
  factory: (ctx: LibraryTreeContexts[K]) => ReactNode
}

export interface OverrideBlueprint<K extends OneNodeId = OneNodeId> {
  kind: 'override'
  target: K
  factory: (ctx: LibraryTreeContexts[K]) => ReactNode
}

export interface WrapBlueprint<K extends OneNodeId = OneNodeId> {
  kind: 'wrap'
  target: K
  order?: number
  factory: (ctx: LibraryTreeContexts[K], original: () => ReactNode) => ReactNode
}

export interface DisableBlueprint<K extends OptionalNodeId = OptionalNodeId> {
  kind: 'disable'
  target: K
}

export interface TokenBlueprint<K extends TokenNodeId = TokenNodeId> {
  kind: 'tokens'
  target: K
  tokens: TreeTokenMap
}

export type TreeExtensionBlueprint =
  | AttachBlueprint<any>
  | OverrideBlueprint<any>
  | WrapBlueprint<any>
  | DisableBlueprint<any>
  | TokenBlueprint<any>

export interface TreeModuleDefinition {
  id: string
  name: string
  extensions: readonly TreeExtensionBlueprint[]
}

export function attachExtension<const K extends ManyInputId>(spec: {
  target: K
  order?: number
  factory: (ctx: NoInfer<LibraryTreeContexts[K]>) => ReactNode
}): AttachBlueprint<K> {
  return { kind: 'attach', ...spec }
}

export function overrideExtension<const K extends OneNodeId>(spec: {
  target: K
  factory: (ctx: NoInfer<LibraryTreeContexts[K]>) => ReactNode
}): OverrideBlueprint<K> {
  return { kind: 'override', ...spec }
}

export function wrapExtension<const K extends OneNodeId>(spec: {
  target: K
  order?: number
  factory: (ctx: NoInfer<LibraryTreeContexts[K]>, original: () => ReactNode) => ReactNode
}): WrapBlueprint<K> {
  return { kind: 'wrap', ...spec }
}

export function disableExtension<K extends OptionalNodeId>(spec: {
  target: K
}): DisableBlueprint<K> {
  return { kind: 'disable', ...spec }
}

export function overrideTokens<K extends TokenNodeId>(spec: {
  target: K
  tokens: TreeTokenMap
}): TokenBlueprint<K> {
  return { kind: 'tokens', ...spec }
}

export function defineTreeModule(def: TreeModuleDefinition): TreeModuleDefinition {
  return def
}

export interface TreeFault {
  moduleId: string
  moduleName: string
  target: TreeNodeId | 'assembly'
  kind: 'render-crash' | 'hang-recovery' | 'assembly-error'
  message: string
}

export interface TreeConflict {
  code: 'EXTENSION_ATTACHMENT_CONFLICT'
  target: OneNodeId
  targetLabel: string
  winnerId: string
  winnerName: string
  contenders: ReadonlyArray<{ moduleId: string; moduleName: string }>
}

export interface BoundBlueprint<B extends TreeExtensionBlueprint = TreeExtensionBlueprint> {
  moduleId: string
  moduleName: string
  blueprint: B
}

export interface AssembledNode {
  spec: TreeNodeSpec
  disabledBy: { moduleId: string; moduleName: string } | null
  override: BoundBlueprint<OverrideBlueprint<any>> | null
  wrappers: readonly BoundBlueprint<WrapBlueprint<any>>[]
  attachments: readonly BoundBlueprint<AttachBlueprint<any>>[]
  tokens: Readonly<Record<string, string>>
  conflict: TreeConflict | null
}

export interface AssembledScreenTree {
  screenId: string
  safeMode: boolean
  nodes: Readonly<Record<TreeNodeId, AssembledNode>>
  faults: readonly TreeFault[]
  conflicts: readonly TreeConflict[]
}

const INFLIGHT_KEY = 'syntax.trial.tree.inflight'
const QUARANTINE_KEY = 'syntax.trial.tree.quarantine'

interface RegisteredModule {
  def: TreeModuleDefinition
  seq: number
}

const registeredModules = new Map<string, RegisteredModule>()
const disabledModules = new Set<string>()
const faultsByModule = new Map<string, TreeFault>()
const preferredOverrideByNode = new Map<OneNodeId, string>()
const loggedConflicts = new Set<string>()
const listeners = new Set<() => void>()

let seqCounter = 0
let safeMode = false
let lastInflightId: string | null = null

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
    // ignore
  }
}

function validateBlueprint(
  tree: ScreenTreeDefinition,
  mod: TreeModuleDefinition,
  bp: TreeExtensionBlueprint,
): string | null {
  const spec = tree.nodes[bp.target as TreeNodeId]
  if (!spec) {
    return `Unknown tree node "${String(bp.target)}". Valid nodes: ${Object.keys(tree.nodes).join(', ')}.`
  }
  if (bp.kind === 'attach' && spec.cardinality !== 'many') {
    return `Node "${bp.target}" accepts one item, not a list. Use overrideExtension or wrapExtension.`
  }
  if ((bp.kind === 'override' || bp.kind === 'wrap' || bp.kind === 'disable') && spec.cardinality !== 'one') {
    return `Node "${bp.target}" is a list input. Use attachExtension instead of ${bp.kind}.`
  }
  if (bp.kind === 'disable' && !spec.optional) {
    return `Node "${bp.target}" is required by ${tree.screenId} and cannot be disabled.`
  }
  if (bp.kind === 'tokens') {
    if (!spec.tokenable) {
      return `Node "${bp.target}" does not support token overrides.`
    }
    for (const key of Object.keys(bp.tokens)) {
      if (!key.startsWith('--sx-')) {
        return `Invalid token "${key}" in ${mod.name}. Only --sx-* tokens are allowed.`
      }
    }
  }
  return null
}

function assembleTree(tree: ScreenTreeDefinition): AssembledScreenTree {
  const activeModules = safeMode
    ? []
    : [...registeredModules.values()]
        .filter(entry => !disabledModules.has(entry.def.id))
        .sort((a, b) => a.seq - b.seq)

  const assembledNodes = {} as Record<TreeNodeId, AssembledNode>
  const conflicts: TreeConflict[] = []

  for (const spec of Object.values(tree.nodes)) {
    const overrides: BoundBlueprint<OverrideBlueprint<any>>[] = []
    const wrappers: BoundBlueprint<WrapBlueprint<any>>[] = []
    const attachments: BoundBlueprint<AttachBlueprint<any>>[] = []
    const tokenBag: Record<string, string> = {}
    let disabledBy: { moduleId: string; moduleName: string } | null = null

    for (const { def } of activeModules) {
      for (const bp of def.extensions) {
        if (bp.target !== spec.id) continue
        if (bp.kind === 'disable' && !disabledBy) {
          disabledBy = { moduleId: def.id, moduleName: def.name }
        } else if (bp.kind === 'override') {
          overrides.push({ moduleId: def.id, moduleName: def.name, blueprint: bp })
        } else if (bp.kind === 'wrap') {
          wrappers.push({ moduleId: def.id, moduleName: def.name, blueprint: bp })
        } else if (bp.kind === 'attach') {
          attachments.push({ moduleId: def.id, moduleName: def.name, blueprint: bp })
        } else if (bp.kind === 'tokens') {
          Object.assign(tokenBag, bp.tokens)
        }
      }
    }

    wrappers.sort((a, b) => (a.blueprint.order ?? 0) - (b.blueprint.order ?? 0))
    attachments.sort((a, b) => (a.blueprint.order ?? 0) - (b.blueprint.order ?? 0))

    let winner: BoundBlueprint<OverrideBlueprint<any>> | null = null
    let conflict: TreeConflict | null = null
    if (overrides.length > 0) {
      const nodeId = spec.id as OneNodeId
      const preferred = preferredOverrideByNode.get(nodeId)
      winner = (preferred ? overrides.find(o => o.moduleId === preferred) : null) ?? overrides[0]!
      if (overrides.length > 1) {
        const contenders = overrides.map(o => ({ moduleId: o.moduleId, moduleName: o.moduleName }))
        conflict = Object.freeze({
          code: 'EXTENSION_ATTACHMENT_CONFLICT',
          target: nodeId,
          targetLabel: spec.label,
          winnerId: winner.moduleId,
          winnerName: winner.moduleName,
          contenders: Object.freeze(contenders),
        })
        conflicts.push(conflict)
        const key = `${nodeId}:${winner.moduleId}:${contenders.map(c => c.moduleId).join(',')}`
        if (!loggedConflicts.has(key)) {
          loggedConflicts.add(key)
          logWarn(
            'trial.tree',
            'tree.attachment_conflict',
            `EXTENSION_ATTACHMENT_CONFLICT on "${spec.label}". Showing "${winner.moduleName}".`,
            { target: nodeId, winner: winner.moduleId, contenders: contenders.map(c => c.moduleId) },
          )
        }
      }
    }

    assembledNodes[spec.id] = Object.freeze({
      spec,
      disabledBy,
      override: winner,
      wrappers: Object.freeze(wrappers),
      attachments: Object.freeze(attachments),
      tokens: Object.freeze(tokenBag),
      conflict,
    })
  }

  return Object.freeze({
    screenId: tree.screenId,
    safeMode,
    nodes: Object.freeze(assembledNodes),
    faults: Object.freeze([...faultsByModule.values()]),
    conflicts: Object.freeze(conflicts),
  })
}

let currentAssembled: AssembledScreenTree = assembleTree(LIBRARY_SCREEN_TREE)

function emit(): void {
  currentAssembled = assembleTree(LIBRARY_SCREEN_TREE)
  for (const fn of listeners) fn()
}

export function initTreeBootGuard(): void {
  if (typeof window === 'undefined') return
  const params = new URLSearchParams(window.location.search)
  safeMode = params.get('safe') === '1'
  try {
    const stuck = localStorage.getItem(INFLIGHT_KEY)
    if (stuck) {
      localStorage.removeItem(INFLIGHT_KEY)
      const parsed = JSON.parse(stuck) as { moduleId: string; moduleName: string; target: TreeNodeId }
      const q = readQuarantine()
      q[parsed.moduleId] = parsed.moduleName
      writeQuarantine(q)
      disabledModules.add(parsed.moduleId)
      faultsByModule.set(parsed.moduleId, {
        moduleId: parsed.moduleId,
        moduleName: parsed.moduleName,
        target: parsed.target,
        kind: 'hang-recovery',
        message: `${parsed.moduleName} froze the page and was turned off.`,
      })
      logError('trial.tree', 'tree.hang_recovered', `${parsed.moduleName} froze the page and was turned off.`, {
        moduleId: parsed.moduleId,
        target: parsed.target,
      })
    } else {
      const q = readQuarantine()
      for (const [moduleId, moduleName] of Object.entries(q)) {
        disabledModules.add(moduleId)
        if (!faultsByModule.has(moduleId)) {
          faultsByModule.set(moduleId, {
            moduleId,
            moduleName,
            target: 'assembly',
            kind: 'hang-recovery',
            message: `${moduleName} froze the page and was turned off.`,
          })
        }
      }
    }
  } catch {
    // ignore
  }
  emit()
}

export function markTreeInflight(moduleId: string, moduleName: string, target: TreeNodeId): void {
  if (lastInflightId === moduleId) return
  lastInflightId = moduleId
  if (typeof localStorage === 'undefined') return
  try {
    localStorage.setItem(INFLIGHT_KEY, JSON.stringify({ moduleId, moduleName, target }))
  } catch {
    // ignore
  }
}

export function clearTreeInflight(): void {
  if (lastInflightId === null) return
  lastInflightId = null
  if (typeof localStorage === 'undefined') return
  try {
    localStorage.removeItem(INFLIGHT_KEY)
  } catch {
    // ignore
  }
}

export function registerTreeModule(def: TreeModuleDefinition): () => void {
  for (const bp of def.extensions) {
    const err = validateBlueprint(LIBRARY_SCREEN_TREE, def, bp)
    if (err) {
      disabledModules.add(def.id)
      faultsByModule.set(def.id, {
        moduleId: def.id,
        moduleName: def.name,
        target: 'assembly',
        kind: 'assembly-error',
        message: err,
      })
      logError('trial.tree', 'tree.assembly_error', err, { moduleId: def.id, target: bp.target })
      emit()
      return () => unregisterTreeModule(def.id)
    }
  }

  seqCounter += 1
  registeredModules.set(def.id, { def, seq: seqCounter })
  logInfo('trial.tree', 'tree.module_registered', `Registered tree module "${def.name}".`, {
    moduleId: def.id,
    extensions: def.extensions.map(e => `${e.kind}:${e.target}`),
  })
  emit()
  return () => unregisterTreeModule(def.id)
}

export function unregisterTreeModule(moduleId: string): void {
  registeredModules.delete(moduleId)
  disabledModules.delete(moduleId)
  faultsByModule.delete(moduleId)
  emit()
}

export function reportTreeCrash(
  moduleId: string,
  moduleName: string,
  target: TreeNodeId,
  error: Error,
): void {
  if (disabledModules.has(moduleId)) return
  disabledModules.add(moduleId)
  const fault: TreeFault = {
    moduleId,
    moduleName,
    target,
    kind: 'render-crash',
    message: `${moduleName} crashed in ${LIBRARY_SCREEN_TREE.nodes[target].label} (${error.message}) and was turned off.`,
  }
  faultsByModule.set(moduleId, fault)
  logError('trial.tree', 'tree.render_crash', fault.message, {
    moduleId,
    target,
    error: error.message,
  })
  emit()
}

export function reenableTreeModule(moduleId: string): void {
  disabledModules.delete(moduleId)
  faultsByModule.delete(moduleId)
  const q = readQuarantine()
  if (moduleId in q) {
    delete q[moduleId]
    writeQuarantine(q)
  }
  emit()
}

export function selectTreeOverrideWinner(target: OneNodeId, moduleId: string): void {
  preferredOverrideByNode.set(target, moduleId)
  emit()
}

export function getAssembledTree(): AssembledScreenTree {
  return currentAssembled
}

export function subscribeTree(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function resetTreeRegistry(): void {
  registeredModules.clear()
  disabledModules.clear()
  faultsByModule.clear()
  preferredOverrideByNode.clear()
  loggedConflicts.clear()
  seqCounter = 0
  safeMode = false
  emit()
}
