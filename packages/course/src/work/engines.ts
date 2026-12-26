// Runs a stranger's program. JavaScript runs in QuickJS: an engine of its own inside WebAssembly, with no files, no
// network and a memory limit. Python can reach nothing here but its time limit. Java can reach nothing that a plain
// program does not need (languages/java/engine.ts). Only program-thread.ts loads this.
import { readFileSync } from 'node:fs'
import variant from '@jitl/quickjs-wasmfile-release-sync'
import { newQuickJSWASMModuleFromVariant } from 'quickjs-emscripten-core'
import { HARNESS } from '../parts/code/harness.js'
import { PYTHON_HARNESS } from '../parts/code/python-harness.js'
import type { Ran } from '../languages/java/program.js'
import { asRun, TIME_LIMIT, type RawRun } from '../parts/code/run.js'
import { javaHere } from './engines-java.js'
import { limitOf } from './limit.js'
import type { JavaStarts, Program } from './program.js'

const quickjs = await newQuickJSWASMModuleFromVariant(variant as unknown as Parameters<typeof newQuickJSWASMModuleFromVariant>[0])
type Python = (module: WebAssembly.Module, job: object, emit: () => void, late: () => boolean) => unknown
const python = { module: new WebAssembly.Module(readFileSync(new URL('../../python/python.wasm', import.meta.url))), run: (0, eval)(PYTHON_HARNESS) as Python }

/** Both ask for their time as they go. One that is busy inside a single step does not, and is ended from outside. */
export function runHere({ language, source, files, tests, each, workMs }: Program): RawRun {
  const late = limitOf(workMs)
  if (language === 'python') return asRun(python.run(python.module, { source, files, tests, each }, () => undefined, late))
  const nothing = { printed: [], more: false, tests: [] }
  const vm = quickjs.newContext()
  try {
    vm.runtime.setMemoryLimit(8 * 1024 * 1024)
    vm.runtime.setMaxStackSize(256 * 1024)
    vm.runtime.setInterruptHandler(late)
    const job = JSON.stringify(JSON.stringify({ source, tests }))
    const started = vm.evalCode(`${HARNESS}(JSON.parse(${job}), () => {}).then(run => { globalThis.answer = JSON.stringify(run) }); 0`, 'harness.js')
    if (started.error) {
      started.error.dispose()
      return { ...nothing, stopped: TIME_LIMIT }
    }
    started.value.dispose()
    const jobs = vm.runtime.executePendingJobs()
    if (jobs.error) jobs.error.dispose()
    const answer = vm.getProp(vm.global, 'answer')
    const text = vm.typeof(answer) === 'string' ? vm.getString(answer) : null
    answer.dispose()
    return text === null ? { ...nothing, stopped: TIME_LIMIT } : asRun(JSON.parse(text))
  } finally {
    try { vm.dispose() } catch { /* A program cut off in the middle can leave values behind. Its memory is its own. */ }
  }
}

let java: ReturnType<typeof javaHere> | null = null
/** Starts a made Java program once for each. It asks nobody for the time, and is ended from outside. */
export async function startHere({ made, starts }: JavaStarts): Promise<Ran[]> {
  java ??= javaHere(['traces'])
  const all: Ran[] = []
  await java.run({ program: made, starts }, ({ start, ran }) => { all[start] = ran })
  return all
}
