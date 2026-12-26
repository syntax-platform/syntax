// The far side of apart.ts: works out one page or course after another.
import { parentPort, threadId, workerData } from 'node:worker_threads'
import { askBefore, Taken } from './full.js'
import { shownCodeProblems, workCourse, workPage } from './index.js'
import { onSpent } from './program.js'

const { turn } = workerData as { turn: Int32Array }
// Its turn lasts until the job is over (apart.ts).
askBefore(() => {
  const had = Atomics.compareExchange(turn, 0, 0, threadId)
  if (had === 0) parentPort!.postMessage({ took: true })
  return had === 0 || had === threadId
})
onSpent(spent => parentPort!.postMessage({ spent }))

const DOES = {
  page: workPage,
  course: (input: unknown) => workCourse(input, at => parentPort!.postMessage({ at }), true),
  shown: shownCodeProblems,
}
export type Jobs = typeof DOES

parentPort!.on('message', ({ does, args }: { does: keyof Jobs; args: unknown[] }) => {
  try {
    parentPort!.postMessage({ done: (DOES[does] as (...given: unknown[]) => unknown)(...args) })
  } catch (error) {
    parentPort!.postMessage(error instanceof Taken ? { taken: true } : { failed: String(error instanceof Error ? error.stack : error) })
  }
})
