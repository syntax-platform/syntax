// How long a stranger's program may run while a page is worked out. What counts is the work it makes the processor do,
// so a computer that is busy with other things never refuses a program that is good. The clock stands behind it, for one
// that waits without working.
const CLOCK_MS = 3000

/** What this thread has worked, or the whole program where Node is too old to say. */
const worked = (): number => {
  const { user, system } = process.threadCpuUsage?.() ?? process.cpuUsage()
  return (user + system) / 1000
}

/** Asked again and again as something runs: whether it has had its time. */
export function limitOf(workMs: number, clockMs = CLOCK_MS): () => boolean {
  const work = worked() + workMs
  const clock = Date.now() + clockMs
  return () => Date.now() > clock || worked() > work
}
