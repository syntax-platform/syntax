// A process of its own for a language whose engine is large: Java's compiler with what it makes, and full Python.
// It is started without the server's environment, may read only the files named by `seal.ts`, and may neither write nor
// start anything. Node's permissions close the network too, from Node 25; an older one leaves it open to this file. The
// programs are not in this file but in a bare realm (realm.ts) without Node, where there is nothing to reach a network
// with and text cannot become code, so that holds in every Node.
// It is asked a line at a time, and says a line for each thing that came of it, until nobody asks any more.
import { randomBytes } from 'node:crypto'
import { readFileSync, statSync, writeSync } from 'node:fs'
import { createInterface } from 'node:readline'
import { setFlagsFromString } from 'node:v8'
import { createContext, runInContext } from 'node:vm'
import { JAVA_ENGINE } from '../languages/java/engine.js'
import { FIRST_JAVA, RUN_CLASS, runJava, type JavaJob, type Made, type Ran } from '../languages/java/program.js'
import { PYTHON_FULL_ENGINE } from '../languages/python-full/engine.js'
import type { RawRun } from '../parts/code/run.js'
import { byAll, byThread, limitOf } from './limit.js'
import { REALM } from './realm.js'

/** What it is, said once: the files its engine asks for by name, and where they are in this package. */
export interface Sealed { language: 'java' | 'python'; files: Record<string, string>; mostBytes: number }
/** Programs to run one after another. `limit` is how long each may take. */
export interface Asked { jobs: object[]; limit: number }
/** `ready`: the engine is there. `within`: it is to be ended if it has said nothing more by then. `failed`: the fault is
 *  the engine's, and not a program's. `over`: all that was asked has been answered. */
export type Told = { ready: true } | { within: number } | { done: RawRun; spent: number } | { failed: string } | { over: true }

const tell = (told: Told) => {
  const all = Buffer.from(JSON.stringify(told) + '\n')
  for (let at = 0; at < all.length;) at += writeSync(1, all, at)
}
/** The compiler takes a while on a busy computer. */
const MAKE_MS = 40_000
/** How long a Java program has after its time to be ended. It asks nobody for the time. */
const MARGIN_MS = 250
/** Python looks at the time by itself and ends a program much sooner, but for one that cannot be interrupted. */
const RUNNING_MS = 12_000

/** Asks the engine, in text. */
type Ask = (asked: string) => Promise<string>
interface Language { engine: string; /** In the realm: of the engine and the way out, what answers a question. */ open: string; run(job: object, limit: number, ask: Ask): Promise<RawRun>; /** What a job has worked. */ worked(): number }

let hear: (ran: { start: number; ran: Ran }) => void = () => undefined
let late = () => false
const LANGUAGES: Record<Sealed['language'], Language> = {
  java: {
    engine: JAVA_ENGINE,
    // Node makes the compiler itself quicker in other threads meanwhile. That is not the lesson's work.
    worked: byThread,
    // The first program takes the longest to make and to start. That is not a course's time.
    open: String.raw`(function (java, outside) {
      var program = null
      return java.start().then(function () { return java.make(${JSON.stringify({ main: RUN_CLASS, files: FIRST_JAVA })}) }).then(function (made) {
        return java.run({ program: made.program, starts: [['program', '']] }, function () {})
      }).then(function () {
        return function (asked) {
          var job = JSON.parse(asked)
          if (job.files) return java.make(job).then(function (made) { program = made.program; return JSON.stringify({ said: made.said, program: !!program }) })
          return java.run({ program: program, starts: job.starts }, function (ran) { outside.heard(JSON.stringify(ran)) }).then(function () { return '' })
        }
      })
    })`,
    run: (job, limit, ask) => runJava(job as JavaJob, {
      async make(files) {
        tell({ within: MAKE_MS })
        return JSON.parse(await ask(JSON.stringify({ files, main: RUN_CLASS }))) as Made
      },
      async run(_, starts, tellRan) {
        hear = ({ start, ran }) => { if (!ran.going) tellRan(start, ran) }
        tell({ within: limit + MARGIN_MS })
        await ask(JSON.stringify({ starts }))
        tell({ within: MAKE_MS })
      },
    }),
  },
  python: {
    engine: PYTHON_FULL_ENGINE,
    worked: byAll,
    open: String.raw`(function (python, outside) {
      return python.then(function (run) {
        return function (asked) { return JSON.stringify(run(JSON.parse(asked), function () {}, function () { return outside.late() === 1 })) }
      })
    })`,
    async run(job, limit, ask) {
      tell({ within: RUNNING_MS })
      late = limitOf(limit, limit * 8, byAll)
      return JSON.parse(await ask(JSON.stringify(job))) as RawRun
    },
  },
}

// With this step on, the V8 of Node 26 (14.6) makes wrong code of Java's compiler once it has run a while, and the compiler
// stops with "array element access out of bounds".
setFlagsFromString('--no-turboshaft-wasm-load-elimination')

let settle: { answer(text: string): void; failed(text: string): void } = { answer: () => undefined, failed: text => { tell({ failed: text }); process.exit(0) } }
let started: (ask: Ask) => void
const ready = new Promise<Ask>(resolve => { started = resolve })
let starting = true
const whileStarting = <T>(work: () => T): T => {
  if (!starting) throw new Error('closed')
  return work()
}
const lines = createInterface({ input: process.stdin })[Symbol.asyncIterator]()
const { language, files, mostBytes } = JSON.parse((await lines.next()).value as string) as Sealed
const { engine, open, run, worked } = LANGUAGES[language]
const realm = createContext(Object.create(null) as object, { codeGeneration: { strings: false, wasm: true } })
const at = (name: string) => new URL(`../../${files[name]}`, import.meta.url)
// Only numbers and text go back, but for what the realm itself made. What comes in is never asked for a method of its own.
const host = {
  now: () => performance.now(),
  late: () => (late() ? 1 : 0),
  random: (count: number) => randomBytes(Math.min(Number(count) || 0, 65_536)).toString('latin1'),
  decode: (bytes: Uint8Array, kind: string) => new TextDecoder(kind).decode(bytes),
  encode: (text: string) => Buffer.from(text, 'utf8').toString('latin1'),
  compile: (text: string) => whileStarting(() => runInContext(text, realm) as unknown),
  size: (name: string) => whileStarting(() => statSync(at(name)).size),
  read: (name: string, into: Uint8Array) => whileStarting(() => { Uint8Array.prototype.set.call(into, readFileSync(at(name))) }),
  ready: (ask: (asked: string) => void) => {
    whileStarting(() => { starting = false })
    started(asked => new Promise((answer, reject) => {
      settle = { answer, failed: text => reject(new Error(text)) }
      ask(asked)
    }))
  },
  heard: (text: string) => { hear(JSON.parse(text) as { start: number; ran: Ran }) },
  answer: (text: string) => { settle.answer(text) },
  failed: (text: string) => { settle.failed(text) },
}
const start = (runInContext(REALM, realm) as (outside: typeof host) => (engine: string, open: string, names: string, mostBytes: number) => void)(host)
start(engine, open, JSON.stringify(Object.keys(files)), mostBytes)
const ask = await ready
tell({ ready: true })
for await (const line of { [Symbol.asyncIterator]: () => lines }) {
  const { jobs, limit } = JSON.parse(line) as Asked
  for (const job of jobs) {
    const before = worked()
    try {
      tell({ done: await run(job, limit, ask), spent: worked() - before })
    } catch (error) {
      tell({ failed: String(error instanceof Error ? error.stack : error) })
      process.exit(0)
    }
  }
  tell({ over: true })
}
process.exit(0)
