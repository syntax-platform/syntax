import { describe, expect, it } from 'vitest'
import { buildJobs, STOPPED_SHOWS_MS, type CourseLog } from '../ai/jobs'
import type { WireChange, WireRun } from '../ai/wire'

const NOW = 10 * 60 * 60_000

function run(id: string, status: string, at: number): WireRun {
  return { id, actorId: 'me', aiName: 'Claude', job: null, status, summary: null, startedAt: at - 1000, updatedAt: at, endedAt: status === 'working' ? null : at }
}

function change(version: number, runId: string, at: number): WireChange {
  return { version, kind: 'edit', actor: { kind: 'ai', id: 'claude', runId }, summary: 'Added a page', ops: [], createdAt: at, undoes: null } as unknown as WireChange
}

function course(id: string, runs: WireRun[]): CourseLog {
  return { id, name: id, version: runs.length, outline: null, runs, changes: runs.map((item, i) => change(i + 1, item.id, item.updatedAt!)) }
}

const states = (courses: CourseLog[]) => Object.fromEntries(buildJobs(courses, 'me', new Set(), NOW).map(job => [job.id, job.state]))

describe('what Create says the AI is doing', () => {
  it('an older cut-off run never says Stopped once a newer run on that course has come', () => {
    expect(states([course('c1', [run('old', 'stopped', NOW - 5 * 60_000), run('new', 'finished', NOW - 60_000)])])).toEqual({ old: 'finished', new: 'finished' })
  })

  it('the newest run that was cut off says Stopped for a while, then is just past work', () => {
    expect(states([course('c1', [run('cut', 'stopped', NOW - 60_000)])])).toEqual({ cut: 'stopped' })
    expect(states([course('c1', [run('cut', 'stopped', NOW - STOPPED_SHOWS_MS - 1)])])).toEqual({ cut: 'finished' })
  })

  it('working is taken from the server as it is', () => {
    expect(states([course('c1', [run('old', 'stopped', NOW - 120_000), run('now', 'working', NOW - 10_000)])])).toEqual({ old: 'finished', now: 'working' })
  })
})
