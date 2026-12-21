// Turns each course's saved changes and runs (a run is one AI job) into the jobs a person sees.
import type { JobState } from '@syntax-platform/course/actions'
import { stepPlace, stepWords } from './stepWords'
import type { AiJob, AiStep } from './types'
import type { WireChange, WireOutline, WireRun } from './wire'

/** Older work has left the panel. */
export const RECENT_MS = 24 * 60 * 60_000
/**
 * How long a run that was cut off may say Stopped. Only the newest run on a course ever says it: an older cut-off run
 * (a restart, a closed chat) is just past work, so Create never says the AI stopped while a newer one is going.
 */
export const STOPPED_SHOWS_MS = 15 * 60_000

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
    const newest = newestRun(course.runs)
    for (const change of course.changes) {
      const { kind, runId, id: actorId } = change.actor
      if (kind === 'person' || (change.kind !== 'edit' && change.kind !== 'create')) continue
      if (reversed.has(change.version)) continue
      const run = course.runs.find(item => item.id === runId)
      // An AI that sends no job id is still shown. It cannot be undone as one job.
      const id = run?.id ?? `${course.id}:${actorId}`
      const job = jobs.get(id) ?? startJob(id, run, me, undone, run !== undefined && run === newest, now)
      job.steps.push(stepOf(change, course))
      jobs.set(id, job)
    }
  }
  return [...jobs.values()]
    .map(job => finishJob(job))
    .filter(job => now - job.lastAt < RECENT_MS)
    .sort((a, b) => Number(b.state === 'working') - Number(a.state === 'working') || b.lastAt - a.lastAt)
}

function runStateOf(status: string | undefined): JobState {
  if (status === 'working') return 'working'
  if (status === 'stopped') return 'stopped'
  return 'finished'
}

function newestRun(runs: readonly WireRun[]): WireRun | undefined {
  let newest: WireRun | undefined
  for (const run of runs) if (!newest || lastOf(run) > lastOf(newest)) newest = run
  return newest
}

const lastOf = (run: WireRun) => run.endedAt ?? run.updatedAt ?? run.startedAt ?? 0

function startJob(id: string, run: WireRun | undefined, me: string | null, undone: ReadonlySet<string>, isNewest: boolean, now: number): AiJob {
  const lastAt = run ? lastOf(run) : 0
  const state = runStateOf(run?.status)
  return {
    id,
    aiName: run?.aiName?.trim() || 'Your AI',
    state: state === 'stopped' && !(isNewest && now - lastAt < STOPPED_SHOWS_MS) ? 'finished' : state,
    line: run?.summary?.trim() || run?.job?.trim() || null,
    startedAt: run?.startedAt ?? 0,
    lastAt,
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

function finishJob(job: AiJob): AiJob {
  const steps = job.steps.sort((a, b) => b.at - a.at)
  const lastAt = Math.max(job.lastAt, steps[0]?.at ?? 0)
  return {
    ...job,
    steps,
    lastAt,
    startedAt: job.startedAt || (steps.at(-1)?.at ?? 0),
    state: job.undone ? 'finished' : job.state,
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
