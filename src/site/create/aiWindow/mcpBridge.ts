// What the chat card uses of its host (MCP Apps), and how it reads the course beside a tool's answer.
import { JOB_STATES, type CourseJobSnapshot } from '@syntax-platform/course/actions'

export interface HostContext {
  theme?: 'light' | 'dark'
  safeAreaInsets?: { top: number; right: number; bottom: number; left: number }
}

export interface ToolResultPayload {
  content?: Array<{ type: string; text?: string }>
  structuredContent?: Record<string, unknown>
  _meta?: Record<string, unknown>
  isError?: boolean
}

export interface McpAppBridge {
  ontoolinputpartial: ((input: { arguments?: Record<string, unknown> }) => void) | null
  ontoolinput: ((input: { arguments?: Record<string, unknown> }) => void) | null
  ontoolresult: ((result: ToolResultPayload) => void) | null
  ontoolcancelled: ((params: { reason?: string }) => void) | null
  onhostcontextchanged: ((ctx: HostContext) => void) | null
  onteardown: (() => Promise<Record<string, never>>) | null
  onerror: ((err: unknown) => void) | null
  callServerTool(opts: { name: string; arguments: Record<string, unknown> }): Promise<ToolResultPayload>
  getHostContext(): HostContext | undefined
  getHostVersion?(): { name: string } | undefined
  openLink(opts: { url: string }): Promise<{ isError?: boolean } | void>
  sendMessage(opts: { role: 'user'; content: Array<{ type: 'text'; text: string }> }): Promise<{ isError?: boolean }>
  updateModelContext(opts: { content: Array<{ type: 'text'; text: string }> }): Promise<unknown>
  sendLog?(opts: { level: string; logger: string; data: string }): void
}

export const textOf = (result: ToolResultPayload) => result.content?.find(part => part.type === 'text')?.text ?? ''

/** The course beside an answer, in `_meta.syntax`, which the AI never reads. */
export function snapshotFromPayload(result: ToolResultPayload): CourseJobSnapshot | null {
  const raw = result._meta?.syntax as Partial<CourseJobSnapshot> | undefined
  if (!raw || typeof raw.runId !== 'string' || typeof raw.aiName !== 'string' || !JOB_STATES.includes(raw.state as never)) return null
  return raw as CourseJobSnapshot
}

/** Whether the chat lets a learner's program run: some allow a card no workers, or no code made while it runs. */
export function codeRuns(): Promise<boolean> {
  return new Promise(resolve => {
    const url = URL.createObjectURL(new Blob(["let runs = true; try { new Function('') } catch { runs = false } postMessage(runs)"], { type: 'text/javascript' }))
    const say = (runs: boolean) => { URL.revokeObjectURL(url); worker?.terminate(); resolve(runs) }
    let worker: Worker | undefined
    try {
      worker = new Worker(url)
      worker.onmessage = ({ data }) => say(data === true)
      worker.onerror = () => say(false)
    } catch { say(false) }
  })
}
