// Turns each course's saved changes and runs (a run is one AI job) into the jobs a person sees.
import { stepPlace, stepWords } from './stepWords'
import type { AiJob, AiStep } from './types'
import type { WireChange, WireOutline, WireRun } from './wire'

/** A job with no change for this long went quiet: its chat was closed or it failed. */
export const QUIET_MS = 10 * 60_000
/** Older work has left the panel. */
export const RECENT_MS = 24 * 60 * 60_000

export interface CourseLog {
  id: string
  name: string
  version: number
  outline: WireOutline | null
  runs: WireRun[]
  changes: WireChange[]
}

export function buildJobs(courses: readonly CourseLog[], me: string | null, undone: ReadonlySet<string>, now: number): AiJob[] {
  const jobs = new Map<string, AiJob>()
  for (const course of courses) {
    const reversed = reversedVersions(course.changes)
    for (const change of course.changes) {
      const { kind, runId, id: actorId } = change.actor
      if (kind === 'person' || (change.kind !== 'edit' && change.kind !== 'create')) continue
      if (reversed.has(change.version)) continue
      const run = course.runs.find(item => item.id === runId)
      // An AI that sends no job id is still shown. It cannot be undone as one job.
      const id = run?.id ?? `${course.id}:${actorId}`
      const job = jobs.get(id) ?? startJob(id, run, me, undone)
      job.steps.push(stepOf(change, course))
      jobs.set(id, job)
    }
  }
  return [...jobs.values()]
    .map(job => finishJob(job, now))
    .filter(job => now - job.lastAt < RECENT_MS)
    .sort((a, b) => Number(b.state === 'working') - Number(a.state === 'working') || b.lastAt - a.lastAt)
}

function startJob(id: string, run: WireRun | undefined, me: string | null, undone: ReadonlySet<string>): AiJob {
  return {
    id,
    aiName: run?.aiName?.trim() || 'Your AI',
    state: run?.status === 'running' ? 'working' : 'done',
    line: run?.summary?.trim() || run?.job?.trim() || null,
    startedAt: run?.startedAt ?? 0,
    lastAt: run?.endedAt ?? run?.startedAt ?? 0,
    steps: [],
    canUndo: Boolean(run && me && run.actorId === me),
    undone: undone.has(id),
  }
}

function stepOf(change: WireChange, course: CourseLog): AiStep {
  return {
    id: `${course.id}:${change.version}`,
    words: stepWords(change),
    place: stepPlace(change, course),
    at: change.createdAt,
    madeCourse: change.kind === 'create',
  }
}

function finishJob(job: AiJob, now: number): AiJob {
  const steps = job.steps.sort((a, b) => b.at - a.at)
  const lastAt = Math.max(job.lastAt, steps[0]?.at ?? 0)
  const quiet = job.state === 'working' && now - lastAt > QUIET_MS
  return {
    ...job,
    steps,
    lastAt,
    startedAt: job.startedAt || (steps.at(-1)?.at ?? 0),
    state: job.undone ? 'done' : quiet ? 'stopped' : job.state,
  }
}

/** Edits a person already took back one at a time. A redo puts the edit back in the list. */
function reversedVersions(changes: readonly WireChange[]): Set<number> {
  const reversed = new Set<number>()
  const target = new Map<number, number>()
  for (const change of changes) {
    if (change.undoes === null) continue
    if (change.kind === 'undo') {
      reversed.add(change.undoes)
      target.set(change.version, change.undoes)
    } else if (change.kind === 'redo') {
      const edit = target.get(change.undoes)
      if (edit !== undefined) reversed.delete(edit)
    }
  }
  return reversed
}
