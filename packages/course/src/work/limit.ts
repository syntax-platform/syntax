// How long a stranger's program may run while a page is worked out. What counts is the work it makes the processor do,
// so a computer that is busy with other things never refuses a program that is good. The clock stands behind it, for one
// that waits without working.
export const CLOCK_MS = 3000

const spent = ({ user, system }: NodeJS.CpuUsage) => (user + system) / 1000
/** What this thread has worked, or the whole program where Node is too old to say. */
export const byThread = () => spent(process.threadCpuUsage?.() ?? process.cpuUsage())
/** What all threads have worked together. No single one of them has worked more. */
export const byAll = () => spent(process.cpuUsage())

/** Asked again and again as something runs: whether it has had its time. */
export function limitOf(workMs: number, clockMs = CLOCK_MS, worked = byThread): () => boolean {
  const work = worked() + workMs
  const clock = Date.now() + clockMs
  return () => Date.now() > clock || worked() > work
}
