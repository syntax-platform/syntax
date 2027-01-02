// Write real code and run it. The author gives a start, a solution and tests; `work` runs the solution against
// the tests before anyone sees the page, so a test that cannot be passed never reaches a learner.
import { z } from 'zod'
import type { LessonType } from '../../lesson-types.js'
import { advice } from '../../problems.js'
import { checkNotes, CodeNotes } from '../core/code.js'
import { inOrder, shortHash } from '../core/signature.js'
import { stoppedInWords, testInWords, wholeCode, type CodeTest as Test } from '../code/run.js'
import { readSelector } from '../code/web.js'

export const RUN_LANGUAGES = ['javascript', 'typescript', 'python', 'html'] as const
export const CODE_LIMIT = 6000

export const writeCodeFixes = {
  'code-test-empty': 'Give the test "gives", "prints" or both. A Python program of the learner\'s own needs only "types": {"types": ["7"]}.',
  'page-test': 'Say what is on the finished page: {"find": "h1", "text": "Daily Bread"}, {"find": "ul li", "count": 3}, {"find": "a", "has": {"href": "menu.html"}} or {"find": "h1", "style": {"color": "brown"}}.',
  'code-test-no-run': 'Add "run": the expression whose value "gives" is compared with.',
  'code-when-not-above': 'Put a line such as `let age = 8`, or `age = 8` in Python, in "above". A test with "when": {"age": 30} then runs the program with 30 in its place.',
  'code-not-run': 'Run syntax-course work on the course. It runs the solution and writes "worked".',
  'code-solution-fails': 'Correct the solution, or the test it does not pass.',
  'code-already-right': 'Take the part the learner should write out of "code".',
}

export const CodeTest = z.strictObject({
  when: z.record(z.string(), z.union([z.string().max(200), z.number(), z.boolean()])).optional()
    .describe('Other values to run the same program with, such as {"age": 30}. Each name is made in "above", on a line of its own.'),
  types: z.array(z.string().max(100)).max(8).optional()
    .describe('Python only: what the player types, one text for each input(), in order. The learner sees it. "prints" leaves the questions of input() and these out. Alone, any program passes that asks this often and then prints something: for a quiz of the learner\'s own.'),
  random: z.array(z.union([z.number(), z.string().max(100)])).min(1).max(20).optional()
    .describe('Python only: what chance gives in this test, in order. Each randint, randrange, choice or random() gives the next one, so a program with random in it is tested as it stands: {"random": [4], "prints": "You rolled 4"}.'),
  run: z.string().trim().min(1).max(200).optional()
    .describe('An expression that uses the learner\'s code, such as "double(4)". Leave it out to test what the whole program prints.'),
  gives: z.unknown().optional().describe('The exact value "run" should give, as JSON: 8, "Hi", [1, 2], true or null.'),
  prints: z.string().max(1000).optional()
    .describe('What should be printed, with "\\n" between lines. With "run", only what that call prints; without it, all the program prints.'),
  find: z.string().trim().min(1).max(80).optional()
    .describe('For "html" only: what to look for on the page, such as "h1", "ul li" or ".price". Alone, it has to be there.'),
  count: z.number().int().min(0).max(50).optional().describe('With "find": how many there should be.'),
  text: z.string().max(200).optional().describe('With "find": what it says, exactly. Put it in the question too.'),
  has: z.record(z.string(), z.string().max(200)).optional().describe('With "find": its attributes, such as {"href": "menu.html"}.'),
  style: z.record(z.string(), z.string().max(80)).optional().describe('With "find": how CSS makes it look, such as {"color": "brown"}. Give the value the question asks for.'),
  hint: z.string().trim().min(1).max(200).optional().describe('What to tell a learner whose code does not pass this test. Name the likely mistake.'),
}).superRefine((test, ctx) => {
  if (test.find !== undefined) {
    const mixed = (['when', 'types', 'run', 'gives', 'prints'] as const).find(name => name in test)
    if (mixed) ctx.addIssue({ code: 'custom', params: advice(writeCodeFixes, 'page-test'), path: [mixed], message: `"${mixed}" is for a program. A test with "find" looks at a page.` })
    if (test.find.split(',').some(one => !readSelector(one.trim()))) ctx.addIssue({ code: 'custom', params: advice(writeCodeFixes, 'page-test'), path: ['find'], message: '"find" takes tags, .classes, #ids and [attributes], one inside another: "ul li", ".price".' })
    return
  }
  if (['count', 'text', 'has', 'style'].some(name => name in test)) {
    ctx.addIssue({ code: 'custom', params: advice(writeCodeFixes, 'page-test'), path: ['find'], message: '"count", "text", "has" and "style" are about something on a page, and there is no "find".' })
    return
  }
  if (!('gives' in test) && test.prints === undefined && !(test.types?.length && !test.run)) {
    ctx.addIssue({ code: 'custom', params: advice(writeCodeFixes, 'code-test-empty'), message: 'A test needs "gives" (the value) or "prints" (the text).' })
  }
  if ('gives' in test && !test.run) {
    ctx.addIssue({ code: 'custom', params: advice(writeCodeFixes, 'code-test-no-run'), path: ['run'], message: '"gives" is the value of "run", and there is no "run". For printed text use "prints".' })
  }
})

const shape = {
  teach: z.string().trim().min(1).max(2400).optional()
    .describe('A short explanation beside the editor. Show how the starter code works and leave a change for the learner.'),
  prompt: z.string().min(1, 'The question cannot be empty.').max(600)
    .describe('What to write, in one short sentence: "Make `double(n)` give back twice the number." Say what it has to print or give back, because the tests are seen only once it has run.'),
  language: z.enum(RUN_LANGUAGES, { message: 'write-code runs "javascript", "typescript", "python" and "html" (CSS goes in its <style>). For another language use text, with the code beside the words.' })
    .describe('"javascript", "typescript", "python" or "html" (with CSS in a <style>): the ones that run here. For another language use text, with the code beside the words.'),
  above: z.string().max(2000).optional().describe('Code fixed above the learner\'s part. They see it and cannot change it.'),
  code: z.string().max(CODE_LIMIT).describe('What the learner starts with and may change. Leave a comment where they should write.'),
  below: z.string().max(2000).optional().describe('Code fixed below the learner\'s part.'),
  solution: z.string().min(1, 'Write the solution: "code", finished.').max(CODE_LIMIT)
    .describe('"code", finished: only the learner\'s part, without "above" and "below". It is run against the tests.'),
  tests: z.array(CodeTest).min(1, 'Give at least one test.').max(8, 'Give at most 8 tests.').describe('Easy first. The learner sees them all once the program has run.'),
  notes: CodeNotes.optional(),
  hints: z.array(z.string().trim().min(1).max(240)).max(4, 'Give at most 4 hints.').optional()
    .describe('Hints given one at a time, from a nudge to nearly the answer.'),
  why: z.string().max(400).optional(),
}

type Written = z.infer<z.ZodObject<typeof shape>>
export type WriteCodeInput = Written & { worked: { ran: string } }

/** The code as the learner first meets it, with what is fixed around it. Notes point into this. */
export const startingCode = (input: Pick<Written, 'above' | 'code' | 'below'>) => wholeCode(input, input.code)

const pointsRight = (input: Written, ctx: z.core.$RefinementCtx) => {
  checkNotes(startingCode(input), input.notes, ctx)
  input.tests.forEach((test, n) => {
    if ((input.language === 'html') !== (test.find !== undefined)) {
      ctx.addIssue({ code: 'custom', params: advice(writeCodeFixes, input.language === 'html' ? 'page-test' : 'code-test-empty'), path: ['tests', n], message: input.language === 'html' ? 'A page is tested with "find".' : '"find" looks at a web page, and this is a program.' })
    }
    if (input.language !== 'python' && input.language !== 'html' && !('gives' in test) && test.prints === undefined && test.find === undefined) {
      ctx.addIssue({ code: 'custom', params: advice(writeCodeFixes, 'code-test-empty'), path: ['tests', n], message: 'Only a Python program can be asked with "types" alone.' })
    }
    const missing = Object.keys(test.when ?? {}).find(name => !valuesIn(input.above).includes(name))
    if (missing) ctx.addIssue({ code: 'custom', params: advice(writeCodeFixes, 'code-when-not-above'), path: ['tests', n, 'when'], message: `"above" has no line that gives \`${missing}\` a plain value, so there is nothing to change.` })
  })
}

const VALUE_LINE = /^\s*(?:(?:let|const|var)\s+)?([\w$]+)\s*(?::\s*\w+\s*)?=\s*(?:-?\d+(?:\.\d+)?|"[^"]*"|'[^']*'|true|false|True|False)\s*;?\s*(?:(?:\/\/|#).*)?$/

/** The names that hold a plain value in the code above, so a test can put another in its place. */
export const valuesIn = (above = '') => above.split('\n').flatMap(line => VALUE_LINE.exec(line)?.[1] ?? [])

/** What the author writes. "worked" is not theirs. */
export const writtenCode = z.strictObject(shape).superRefine(pointsRight)

/** Everything a run depends on. When it changes, the solution has to be run again. */
export function codeSignature({ language, above, code, below, solution, tests }: Written): string {
  return shortHash(inOrder([language, above, code, below, solution, tests]))
}

const NOT_RUN = 'The solution has not been run against the tests as they are now. Run `syntax-course work <file>`; never write "worked" by hand.'

export const writeCodeInput = z
  .strictObject({ ...shape, worked: z.strictObject({ ran: z.string() }, { error: NOT_RUN }) })
  .superRefine((input, ctx) => {
    pointsRight(input, ctx)
    if (input.worked.ran !== codeSignature(input)) {
      ctx.addIssue({ code: 'custom', params: advice(writeCodeFixes, 'code-not-run'), path: ['worked'], message: NOT_RUN })
    }
  }) as unknown as z.ZodType<WriteCodeInput>

/** The learner's code, and what its last run came to. `ran` is about exactly `ran.code`. */
const answer = z.strictObject({
  code: z.string().max(CODE_LIMIT, `Keep the code under ${CODE_LIMIT} characters.`),
  ran: z.strictObject({ code: z.string(), right: z.boolean(), note: z.string() }).optional(),
})
export type WriteCodeAnswer = z.infer<typeof answer>

export const NOT_RUN_YET = 'Run the code first, then check it.'

const example: Written = {
  prompt: 'Make `double(n)` give back twice the number.',
  language: 'javascript',
  code: 'function double(n) {\n  // Write one line here\n}',
  below: '\nconsole.log(double(4))',
  solution: 'function double(n) {\n  return n * 2\n}',
  tests: [
    { run: 'double(4)', gives: 8 },
    { run: 'double(0)', gives: 0, hint: 'Twice 0 is 0. Multiply by 2 instead of adding 2.' },
  ] satisfies Test[],
  hints: ['A function sends a value back with `return`, as in `return 5`.', '`double(4)` gives 8, which is 4 times 2. Write the same with `n` in place of 4.'],
  why: '`return n * 2` sends back `n` times 2, so `double(4)` gives 8 and `double(0)` gives 0.',
}

export const writeCodeType: LessonType<WriteCodeInput, WriteCodeAnswer> = {
  kind: 'write-code',
  name: 'Write Code',
  does: null,
  purpose: 'The learner writes real Python, JavaScript or TypeScript in an editor and runs it, or a web page and sees it as they type. Tests say what works and what to fix.',
  task: 'Write the code',
  warnWithoutWhy: true,
  input: writeCodeInput,
  authoring: { input: writtenCode, example },
  question: {
    first: 'Write Some Code First',
    answer,
    begin: q => ({ code: q.code }),
    canCheck: (q, a) => a.code.trim() !== q.code.trim() && a.code.trim() !== '',
    whyNoCheck: () => 'Write some code first.',
    judge(q, a) {
      if (a.ran?.code !== a.code) return { outcome: 'undecided', note: NOT_RUN_YET }
      return a.ran.right ? { outcome: 'right' } : { outcome: 'wrong', note: a.ran.note }
    },
    patient: true,
    reveal: q => ({ code: q.solution, ran: { code: q.solution, right: true, note: '' } }),
    rightWords: () => '',
    why: q => q.why ?? '',
    everyNote: q => [
      ...q.tests.map(test => test.hint ?? testInWords(test, { ok: false, got: 'undefined', wanted: 'undefined', type: 'undefined', printed: null, stopped: null }, '', q.language)),
      stoppedInWords({ name: 'SyntaxError', message: '', line: 99 }, '', q.language),
    ],
    offers: () => [{ action: 'write', purpose: 'Replace the learner\'s part of the code.', args: { code: { purpose: 'the whole of that part, with "\\n" between lines', oneOf: [], text: true } } }],
    act: (_, a, call) => call.action === 'write' && typeof call.code === 'string'
      ? { ok: true, value: { code: call.code } }
      : { ok: false, fix: 'Send {"action":"write","code":"..."} with the code as text.' },
  },
  example: { ...example, worked: { ran: codeSignature(example) } },
  advice: [
    'Leave "worked" out. It is filled in by running "solution" against "tests"; a solution that does not pass is refused, with the reason.',
    '"solution" is "code" finished. Put anything the learner should not change in "above" or "below".',
    'For guided practice use "teach" to explain the unfamiliar line. Put a working example in "code" and ask for one change in "prompt". For independent practice leave out "teach".',
    'Write 2 to 4 tests: the plain case first, then the one people get wrong, with a "hint" about that mistake.',
    'Test a function with "run" and "gives". Test printed output with "prints".',
    'A program that decides or works something out needs a test for each case: put the values in "above" and change them with "when", such as {"when": {"age": 30}, "prints": "Adult"}. Otherwise a learner can print the answer and pass.',
    'Point a "notes" entry at any name the learner has not met yet, so nothing in the code is unexplained.',
    'The code runs top to bottom with nothing around it: no page, no network, no timers, no files. Python can import math and random only.',
    'A web page ("html", with its CSS in a <style>) is tested with "find": {"find": "h1", "text": "Daily Bread"}, {"find": "ul li", "count": 3}, {"find": "a", "has": {"href": "menu.html"}}, {"find": "h1", "style": {"color": "brown"}}. Say every value in the prompt.',
    'A Python program that uses input() needs "types" in each test: {"types": ["Ana"], "prints": "Hi, Ana!"}.',
  ],
}
