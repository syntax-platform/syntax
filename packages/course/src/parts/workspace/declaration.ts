// A place to work: what to do on one side, and on the other the files of a real program, with its output and its tests.
// The learner runs it as often as they like, and Check is what judges it. The author writes the words, the files and the
// tests, and `work` proves them before a learner sees them (work/workspace.ts).
import { z } from 'zod'
import type { LessonType } from '../../lesson-types.js'
import { advice } from '../../problems.js'
import { inOrder, shortHash } from '../core/signature.js'
import { testInWords } from '../code/run.js'
import { rulesOf, WORK_LANGUAGES } from '../../languages/index.js'
import { HIDDEN_FAILS, markOfFiles, solvedFiles, startFiles, type WorkFiles, type WorkTask } from './run.js'
import { readTeach, teachTrouble } from './teach.js'

export const FILE_LIMIT = 6000

export const workspaceFixes = {
  'workspace-file-name': 'Name the file as its language does, with the right ending.',
  'workspace-import-unknown': 'Take it out, and do it with what there is. A course cannot add a library.',
  'workspace-files-same-name': 'Give every file a name of its own.',
  'workspace-nothing-to-write': 'Give the file the learner works in a "solution": its "code", finished. Every other file is "locked": true.',
  'workspace-locked-solution': 'Take "solution" out, or take "locked" out so that the learner may write there.',
  'workspace-test-empty': 'Give the test "run" with "gives", such as {"run": "double(4)", "gives": 8}, or "prints" for what the program prints.',
  'workspace-test-twice': 'Take one of the two out, or give it other values.',
  'workspace-all-hidden': 'Leave out "hidden" on the plain cases. A learner needs tests to read.',
  'workspace-words': 'Write "teach" with ## headings, paragraphs, - lists and ``` code samples only. The task goes in "prompt".',
  'workspace-not-run': 'Run syntax-course work on the course. It runs the solution and writes "worked".',
  'workspace-solution-fails': 'Correct the solution, or the test it does not pass.',
  'workspace-already-right': 'Take the part the learner should write out of "code".',
  'workspace-answer-shown': 'Show another example in "teach", with other names and values, so that there is something left to work out.',
}

const FileInput = z.strictObject({
  name: z.string().describe('The first file is the one that runs: "main.py", "Main.java". It uses the others, "ores.py" or "Ores.java".'),
  code: z.string().max(FILE_LIMIT).describe('What stands in it at the start. Leave a comment where the learner should write.'),
  solution: z.string().min(1).max(FILE_LIMIT).optional().describe('"code", finished: the whole file. It is run against the tests.'),
  locked: z.literal(true).optional().describe('The learner reads it and cannot change it.'),
}).superRefine((file, ctx) => {
  if (file.locked && file.solution !== undefined) ctx.addIssue({ code: 'custom', params: advice(workspaceFixes, 'workspace-locked-solution'), path: ['solution'], message: 'A locked file has a "solution", and the learner cannot write in it.' })
})

const TestInput = z.strictObject({
  run: z.string().trim().min(1).max(200).optional().describe('An expression as the first file could write it, such as "double(4)". Leave it out to test what the whole program prints.'),
  gives: z.unknown().optional().describe('The exact value "run" should give, as JSON: 8, "Hi", [1, 2], true or null.'),
  prints: z.string().max(1000).optional().describe('What should be printed, with "\\n" between lines. With "run", only what that call prints.'),
  types: z.array(z.string().max(100)).max(8).optional().describe('What the player types, one text for each question the program asks, in order.'),
  hint: z.string().trim().min(1).max(200).optional().describe('What to say when this test does not pass. Name the likely mistake.'),
  hidden: z.literal(true).optional().describe('The learner is told there is a hidden test and does not see its values. For one test at most, so that writing the answers down does not pass.'),
}).superRefine((test, ctx) => {
  if (!('gives' in test) && test.prints === undefined) ctx.addIssue({ code: 'custom', params: advice(workspaceFixes, 'workspace-test-empty'), message: 'A test needs "gives" (the value) or "prints" (the text).' })
  if ('gives' in test && !test.run) ctx.addIssue({ code: 'custom', params: advice(workspaceFixes, 'workspace-test-empty'), path: ['run'], message: '"gives" is the value of "run", and there is no "run".' })
})

const shape = {
  title: z.string().trim().min(1, 'A workspace needs a title.').max(60).describe('What this lesson is about, in a few words.'),
  teach: z.string().trim().min(1, 'Explain the one new thing first.').max(2400, 'Keep "teach" under 2400 characters. One new thing a lesson.')
    .describe('The one new thing, explained before it is used: two to four short paragraphs and a small code sample. Markdown: ## headings, - lists, ``` samples, `code` and **new words**.'),
  prompt: z.string().trim().min(1, 'Say what to write.').max(700)
    .describe('The task, which stands last. Name the function and the file in backticks. "- " starts a line of a list.'),
  language: z.enum(WORK_LANGUAGES, { message: `A workspace runs ${WORK_LANGUAGES.map(name => `"${name}"`).join(', ')}. For JavaScript, TypeScript or a web page use write-code.` }),
  files: z.array(FileInput).min(1).max(6, 'Give at most 6 files.').describe('One file is enough for most lessons.'),
  tests: z.array(TestInput).min(1, 'Give at least one test.').max(10, 'Give at most 10 tests.').describe('Easy first. The learner reads what each one calls and expects.'),
  hints: z.array(z.string().trim().min(1).max(240)).max(4, 'Give at most 4 hints.').optional().describe('Given one at a time, from a nudge to nearly the answer.'),
  why: z.string().max(400).optional().describe('One or two sentences for when it is right: what made it work.'),
  questionFirst: z.boolean().optional().describe('true: the learner first reads the explaining and the task alone, then opens the code with a button. Syntax sets it on a workspace in a course\'s first lesson; send false there to open straight on the code.'),
}

export type WrittenWorkspace = z.infer<z.ZodObject<typeof shape>>
export type WorkspaceInput = WrittenWorkspace & { worked: { ran: string; /** The language it was proved on. Another version means proving it again. */ on?: string } }

const holds = (input: WrittenWorkspace, ctx: z.core.$RefinementCtx) => {
  const say = (code: keyof typeof workspaceFixes, path: PropertyKey[], message: string) => ctx.addIssue({ code: 'custom', params: advice(workspaceFixes, code), path, message })
  const { ending, fileName, fileNameSays, taken, main, name: called, libraries, imports } = rulesOf(input.language)
  input.files.forEach(({ name }, n) => {
    const own = name.slice(0, -ending.length)
    if (!name.endsWith(ending) || !fileName.test(own)) say('workspace-file-name', ['files', n, 'name'], `"${name}" cannot be the name of a ${called} file. ${fileNameSays}`)
    else if (taken.includes(own)) say('workspace-file-name', ['files', n, 'name'], `"${name}" would hide ${called}'s own \`${own}\`.`)
    if (!n && name !== main) say('workspace-file-name', ['files', 0, 'name'], `The first file is the one that runs, and in ${called} it is called "${main}".`)
    if (input.files.findIndex(file => file.name === name) < n) say('workspace-files-same-name', ['files', n, 'name'], `Two files are called "${name}".`)
  })
  const own = input.files.map(({ name }) => name.slice(0, -ending.length))
  const known = [...own, ...libraries.map(library => library.name)]
  input.files.forEach((file, n) => {
    for (const part of ['code', 'solution'] as const) {
      const strange = imports(file[part] ?? '').find(({ name }) => !known.includes(name))
      if (strange) say('workspace-import-unknown', ['files', n, part], `Line ${strange.line} brings in \`${strange.name}\`, which is not here. ${called} here has ${libraries.map(library => `\`${library.name}\``).join(', ')}.`)
    }
  })
  if (!input.files.some(file => file.solution !== undefined)) say('workspace-nothing-to-write', ['files'], 'No file has a "solution", so there is nothing for the learner to write.')
  const seen = new Map<string, number>()
  input.tests.forEach(({ hint, hidden, ...test }, n) => {
    const same = inOrder(test)
    if (seen.has(same)) say('workspace-test-twice', ['tests', n], `This test is the same as tests[${seen.get(same)}].`)
    else seen.set(same, n)
  })
  if (input.tests.length && input.tests.every(test => test.hidden)) say('workspace-all-hidden', ['tests'], 'Every test is hidden.')
  for (const name of ['teach', 'prompt'] as const) {
    const trouble = teachTrouble(input[name])
    if (trouble) say('workspace-words', [name], `"${name}" ${trouble}.`)
  }
  if (readTeach(input.teach).every(block => block.type === 'code' || block.type === 'heading')) say('workspace-words', ['teach'], '"teach" shows code and says nothing about it.')
}

/** What the author writes. "worked" is not theirs. */
export const writtenWorkspace = z.strictObject(shape).superRefine(holds)

/** Everything a run depends on. When it changes, the solution has to be run again. */
export const workspaceSignature = ({ language, files, tests, teach }: WrittenWorkspace): string => shortHash(inOrder([language, files, tests, teach]))

const NOT_RUN = 'The solution has not been run against the tests as they are now. Run `syntax-course work <file>`; never write "worked" by hand.'
export const workspaceInput = z
  .strictObject({ ...shape, worked: z.strictObject({ ran: z.string(), on: z.string().optional() }, { error: NOT_RUN }) })
  .superRefine((input, ctx) => {
    holds(input, ctx)
    if (input.worked.ran !== workspaceSignature(input)) ctx.addIssue({ code: 'custom', params: advice(workspaceFixes, 'workspace-not-run'), path: ['worked'], message: NOT_RUN })
  }) as unknown as z.ZodType<WorkspaceInput>

const Files = z.record(z.string(), z.string().max(FILE_LIMIT, `Keep each file under ${FILE_LIMIT} characters.`))
const answer = z.strictObject({
  files: Files,
  /** What Check's last run came to. `of` is the mark of exactly the files that ran. */
  ran: z.strictObject({ of: z.string(), right: z.boolean(), note: z.string() }).optional(),
  /** The mark of the last files that were judged and did not pass. */
  missed: z.string().optional(),
  /** The learner's own files, kept beside the answer once it is shown. */
  mine: Files.optional(),
})
export type WorkspaceAnswer = z.infer<typeof answer>

export const NOT_CHANGED = 'This is the code you checked just now. Change something, then check it again.'
const NOT_RUN_YET = 'The code has not been run as it stands. Check it again.'

const changed = (q: WorkspaceInput, files: WorkFiles) => q.files.some(file => !file.locked && (files[file.name] ?? file.code).trim() !== file.code.trim())

export const workspaceType: LessonType<WorkspaceInput, WorkspaceAnswer> = {
  kind: 'workspace',
  name: 'Workspace',
  does: 'Write a Program',
  purpose: 'The learner reads one new thing and writes a real program that uses it, in an editor with files, output and tests. The page fills the screen and is a whole lesson by itself.',
  task: 'Write the program',
  warnWithoutWhy: true,
  input: workspaceInput,
  authoring: { input: writtenWorkspace, example: rulesOf('python').example },
  question: {
    first: 'Write Some Code First',
    answer,
    begin: q => ({ files: startFiles(q) }),
    valid: (q, a) => inOrder(Object.keys(a.files).sort()) === inOrder(Object.keys(startFiles(q)).sort()),
    canCheck: (q, a) => changed(q, a.files),
    judge(_, a) {
      const mark = markOfFiles(a.files)
      if (a.ran?.of !== mark) return { outcome: 'undecided', note: NOT_RUN_YET }
      if (a.ran.right) return { outcome: 'right' }
      return a.missed === mark ? { outcome: 'undecided', note: NOT_CHANGED } : { outcome: 'wrong', note: a.ran.note }
    },
    retry: (_, a) => ({ ...a, missed: a.ran && !a.ran.right ? a.ran.of : a.missed }),
    patient: true,
    reveal: (q, a) => {
      const files = solvedFiles(q)
      return { files, ran: { of: markOfFiles(files), right: true, note: '' }, mine: a.mine ?? a.files }
    },
    rightWords: () => '',
    why: q => q.why ?? '',
    everyNote: q => q.tests.map(test => test.hint ?? (test.hidden ? HIDDEN_FAILS : testInWords(test, { ok: false, got: 'None', wanted: 'None', type: 'undefined', printed: null, stopped: null }))),
    offers: q => [{ action: 'write', purpose: 'Replace what stands in a file.', args: {
      file: { purpose: 'which file', oneOf: Object.keys(startFiles(q)) },
      code: { purpose: 'the whole file, with "\\n" between lines', oneOf: [], text: true },
    } }],
    act: (q, a, call) => call.action === 'write' && typeof call.code === 'string' && typeof call.file === 'string' && Object.hasOwn(startFiles(q), call.file)
      ? { ok: true, value: { files: { ...a.files, [call.file]: call.code }, missed: a.missed } }
      : { ok: false, fix: `Send {"action":"write","file":"${Object.keys(startFiles(q))[0]}","code":"..."} with the whole file as text.` },
  },
  example: { ...rulesOf('python').example, worked: { ran: workspaceSignature(rulesOf('python').example), on: rulesOf('python').version } },
  advice: [
    'Leave "worked" out. The solution is run against the tests, and one that does not pass is refused with the reason.',
    'Teach one new thing in "teach", with a small sample that is not the answer. Then ask for it in "prompt". Nothing the task needs may be missing from "teach" or from the lessons before.',
    'The first file runs. "solution" is that whole file, finished. Files that are only read are "locked": true.',
    'Ask for 3 to 10 lines of code, in a function with a clear name, so that "run" can call it.',
    'Write 3 to 5 tests: the plain case first, then the one people get wrong, with a "hint" about that mistake. Make the last one "hidden": true with other values.',
    'Every value and rule a test needs stands in "prompt". The learner cannot guess it.',
    'Let the next lesson go on with the program of this one: put its solution into the new "code".',
    'Choose the language the person asked for. A program can bring in its own files and the libraries of its language here, and nothing else: no files to open, no network.',
  ],
}

/** The input is a task as `run.ts` knows one. */
export const taskOfWorkspace = (input: WrittenWorkspace): WorkTask => input as WorkTask
