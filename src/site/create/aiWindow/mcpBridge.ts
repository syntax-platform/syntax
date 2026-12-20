// MCP App bridge contract and partial-stream types, adapted from excalidraw-mcp (MIT).
// Matches @modelcontextprotocol/ext-apps `App` so the exact same SyntaxCourseAppCore runs both in
// the standalone prototype (via devMock.ts) and inside Claude or ChatGPT (layer 5).
import type { PageDoc } from '@syntax-platform/course'
import type { AiName } from '../contract'

export type DisplayMode = 'inline' | 'fullscreen'

export interface HostContext {
  theme?: 'light' | 'dark'
  displayMode?: DisplayMode
  availableDisplayModes?: readonly DisplayMode[]
  containerDimensions?: { width?: number; height?: number }
  safeAreaInsets?: { top: number; right: number; bottom: number; left: number }
}

export interface McpAppBridge {
  ontoolinputpartial: ((input: { arguments?: Record<string, unknown> }) => void | Promise<void>) | null
  ontoolinput: ((input: { arguments?: Record<string, unknown> }) => void | Promise<void>) | null
  ontoolresult: ((result: { structuredContent?: Record<string, unknown> }) => void) | null
  onhostcontextchanged: ((ctx: HostContext) => void) | null
  onteardown: (() => Promise<Record<string, never>>) | null
  onerror: ((err: unknown) => void) | null
  requestDisplayMode(opts: { mode: DisplayMode }): Promise<{ mode: DisplayMode }>
  callServerTool(opts: { name: string; arguments: Record<string, unknown> }): Promise<{
    content: Array<{ type: string; text?: string }>
    isError?: boolean
  }>
  getHostContext(): HostContext | undefined
  openLink(opts: { url: string }): Promise<void>
  updateModelContext(opts: { content: Array<{ type: 'text'; text: string }> }): Promise<void>
  sendLog?(opts: { level: string; logger: string; data: string }): void
}

export type AiWindowPhase =
  | 'making'
  | 'checking'
  | 'ready'
  | 'publishing'
  | 'published'
  | 'stopped'
  | 'problem'
  | 'disconnected'
  | 'offline'

/**
 * How far a single page has arrived while the AI streams it:
 * 1 = words (heading / prompt), 2 = picture or interactive graph, 3 = choices / interactive controls (complete).
 */
export type RevealStage = 1 | 2 | 3

export interface AiWindowPage {
  id: string
  lessonName: string
  page: PageDoc
  /** Present while this page is actively arriving; 3 or undefined means complete. */
  revealStage?: RevealStage
}

export interface AiWindowJob {
  courseId: string
  courseName: string
  makerName: string
  ai: AiName
  phase: AiWindowPhase
  pages: readonly AiWindowPage[]
  /** Id of the page the AI is currently writing, if any. */
  activePageId?: string | null
  plannedPages?: number
  /** Plain-English explanation for stopped, problem, disconnected, or offline states. */
  problem?: string
  /** Optional page id highlighted when a check fails. */
  problemPageId?: string
  /** Published course URL opened via app.openLink. */
  url?: string
}

/**
 * Reads a Syntax course window snapshot from either `ontoolinputpartial`, `ontoolinput`, or
 * `ontoolresult.structuredContent`. Mirrors excalidraw-mcp's safe partial parsing so malformed or
 * incomplete chunks never blank the card.
 */
const VALID_PHASES = new Set<AiWindowPhase>([
  'making',
  'checking',
  'ready',
  'publishing',
  'published',
  'stopped',
  'problem',
  'disconnected',
  'offline',
])

export function jobFromPayload(payload: unknown): AiWindowJob | undefined {
  if (!payload || typeof payload !== 'object') return undefined
  const record = payload as Record<string, unknown>
  const nested = (record.show as Record<string, unknown> | undefined)?.window ?? record.job ?? record
  if (!nested || typeof nested !== 'object') return undefined
  const raw = nested as Partial<AiWindowJob>
  if (typeof raw.courseName !== 'string' || !VALID_PHASES.has(raw.phase as AiWindowPhase) || !Array.isArray(raw.pages)) {
    return undefined
  }
  return {
    courseId: typeof raw.courseId === 'string' ? raw.courseId : 'draft-course',
    courseName: raw.courseName,
    makerName: typeof raw.makerName === 'string' ? raw.makerName : 'Your Account',
    ai: raw.ai === 'chatgpt' || raw.ai === 'gemini' ? raw.ai : 'claude',
    phase: raw.phase!,
    pages: raw.pages,
    activePageId: raw.activePageId ?? null,
    plannedPages: typeof raw.plannedPages === 'number' ? raw.plannedPages : undefined,
    problem: typeof raw.problem === 'string' ? raw.problem : undefined,
    problemPageId: typeof raw.problemPageId === 'string' ? raw.problemPageId : undefined,
    url: typeof raw.url === 'string' ? raw.url : undefined,
  }
}
