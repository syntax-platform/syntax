// The far side of apart.ts: works out one page or course after another.
import { parentPort, receiveMessageOnPort, workerData, type MessagePort } from 'node:worker_threads'
import { runBy, type Ended, type FullPython } from './full.js'
import { shownCodeProblems, workCourse, workPage } from './index.js'
import { beforeLarge, onSpent } from './program.js'
import { knowProved, onProved } from './workspace.js'

export interface Setup { large: boolean; state: Int32Array; port: MessagePort }
export type Said = { at: string } | { spent: number } | { proved: string } | { python: FullPython } | { large: true } | { done: unknown } | { failed: string }

const { large, state, port } = workerData as Setup
const say = (said: Said) => parentPort!.postMessage(said)
/** It needs a large language, and this is not the thread that may start one. */
class Large extends Error {}

beforeLarge(() => { if (!large) throw new Large() })
onSpent(spent => say({ spent }))
onProved(proved => say({ proved }))
// The server itself starts Python, so that it can end it while this thread stands still.
runBy(python => {
  Atomics.store(state, 0, 0)
  say({ python })
  Atomics.wait(state, 0, 0)
  return receiveMessageOnPort(port)!.message as Ended
})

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
