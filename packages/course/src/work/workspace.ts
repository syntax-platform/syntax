// Proves a workspace before a learner sees it: the solution passes every test, the code it starts with does not, and
// the words do not give the answer away.
import { createHash } from 'node:crypto'
import { rulesOf, type WorkLanguage } from '../languages/index.js'
import { checkInput, type Checked } from '../parts/core/check-input.js'
import type { Kind } from '../parts/core/contract.js'
import type { CodeRun, RawRun } from '../parts/code/run.js'
import { taskOfWorkspace, workspaceFixes, workspaceSignature, writtenWorkspace, type WorkspaceInput } from '../parts/workspace/declaration.js'
import { jobOf, readWork, solvedFiles, startFiles, type WorkFiles, type WorkTask } from '../parts/workspace/run.js'
import { readTeach } from '../parts/workspace/teach.js'
import { advice, type Problem } from '../problems.js'
import { runJavaProgram, runProgram } from './program.js'

/** How each language is proved here. */
const PROOFS: Record<WorkLanguage, (job: ReturnType<typeof jobOf> & { tests: WorkTask['tests'] }, limit: number) => RawRun> = {
  python: (job, workMs) => runProgram({ language: 'python', ...job, workMs }),
  java: runJavaProgram,
}

/** Runs the learner's files against the tests, as the page itself would. */
export const runWorkspace = (task: WorkTask, files: WorkFiles): CodeRun =>
  readWork(task, files, PROOFS[task.language]({ ...jobOf(task, files), tests: task.tests }, rulesOf(task.language).limits.proof))

/** Code as it counts: without comments, empty lines and the spaces in it. */
const bare = (code: string) => code.split('\n').map(line => line.replace(/#.*|\/\/.*/, '').replace(/\s+/g, '')).filter(Boolean)

/** Whether a sample holds all the lines that make the solution out of the start. */
function givesAway(input: { teach: string; files: readonly { code: string; solution?: string }[] }): boolean {
  const samples = readTeach(input.teach).flatMap(block => (block.type === 'code' ? [bare(block.code)] : []))
  const lines = input.files.flatMap(file => {
    const start = bare(file.code)
    return file.solution === undefined ? [] : bare(file.solution).filter(line => !start.includes(line))
  })
  return lines.length > 0 && samples.some(sample => lines.every(line => sample.includes(line)))
}

/** What passed, so that a course sent again proves only what is new in it. A new version of a language proves all anew. */
const proved = new Set<string>()
const MOST_PROVED = 1000
const provedAs = (input: { language: WorkLanguage }) => createHash('sha256').update(JSON.stringify([rulesOf(input.language).version, input])).digest('base64')

export function checkWorkspace(raw: unknown): Checked<WorkspaceInput> {
  const checked = checkInput({ input: writtenWorkspace } as unknown as Kind<ReturnType<typeof writtenWorkspace.parse>, unknown>, raw)
  if (!checked.ok) return checked
  const { input } = checked
  const mark = provedAs(input)
  const passes = (): Checked<WorkspaceInput> => ({ ok: true, input: { ...input, worked: { ran: workspaceSignature(input), on: rulesOf(input.language).version } } })
  if (proved.has(mark)) return passes()
  const task = taskOfWorkspace(input)
  const refuse = (at: string, code: keyof typeof workspaceFixes, message: string): Checked<WorkspaceInput> => {
    const problem: Problem = { at, message, ...advice(workspaceFixes, code) }
    return { ok: false, fixes: [`${message} ${problem.fix}`], problems: [problem] }
  }
  const solved = input.files.findIndex(file => file.solution !== undefined)
  // Without the author's hints, so that it is told what really happened.
  const run = runWorkspace({ ...task, tests: task.tests.map(({ hint, hidden, ...test }) => test) }, solvedFiles(task))
  if (!run.right) {
    const at = run.tests.findIndex(test => !test.ok)
    const { note } = run
    return refuse(`files[${solved}].solution`, 'workspace-solution-fails', run.stopped || at < 0
      ? `The solution does not run. ${note}`
      : `The solution does not pass tests[${at}]. ${note.replace(/^\d+ of \d+ tests pass\. /, '')}${run.tests[at]!.printed !== null ? ` It printed ${JSON.stringify(run.tests[at]!.printed)}.` : ''}`)
  }
  if (runWorkspace(task, startFiles(task)).right) return refuse(`files[${solved}].code`, 'workspace-already-right', 'The code it starts with already passes every test, so there is nothing to write.')
  if (givesAway(input)) return refuse('teach', 'workspace-answer-shown', 'A code sample in "teach" is the answer itself.')
  if (proved.size >= MOST_PROVED) proved.clear()
  proved.add(mark)
  return passes()
}
