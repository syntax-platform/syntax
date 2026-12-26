// The far side of apart.ts: works out one page or course after another.
import { parentPort, workerData, type MessagePort } from 'node:worker_threads'
import { shownCodeProblems, workCourse, workPage } from './index.js'
import { beforeLarge, onSpent } from './program.js'
import { askBy, asks, type Work } from './seal.js'
import { knowProved, onProved } from './workspace.js'

export interface Setup { large: boolean; state: Int32Array; port: MessagePort }
export type Said = { at: string } | { spent: number } | { proved: string } | { sealed: Work } | { large: true } | { done: unknown } | { failed: string }

const { large, state, port } = workerData as Setup
const say = (said: Said) => parentPort!.postMessage(said)
/** It needs a large language, and this is not the thread that may start one. */
class Large extends Error {}

beforeLarge(() => { if (!large) throw new Large() })
onSpent(spent => say({ spent }))
onProved(proved => say({ proved }))
// The server itself holds the sealed process, so that it can end it while this thread stands still.
askBy(asks(state, port, sealed => say({ sealed })))

const DOES = {
  page: workPage,
  course: (input: unknown) => workCourse(input, at => say({ at }), true),
  shown: shownCodeProblems,
}
export type Jobs = typeof DOES

parentPort!.on('message', ({ does, args, proved }: { does: keyof Jobs; args: unknown[]; proved: string[] }) => {
  knowProved(proved)
  try {
    say({ done: (DOES[does] as (...given: unknown[]) => unknown)(...args) })
  } catch (error) {
    say(error instanceof Large ? { large: true } : { failed: String(error instanceof Error ? error.stack : error) })
  }
})
