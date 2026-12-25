// What a Python program really does, one line at a time: which line runs, what each name holds as it does, and what has
// been printed by then. The program tells it itself. Each line is given a call that says "here I am", on the line it
// stood on, and it runs in the same sealed place as every other program (runner.ts).
import type { SyntaxNode } from '@lezer/common'
import { parser } from '@lezer/python'
import type { CodeRun } from '@syntax-platform/course/parts/code/run'
import { runCode } from './runner'

export interface Step {
  /** Counted from 1. */
  line: number
  /** What each name holds before the line runs, in the order the names were made. */
  values: Record<string, string>
  /** All that is printed before the line runs. */
  printed: string
}
/** `last` is what each name holds when it is all over, where the program came to its end. */
export interface Told { steps: Step[]; last: Record<string, string> | null; printed: string; stopped: CodeRun['stopped'] }

const MOST_STEPS = 160
const [OPEN, CLOSE] = ['\x1e', '\x1f']
const PRELUDE = [
  'def lesson_at(line, names, count=[0]):',
  '    count[0] += 1',
  `    if line and count[0] > ${MOST_STEPS}: return`,
  '    held = []',
  '    for name, get in names:',
  '        try: value = get()',
  '        except NameError: continue',
  '        if type(value) in (int, float, str, bool, list, tuple, dict, set, type(None)): held.append(name + "\\x1d" + repr(value)[:80])',
  `    print("\\x1e" + "\\x1c".join([str(line)] + held) + "\\x1f")`,
  'def lesson_each(line, names, items):',
  '    items = iter(items)',
  '    while True:',
  '        lesson_at(line, names)',
  '        try: item = next(items)',
  '        except StopIteration: return',
  '        yield item',
]

const SIMPLE = new Set(['AssignStatement', 'UpdateStatement', 'ExpressionStatement', 'ReturnStatement', 'PassStatement', 'BreakStatement', 'ContinueStatement', 'RaiseStatement', 'DeleteStatement', 'AssertStatement'])

/** The names a program, or one function of it, makes for itself: not those of the functions inside it. */
function namesIn(scope: SyntaxNode, code: string): string[] {
  const names = new Set<string>()
  const take = (node: SyntaxNode | null) => {
    if (!node) return
    if (node.name === 'VariableName') names.add(code.slice(node.from, node.to))
    else if (node.name === 'TupleExpression' || node.name === 'ParenthesizedExpression' || node.name === 'ArrayExpression') for (let one = node.firstChild; one; one = one.nextSibling) take(one)
  }
  const walk = (node: SyntaxNode) => {
    for (let one = node.firstChild; one; one = one.nextSibling) {
      if (/^(FunctionDefinition|ClassDefinition|LambdaExpression)$/.test(one.name) || one.name.endsWith('ComprehensionExpression')) continue
      if (one.name === 'AssignStatement') {
        const equals = one.getChildren('AssignOp').at(-1)
        for (let left = one.firstChild; left && equals && left.from < equals.from; left = left.nextSibling) take(left)
      } else if (one.name === 'ForStatement') {
        for (let left = one.firstChild; left && left.name !== 'in'; left = left.nextSibling) take(left)
      }
      walk(one)
    }
  }
  const params = scope.getChild('ParamList')
  if (params) {
    let named = true
    for (let one = params.firstChild; one; one = one.nextSibling) {
      if (named && one.name === 'VariableName') { take(one); named = false } else if (one.name === ',') named = true
    }
  }
  walk(scope)
  return [...names]
}

/** The same program, every line where it was, saying where it is as it goes. */
export function telling(code: string): string {
  const puts: { at: number; text: string }[] = []
  const lineOf = (at: number) => code.slice(0, at).split('\n').length
  const visit = (node: SyntaxNode, names: string) => {
    const at = `lesson_at(${lineOf(node.from)}, ${names})`
    /** Around a condition: it says the line, then is what it was. */
    const around = (one: SyntaxNode | null, line: number) => {
      if (one) puts.push({ at: one.from, text: `(lesson_at(${line}, ${names}), (` }, { at: one.to, text: '))[1]' })
    }
    if (SIMPLE.has(node.name)) puts.push({ at: node.from, text: `${at}; ` })
    else if (node.name === 'IfStatement' || node.name === 'WhileStatement') {
      for (let one = node.firstChild; one; one = one.nextSibling) if (/^(if|elif|while)$/.test(one.name)) around(one.nextSibling, lineOf(one.from))
    } else if (node.name === 'ForStatement') {
      const over = node.getChild('in')?.nextSibling
      let end = over
      while (end?.nextSibling && end.nextSibling.name !== 'Body') end = end.nextSibling
      if (over && end) puts.push({ at: over.from, text: `lesson_each(${lineOf(node.from)}, ${names}, (` }, { at: end.to, text: '))' })
    } else if (node.name === 'ClassDefinition' || node.name === 'LambdaExpression') return
    const inner = node.name === 'FunctionDefinition' ? listed(namesIn(node, code)) : names
    for (let one = node.firstChild; one; one = one.nextSibling) visit(one, inner)
  }
  const listed = (names: string[]) => `(${names.map(name => `("${name}", lambda: ${name}),`).join('')})`
  const top = parser.parse(code).topNode
  visit(top, listed(namesIn(top, code)))
  let told = code
  for (const { at, text } of puts.map((put, i) => ({ ...put, i })).sort((a, b) => b.at - a.at || b.i - a.i)) told = told.slice(0, at) + text + told.slice(at)
  return [...PRELUDE, told, `lesson_at(0, ${listed(namesIn(top, code))})`].join('\n')
}

/** What was printed, taken apart again into steps and words. */
export function heard(lines: readonly string[]): Omit<Told, 'stopped'> {
  const steps: Step[] = []
  let printed = ''
  let rest = lines.length ? `${lines.join('\n')}\n` : ''
  for (;;) {
    const open = rest.indexOf(OPEN)
    const close = rest.indexOf(CLOSE, open)
    if (open < 0 || close < 0) {
      const over = steps.at(-1)?.line === 0 ? steps.pop()! : null
      return { steps, last: over?.values ?? null, printed: printed + rest }
    }
    printed += rest.slice(0, open)
    const [line, ...held] = rest.slice(open + 1, close).split('\x1c')
    steps.push({ line: Number(line), printed, values: Object.fromEntries(held.map(one => one.split('\x1d') as [string, string])) })
    rest = rest.slice(close + 2)
  }
}

async function tell(code: string): Promise<Told> {
  const run = await runCode({ language: 'python', tests: [] }, telling(code))
  return { ...heard(run.printed), stopped: run.stopped && { ...run.stopped, line: run.stopped.line && Math.max(1, run.stopped.line - PRELUDE.length) } }
}

/** What programs did, so that a page about the same program has it at once. */
const known = new Map<string, Told>()
export const knownSteps = (code: string) => known.get(code)
let before: Promise<unknown> = Promise.resolve()

/** The place programs run in holds one at a time, so each waits for the one before it. */
export function stepsOf(code: string): Promise<Told> {
  const mine = before.then(async () => {
    const had = known.get(code)
    if (had) return had
    const told = await tell(code)
    if (told.stopped?.name === 'NoRunner') throw new Error(told.stopped.message)
    if (known.size > 40) known.clear()
    known.set(code, told)
    return told
  })
  before = mine.catch(() => undefined)
  return mine
}
