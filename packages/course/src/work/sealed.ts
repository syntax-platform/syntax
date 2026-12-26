// A process of its own for full Python: its engine is large and is not ours, so nothing is trusted to keep a program in.
// It is started without the server's environment, may read only the files named by `full.ts`, and may neither write,
// reach the network nor start anything. In it the program runs in a bare realm (realm.ts) that text cannot become code in.
// It takes its jobs on its way in, says what came of them, and ends.
import { randomBytes } from 'node:crypto'
import { readFileSync, writeSync } from 'node:fs'
import { createContext, runInContext } from 'node:vm'
import { PYTHON_FULL_ENGINE } from '../languages/python-full/engine.js'
import { byAll, limitOf } from './limit.js'
import { REALM, STARTED } from './realm.js'

export interface SealedJobs { files: string[]; jobs: object[]; workMs: number }
export type SealedAnswer = ({ done: unknown[] } | { failed: string }) & { spent: number }

const { files, jobs, workMs } = JSON.parse(readFileSync(0, 'utf8')) as SealedJobs
const kept = new Map(files.map(name => [name, readFileSync(new URL(`../../python-full/${name}`, import.meta.url))]))
const realm = createContext(Object.create(null) as object, { codeGeneration: { strings: false, wasm: true } })

let started = false
let late = () => false
const say = (answer: Omit<{ done?: unknown[]; failed?: string }, never>) => {
  const all = Buffer.from(JSON.stringify({ ...answer, spent: byAll() }))
  for (let at = 0; at < all.length;) at += writeSync(1, all, at)
  process.exit(0)
}
const whileStarting = <T>(work: () => T): T => {
  if (started) throw new Error('closed')
  return work()
}
// Only numbers and text go back, but for what the realm itself made. What comes in is never asked for a method of its own.
const host = {
  now: () => performance.now(),
  late: () => (late() ? 1 : 0),
  random: (count: number) => randomBytes(Math.min(Number(count) || 0, 65_536)).toString('latin1'),
  decode: (bytes: Uint8Array, kind: string) => new TextDecoder(kind).decode(bytes),
  encode: (text: string) => Buffer.from(text, 'utf8').toString('latin1'),
  compile: (text: string) => whileStarting(() => runInContext(text, realm) as unknown),
  size: (name: string) => whileStarting(() => kept.get(name)!.length),
  read: (name: string, into: Uint8Array) => whileStarting(() => { Uint8Array.prototype.set.call(into, kept.get(name)!) }),
  ready: () => {
    started = true
    writeSync(1, STARTED)
  },
  begin: () => { late = limitOf(workMs, workMs * 8, byAll) },
  answer: (text: string) => say({ done: JSON.parse(text) as unknown[] }),
  failed: (text: string) => say({ failed: text }),
}
const start = (runInContext(REALM, realm) as (outside: typeof host) => (engine: string, names: string, jobs: string) => void)(host)
start(PYTHON_FULL_ENGINE, JSON.stringify(files), JSON.stringify(jobs))
