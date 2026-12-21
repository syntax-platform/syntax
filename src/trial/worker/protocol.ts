import type { LibraryCourse, LibraryStripState } from '../../site/library/libraryModel'

export interface WorkerTargetModels {
  'library.add-button@1': Record<string, never>
  'library.strip@1': {
    states: readonly LibraryStripState[]
    activeState: LibraryStripState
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

export type WorkerTargetId = keyof WorkerTargetModels
export type WorkerSlotId = 'library.before-grid@1' | 'library.card.badge@1'
export type WorkerPartId = Exclude<WorkerTargetId, WorkerSlotId>
export type WorkerHideableId = 'library.add-button@1' | 'library.strip@1'
export type WorkerTokenId = 'library.strip@1'

export interface WorkerTargetSpec {
  id: WorkerTargetId
  kind: 'part' | 'slot'
  label: string
  allowHide: boolean
  allowTokens: boolean
}

export const WORKER_TARGETS: Record<WorkerTargetId, WorkerTargetSpec> = {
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

export type WorkerTokenMap = Record<`--sx-${string}`, string>

export interface UiStyle {
  background?: string
  backgroundColor?: string
  color?: string
  border?: string
  borderRadius?: string
  padding?: string
  marginBottom?: string
  fontSize?: string
  fontWeight?: number | string
  gap?: string
  justifyContent?: string
  alignItems?: string
}

export type UiNode =
  | { type: 'box'; testId?: string; className?: string; style?: UiStyle; children?: UiNode[] }
  | { type: 'stack'; testId?: string; style?: UiStyle; children?: UiNode[] }
  | { type: 'row'; testId?: string; style?: UiStyle; children?: UiNode[] }
  | { type: 'text'; testId?: string; style?: UiStyle; text: string }
  | { type: 'badge'; testId?: string; text: string; tone?: 'neutral' | 'accent' }
  | { type: 'banner'; testId?: string; text: string }
  | {
      type: 'cover'
      testId?: string
      heading: string
      subtext?: string
      background?: string
      color?: string
    }
  | { type: 'outlet' }

export interface WorkerManifest {
  id: string
  name: string
  add: WorkerSlotId[]
  replace: WorkerPartId[]
  wrap: WorkerPartId[]
  hide: WorkerHideableId[]
  tokens: Partial<Record<WorkerTokenId, WorkerTokenMap>>
}

export type HostToWorkerMessage =
  | { type: 'INIT' }
  | {
      type: 'RENDER_BATCH'
      reqId: number
      op: 'add' | 'replace' | 'wrap'
      target: WorkerTargetId
      items: Array<{ key: string; model: unknown }>
    }

export type WorkerToHostMessage =
  | { type: 'READY'; manifest: WorkerManifest }
  | {
      type: 'RESULT_BATCH'
      reqId: number
      results: Array<{ key: string; node: UiNode | null }>
    }
  | { type: 'ERROR'; reqId?: number; target?: WorkerTargetId; message: string }

const ALLOWED_TYPES = new Set(['box', 'stack', 'row', 'text', 'badge', 'banner', 'cover', 'outlet'])

export function validateUiNode(node: unknown, depth = 0): node is UiNode {
  if (depth > 16 || !node || typeof node !== 'object') return false
  const n = node as Record<string, unknown>
  if (typeof n.type !== 'string' || !ALLOWED_TYPES.has(n.type)) return false
  if (n.type === 'text' || n.type === 'badge' || n.type === 'banner') {
    return typeof n.text === 'string'
  }
  if (n.type === 'cover') {
    return typeof n.heading === 'string'
  }
  if (n.type === 'outlet') return true
  if (n.children !== undefined) {
    if (!Array.isArray(n.children)) return false
    return n.children.every(child => validateUiNode(child, depth + 1))
  }
  return true
}

export function containsOutlet(node: UiNode): boolean {
  if (node.type === 'outlet') return true
  if ('children' in node && Array.isArray(node.children)) {
    return node.children.some(child => containsOutlet(child))
  }
  return false
}
