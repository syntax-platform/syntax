// MCP App bridge contract and CourseJobSnapshot parser, adapted from excalidraw-mcp (MIT).
// Imports the ONE shared contract (`CourseJobSnapshot`, `JobState`, `CourseStatus`, `CourseWindowPage`)
// from `@syntax-platform/course/actions` so server, card, and Create never drift (Row A).
import {
  JOB_STATES,
  type CourseJobSnapshot,
  type CourseWindowPage,
  type JobState,
} from '@syntax-platform/course/actions'

export type { CourseJobSnapshot, CourseWindowPage, JobState }

export type DisplayMode = 'inline' | 'fullscreen'

export interface HostContext {
  theme?: 'light' | 'dark'
  displayMode?: DisplayMode
  availableDisplayModes?: readonly DisplayMode[]
  containerDimensions?: { width?: number; height?: number }
  safeAreaInsets?: { top: number; right: number; bottom: number; left: number }
}

export interface ToolResultPayload {
  content?: Array<{ type: string; text?: string }>
  structuredContent?: Record<string, unknown>
  _meta?: Record<string, unknown>
  isError?: boolean
}

export interface McpAppBridge {
  ontoolinputpartial: ((input: { arguments?: Record<string, unknown> }) => void | Promise<void>) | null
  ontoolinput: ((input: { arguments?: Record<string, unknown> }) => void | Promise<void>) | null
  ontoolresult: ((result: ToolResultPayload) => void) | null
  onhostcontextchanged: ((ctx: HostContext) => void) | null
  onteardown: (() => Promise<Record<string, never>>) | null
  onerror: ((err: unknown) => void) | null
  requestDisplayMode(opts: { mode: DisplayMode }): Promise<{ mode: DisplayMode }>
  callServerTool(opts: { name: string; arguments: Record<string, unknown> }): Promise<ToolResultPayload>
  getHostContext(): HostContext | undefined
  getHostCapabilities?(): Record<string, unknown> | undefined
  openLink(opts: { url: string }): Promise<{ isError?: boolean } | void>
  sendMessage?(opts: { role: 'user'; content: Array<{ type: 'text'; text: string }> }): Promise<{ isError?: boolean }>
  updateModelContext(opts: { content: Array<{ type: 'text'; text: string }> }): Promise<void>
  sendLog?(opts: { level: string; logger: string; data: string }): void
}

/**
 * How far a single page has arrived while streaming:
 * 1 = words (heading / prompt), 2 = picture or interactive graph, 3 = choices / interactive controls (complete).
 */
export type RevealStage = 1 | 2 | 3

/** Card-side page entry: the shared CourseWindowPage plus optional local reveal stage during streaming. */
export interface CardPage extends CourseWindowPage {
  revealStage?: RevealStage
}

/** Local transport / UI overlay state derived on top of the server's `JobState` (`working | finished | stopped`). */
export type CardLocalPhase = 'checking' | 'publishing' | 'offline' | null

const VALID_JOB_STATES = new Set<string>(JOB_STATES)

/**
 * Reads `CourseJobSnapshot` from `_meta.syntax` (primary, UI-only, zero LLM token bloat)
 * or falls back to `structuredContent.syntax` / `arguments.syntax` (for streaming partials or older hosts).
 */
export function snapshotFromPayload(payload: unknown): {
  snapshot?: CourseJobSnapshot
  revealStages?: Record<string, RevealStage>
  localPhase?: CardLocalPhase
} {
  if (!payload || typeof payload !== 'object') return {}
  const record = payload as Record<string, unknown>
  const meta = (record._meta as Record<string, unknown> | undefined) ?? undefined
  const structured = (record.structuredContent as Record<string, unknown> | undefined) ?? undefined
  const candidate =
    (meta?.syntax as unknown) ??
    (structured?.syntax as unknown) ??
    (record.syntax as unknown) ??
    record

  const revealStages = (meta?.revealStages ?? record.revealStages) as Record<string, RevealStage> | undefined
  const localPhase = ((meta?.localPhase ?? record.localPhase) as CardLocalPhase | undefined) ?? undefined

  if (!candidate || typeof candidate !== 'object') return { revealStages, localPhase }
  const raw = candidate as Partial<CourseJobSnapshot>
  if (typeof raw.runId !== 'string' || typeof raw.aiName !== 'string' || !VALID_JOB_STATES.has(raw.state as string)) {
    return { revealStages, localPhase }
  }
  return {
    snapshot: raw as CourseJobSnapshot,
    revealStages,
    localPhase,
  }
}

/**
 * Merges incoming `snapshot.pages` into the card's current page cache by `lessonId/page.id`.
 * For courses <=12 pages the server sends all pages; for >12 pages it sends touched pages + outline,
 * so merging preserves already-loaded pages while updating edited ones in place.
 */
export function mergeCardPages(
  prev: readonly CardPage[],
  snapshot: CourseJobSnapshot,
  revealStages?: Record<string, RevealStage>,
): CardPage[] {
  const incoming = snapshot.pages
  const outline = snapshot.outline

  // Build map of existing pages by key
  const byKey = new Map<string, CardPage>()
  for (const item of prev) {
    byKey.set(`${item.lessonId}/${item.page.id}`, item)
  }

  // Apply incoming pages
  if (incoming) {
    for (const item of incoming) {
      const key = `${item.lessonId}/${item.page.id}`
      const stage = revealStages?.[item.page.id] ?? revealStages?.[key] ?? 3
      byKey.set(key, { ...item, revealStage: stage })
    }
  }

  // If the server sent an outline, order pages to match the authoritative outline
  if (outline?.lessons?.length) {
    const ordered: CardPage[] = []
    for (const lesson of outline.lessons) {
      for (const p of lesson.pages) {
        const key = `${lesson.id}/${p.id}`
        const existing = byKey.get(key)
        if (existing) {
          ordered.push({ ...existing, lessonName: lesson.name })
        }
      }
    }
    return ordered
  }

  // Otherwise use incoming list directly when provided, else keep prev
  if (incoming) {
    return incoming.map(item => {
      const key = `${item.lessonId}/${item.page.id}`
      const stage = revealStages?.[item.page.id] ?? revealStages?.[key] ?? 3
      return { ...item, revealStage: stage }
    })
  }
  return [...prev]
}
