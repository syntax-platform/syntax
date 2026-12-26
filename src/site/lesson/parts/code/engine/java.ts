// Java on the page. The compiler is started once and kept: it is large, and it never runs what it makes. A program runs
// in a worker of its own each time, so one without an end is cut off and the compiler is still there.
import { JAVA_ENGINE } from '@syntax-platform/course/languages/java/engine'
import { FIRST_JAVA, RUN_CLASS, runJava, type JavaFile, type JavaHost, type Made, type Ran } from '@syntax-platform/course/languages/java/program'
import compiler from '@syntax-platform/course/java/compiler.wasm?url'
import library from '@syntax-platform/course/java/library.bin?url'
import classes from '@syntax-platform/course/java/classes.bin?url'
import runtime from '@syntax-platform/course/java/runtime.js?raw'
import traces from '@syntax-platform/course/java/traces.wasm?url'
import { fetchPart, run, start, type Ended, type Kit } from './box'
import { TooOld, type Language } from './language'
import { madeAhead } from './madeAhead'
import { asRaw, gather } from './raw'

/** How large each file is, for how much of it has come. */
export const JAVA_SIZES = { compiler: 4858640, classes: 2440417, library: 145452, traces: 48583 }
const FILES = { compiler, classes, library, traces }
type Name = keyof typeof FILES
const small = new TextEncoder().encode(runtime)

/** Several files told as one. */
async function fetchAll(names: readonly Name[], onProgress?: (part: number) => void): Promise<Record<string, ArrayBuffer>> {
  const come = names.map(() => 0)
  const whole = names.reduce((sum, name) => sum + JAVA_SIZES[name], 0)
  const got = await Promise.all(names.map((name, n) => fetchPart(FILES[name], JAVA_SIZES[name], part => {
    come[n] = part * JAVA_SIZES[name]
    onProgress?.(come.reduce((sum, one) => sum + one, 0) / whole)
  })))
  return { 'runtime.js': small.slice().buffer, ...Object.fromEntries(names.map((name, n) => [`${name}.bin`, got[n]!])) }
}

const FIRST = JSON.stringify({ main: RUN_CLASS, files: FIRST_JAVA })
const maker: Kit = {
  name: 'java',
  // The first program takes the longest to make, so one is made before it is called ready.
  boot: `(parts => { const java = (${JAVA_ENGINE})(parts); let line = Promise.resolve(); const make = job => line = line.then(() => java.make(job)); return java.start().then(() => make(${FIRST}).catch(() => 0)).then(() => make) })`,
  parts: onProgress => fetchAll(['compiler', 'classes', 'library'], onProgress),
  keeps: true,
}
const runner: Kit = {
  name: 'java-run',
  boot: `(parts => { const java = (${JAVA_ENGINE})(parts); return (job, step) => java.run(job, step) })`,
  parts: () => fetchAll(['traces']),
}
/** javac answers in a moment. This is for a phone that is busy, or one that makes its first program. */
const MAKE_MS = 30_000

/** WebAssembly with things of its own to clean up, which Java stands on: a small module that makes one such thing. */
const NEW_ENOUGH = Uint8Array.of(0, 97, 115, 109, 1, 0, 0, 0, 1, 5, 1, 95, 1, 120, 0)
export const runsJava = (): boolean => typeof WebAssembly === 'object' && WebAssembly.validate(NEW_ENOUGH)

type Cut = Extract<Ended<Made>, { cut: unknown }>
const isMade = (ended: Ended<Made>): boolean => 'done' in ended
/** Not stopped with the run that asked: the next one may ask for the same program. The compiler answers one at a time. */
const makes = madeAhead((files: JavaFile[]) => run<Made>(maker, { files, main: RUN_CLASS }, { limit: MAKE_MS }), isMade)
/** Whoever stops a run is let go at once. */
const orHalted = (work: Promise<Ended<Made>>, signal?: AbortSignal) => signal ? Promise.race([work, new Promise<Cut>(resolve => {
  if (signal.aborted) resolve({ cut: 'halted' })
  signal.addEventListener('abort', () => resolve({ cut: 'halted' }), { once: true })
})]) : work

export const java: Language = {
  async load(onProgress) {
    if (!runsJava()) throw new TooOld()
    await Promise.all([start(maker, onProgress), start(runner)])
  },
  async prepare(job) {
    const host: JavaHost = {
      async make(files) {
        const ended = await makes(files)
        if ('done' in ended) return ended.done
        throw new Error(ended.cut)
      },
      run: async () => undefined,
    }
    await runJava(job, host).catch(() => undefined)
  },
  async run(job, watch) {
    const heard = gather(watch)
    /** Why it was cut off from outside, for `asRaw`. */
    let cut: 'late' | 'halted' | 'failed' | null = null
    const stopped = <T>(ended: { cut: 'late' | 'halted' | 'failed' } | { done: T }): T => {
      if ('done' in ended) return ended.done
      cut = ended.cut
      throw new Error(ended.cut)
    }
    const host: JavaHost = {
      make: async files => stopped(await orHalted(makes(files), watch.signal)),
      async run(program, starts, hear) {
        stopped(await run<boolean, { start: number; ran: Ran }>(runner, { program, starts }, { limit: watch.limit, signal: watch.signal, onStep: ({ start: at, ran }) => hear(at, ran) }))
      },
    }
    try { return asRaw({ done: await runJava(job, host, heard.watch.onStep) }, heard) } catch (error) {
      if (cut) return asRaw({ cut }, heard)
      throw error
    }
  },
}
