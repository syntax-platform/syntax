// The far side of program.ts: takes a job, does it, and says so.
import { workerData } from 'node:worker_threads'
import type { RawRun } from '../parts/code/run.js'
import { byThread } from './limit.js'
import { DONE, READY, RUNNING, type Answer, type Program, type Start } from './program.js'

export function works(work: (job: Program) => RawRun) {
  const { state, port } = workerData as Start
  const say = (now: number) => {
    Atomics.store(state, 0, now)
    Atomics.notify(state, 0)
  }
  port.on('message', (job: Program) => {
    say(RUNNING)
    let answer: Answer
    const began = byThread()
    try {
      answer = { done: work(job), spent: byThread() - began }
    } catch (error) { answer = { failed: String(error instanceof Error ? error.stack : error) } }
    port.postMessage(answer)
    say(DONE)
  })
  say(READY)
}
