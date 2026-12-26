// The far side of apart.ts: works out one page or course after another.
import { parentPort } from 'node:worker_threads'
import { shownCodeProblems, workCourse, workPage } from './index.js'
import { onSpent } from './program.js'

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
    parentPort!.postMessage({ failed: String(error instanceof Error ? error.stack : error) })
  }
})
