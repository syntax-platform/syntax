// Runs a write-code page's solution against its tests, so a course never asks for something its own answer cannot
// do. The code is a stranger's, so it runs in QuickJS: a JavaScript engine of its own inside WebAssembly, with no
// files, no network, a memory limit and a deadline.
import variant from '@jitl/quickjs-wasmfile-release-sync'
import { newQuickJSWASMModuleFromVariant, shouldInterruptAfterDeadline } from 'quickjs-emscripten-core'
import { checkInput, type Checked } from '../parts/core/check-input.js'
import type { Kind } from '../parts/core/contract.js'
import { compile } from '../parts/code/compile.js'
import { HARNESS } from '../parts/code/harness.js'
import { asRun, readRun, TIME_LIMIT, wholeCode, type CodeRun, type CodeTask, type RawRun } from '../parts/code/run.js'
import { codeSignature, writeCodeFixes, writtenCode, type WriteCodeInput } from '../parts/write-code/declaration.js'
import { advice, type Problem } from '../problems.js'

const quickjs = await newQuickJSWASMModuleFromVariant(variant as unknown as Parameters<typeof newQuickJSWASMModuleFromVariant>[0])
const RUN_MS = 400

function runRaw(task: CodeTask, code: string): RawRun {
  const nothing = { printed: [], more: false, tests: [] }
  const built = compile(task.language, wholeCode(task, code))
  if (!built.ok) return { ...nothing, stopped: built.stopped }
  const vm = quickjs.newContext()
  try {
    vm.runtime.setMemoryLimit(8 * 1024 * 1024)
    vm.runtime.setMaxStackSize(256 * 1024)
    vm.runtime.setInterruptHandler(shouldInterruptAfterDeadline(Date.now() + RUN_MS))
    const job = JSON.stringify(JSON.stringify({ source: built.js, tests: task.tests }))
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

/** Run a learner's part against a page's tests, as the page itself would. */
export function runCode(task: CodeTask, code: string): CodeRun {
  return readRun(task, code, runRaw(task, code))
}

/** Check an author's page and run its solution. The result carries "worked", which says these exact tests were passed. */
export function checkCode(raw: unknown): Checked<WriteCodeInput> {
  const checked = checkInput({ input: writtenCode } as unknown as Kind<ReturnType<typeof writtenCode.parse>, unknown>, raw)
  if (!checked.ok) return checked
  const { input } = checked
  const refuse = (at: string, code: keyof typeof writeCodeFixes, message: string): Checked<WriteCodeInput> => {
    const problem: Problem = { at, message, ...advice(writeCodeFixes, code) }
    return { ok: false, fixes: [`${message} ${problem.fix}`], problems: [problem] }
  }
  const run = runCode({ ...input, tests: input.tests.map(({ hint, ...test }) => test) }, input.solution)
  if (!run.right) {
    const at = run.tests.findIndex(test => !test.ok)
    return refuse('solution', 'code-solution-fails', run.stopped || at < 0
      ? `The solution does not run. ${run.note}`
      : `The solution does not pass tests[${at}]. ${run.note.replace(/^\d+ of \d+ tests pass\. /, '')}${run.tests[at]!.printed !== null ? ` It printed ${JSON.stringify(run.tests[at]!.printed)}.` : ''}`)
  }
  if (runCode(input, input.code).right) return refuse('code', 'code-already-right', 'The starting code already passes every test, so there is nothing to write.')
  return { ok: true, input: { ...input, worked: { ran: codeSignature(input) } } }
}
