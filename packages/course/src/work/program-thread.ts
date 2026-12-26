// The far side of program.ts: runs one program after another.
import { workerData } from 'node:worker_threads'
import { runHere } from './engines.js'
import { DONE, READY, RUNNING, type Program, type Start } from './program.js'

const { state, port } = workerData as Start
const say = (now: number) => {
  Atomics.store(state, 0, now)
  Atomics.notify(state, 0)
}
port.on('message', (program: Program) => {
  say(RUNNING)
  let answer
  try { answer = { run: runHere(program) } } catch (error) { answer = { failed: String(error instanceof Error ? error.stack : error) } }
  port.postMessage(answer)
  say(DONE)
})
// The first run of an engine is slow. That is not the program's time either.
runHere({ language: 'javascript', source: 'const one = () => 1', tests: [{ run: 'one()', gives: 1 }] })
runHere({ language: 'python', source: 'def one():\n    return 1', tests: [{ run: 'one()', gives: 1 }] })
say(READY)
