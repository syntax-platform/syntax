// How long a stranger's program may run while a page is worked out. What counts is the work it makes the processor do,
// so a computer that is busy with other things never refuses a program that is good. The clock stands behind it, for one
// that waits without working.
import type { Worker } from 'node:worker_threads'

export const CLOCK_MS = 3000

const spent = ({ user, system }: NodeJS.CpuUsage) => (user + system) / 1000
/** What this thread has worked, or the whole program where Node is too old to say. */
export const byThread = () => spent(process.threadCpuUsage?.() ?? process.cpuUsage())
/** What all threads have worked together. No single one of them has worked more. */
export const byAll = () => spent(process.cpuUsage())

/** Asked again and again as something runs: whether it has had its time. */
export function limitOf(workMs: number, clockMs = CLOCK_MS, worked = byThread, now = Date.now): () => boolean {
  const work = worked() + workMs
  const clock = now() + clockMs
  return () => now() > clock || worked() > work
}

/** How often a thread is asked for its work. */
const ASK_MS = 500
/** Calls `late` once a thread has worked for `workMs`, or by the clock behind it. `more` is work it had others do. Where
 *  Node is too old to say what a thread worked, the clock is as short as the work. Gives back what ends the watching. */
export function watch(worker: Worker, workMs: number, clockMs: number, late: () => void, more = () => 0): () => void {
  const says: boolean = 'cpuUsage' in worker
  let over = false
  let asks: NodeJS.Timeout | undefined
  const end = () => {
    over = true
    clearTimeout(asks)
    clearTimeout(clock)
  }
  const stop = () => {
    if (over) return
    end()
    late()
  }
  const clock = setTimeout(stop, says ? clockMs : Math.min(workMs, clockMs))
  // A thread that has not started yet, or has just ended, has no answer.
  const worked = () => worker.cpuUsage().then(spent, () => 0)
  const look = async (before: number) => {
    if (await worked() - before + more() > workMs) stop()
    else if (!over) asks = setTimeout(look, ASK_MS, before)
  }
  if (says) void worked().then(look)
  return end
}
