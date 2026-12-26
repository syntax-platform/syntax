// The far side of program.ts, for each kind of thread: takes a job, does it, and says so.
import { workerData } from 'node:worker_threads'
import { byThread } from './limit.js'
import { DONE, READY, RUNNING, spent, type Answer, type Spent, type Start } from './program.js'

export function works<Job, Result>(what: keyof Spent, work: (job: Job) => Result | Promise<Result>) {
  const { state, port } = workerData as Start
  const say = (now: number) => {
    Atomics.store(state, 0, now)
    Atomics.notify(state, 0)
  }
  port.on('message', async (job: Job) => {
    say(RUNNING)
    let answer: Answer<Result>
    const [began, before] = [byThread(), { ...spent }]
    try {
      const done = await work(job)
      // Its own work, and that of the threads it asked.
      const used = { running: spent.running - before.running, making: spent.making - before.making }
      used[what] += byThread() - began
      answer = { done, spent: used }
    } catch (error) { answer = { failed: String(error instanceof Error ? error.stack : error) } }
    port.postMessage(answer)
    say(DONE)
  })
  say(READY)
}
