// Pure helpers and shared constants for Syntax's MCP App course card.
import type { CourseJobSnapshot } from '@syntax-platform/course/actions'
import { aiChoice } from '../ai'
import type { PageInputMap } from '../PageWordsEditor'
import type { CardLocalPhase } from './mcpBridge'

export type CanvasTool = 'play' | 'pan' | 'edit'

export interface PageDraftOverride {
  lessonName?: string
  input?: PageInputMap
}

export const ARTBOARD_W = 460
export const ARTBOARD_GAP = 48
export const ARTBOARD_STEP_X = ARTBOARD_W + ARTBOARD_GAP
export const ARTBOARD_STEP_Y = 590

export const INITIAL_SNAPSHOT: CourseJobSnapshot = {
  runId: 'waiting',
  aiName: 'AI',
  connected: true,
  state: 'working',
  line: 'Planning',
  startedAt: 0,
  updatedAt: 0,
  endedAt: null,
  courseId: null,
  courseName: 'Your Course',
  courseStatus: 'draft',
  version: null,
  publishedVersion: null,
  maker: null,
  active: null,
  pages: [],
}

/** Recognizes known AI brand marks from any free-form `aiName` string (Mismatch 7); falls back to neutral icon. */
export function brandMarkFor(aiName: string): string | null {
  const low = aiName.toLowerCase()
  if (low.includes('claude')) return aiChoice('claude').mark
  if (low.includes('chatgpt') || low.includes('openai')) return aiChoice('chatgpt').mark
  if (low.includes('gemini')) return aiChoice('gemini').mark
  return null
}

export function derivedStatusText(snapshot: CourseJobSnapshot, localPhase: CardLocalPhase, pageCount: number): string {
  if (localPhase === 'offline') return 'Offline'
  if (localPhase === 'checking') return 'Checking'
  if (localPhase === 'publishing') return 'Publishing'
  if (snapshot.courseStatus === 'published') return 'Live in Syntax'
  if (!snapshot.connected) return `${snapshot.aiName} disconnected`
  if (snapshot.problems && snapshot.problems.length > 0) return 'Needs a fix'
  if (snapshot.state === 'working') {
    if (snapshot.line) return snapshot.line
    return pageCount > 0 ? `Writing page ${pageCount}` : 'Planning'
  }
  if (snapshot.state === 'stopped') return 'Stopped partway'
  return `${pageCount} ${pageCount === 1 ? 'page' : 'pages'} ready`
}
