import type { AiWindowJob } from './AiWindow'

/** What the window keeps from one tool result: the job to draw and where the course opens. */
export interface WindowResult {
  job: AiWindowJob
  url?: string
}

const PHASES = new Set(['making', 'checking', 'ready', 'publishing', 'published', 'problem'])

/**
 * Reads `show.window` from a Syntax MCP tool result. Anything that is not a job (a read, a refusal
 * with no course yet) returns undefined, and the window keeps what it showed.
 */
export function jobFromResult(structured: unknown): WindowResult | undefined {
  const show = (structured as { show?: { window?: unknown; url?: unknown } } | null | undefined)?.show
  const job = show?.window as Partial<AiWindowJob> | undefined
  if (!job || typeof job.courseName !== 'string' || !PHASES.has(job.phase as string) || !Array.isArray(job.pages)) return undefined
  return {
    job: { courseName: job.courseName, phase: job.phase!, pages: job.pages, checks: Array.isArray(job.checks) ? job.checks : [], plannedPages: job.plannedPages, problem: job.problem },
    ...(typeof show!.url === 'string' ? { url: show!.url } : {}),
  }
}
