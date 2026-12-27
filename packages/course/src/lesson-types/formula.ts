// The small calculator behind a course's formulas. It knows numbers, names and a few functions, and nothing in a
// course is ever run as code. A plot reads arithmetic only; a rule (change-and-see) may also compare, use and, or and
// not, and choose with if(). A rule never fails while it is played: ruleType finds every fault first.

export type Value = number | boolean | string
export type Values = Record<string, Value>
/** In a goal, most(profit) is true when no other setting gives more. */
export type Best = 'most' | 'least'
const isBest = (fn: string): fn is Best => fn === 'most' || fn === 'least'
type Compare = '=' | '!=' | '<' | '<=' | '>' | '>='

export type Formula =
  | { t: 'num'; v: number }
  | { t: 'text'; v: string }
  | { t: 'name'; name: string }
  | { t: 'neg' | 'not'; a: Formula }
  | { t: 'bin'; op: '+' | '-' | '*' | '/' | '^'; a: Formula; b: Formula }
  /** `best` says the number came from most() or least(): the highest or lowest there is. `near` is how far off still counts. */
  | { t: 'is'; op: Compare; a: Formula; b: Formula; best?: Best; near?: number }
  | { t: 'and' | 'or'; a: Formula; b: Formula }
  | { t: 'call'; fn: string; args: Formula[] }

export const FUNCTIONS: Record<string, { arity: number; run: (...args: number[]) => number }> = {
  sin: { arity: 1, run: Math.sin },
  cos: { arity: 1, run: Math.cos },
  tan: { arity: 1, run: Math.tan },
  atan: { arity: 1, run: Math.atan },
  sqrt: { arity: 1, run: Math.sqrt },
  abs: { arity: 1, run: Math.abs },
  exp: { arity: 1, run: Math.exp },
  ln: { arity: 1, run: Math.log },
  log: { arity: 1, run: Math.log10 },
  floor: { arity: 1, run: Math.floor },
  round: { arity: 1, run: Math.round },
  min: { arity: 2, run: Math.min },
  max: { arity: 2, run: Math.max },
}
export const CONSTANTS: Record<string, number> = { pi: Math.PI, e: Math.E }
const LOGIC = new Set(['and', 'or', 'not'])
const TRUTH: Record<string, boolean> = { true: true, false: false }
/** Words a name in a rule may not have. */
export const RULE_WORDS = new Set([...Object.keys(FUNCTIONS), ...Object.keys(CONSTANTS), ...LOGIC, ...Object.keys(TRUTH), 'if', 'most', 'least'])

type Token = { k: 'num'; v: number } | { k: 'name' | 'op' | 'text'; v: string }

/** Signs people paste or carry over from code, read as what they mean. */
const SAME: Record<string, string> = { '−': '-', '×': '*' }
const SAME_IN_RULES: Record<string, string> = { '==': '=', '===': '=', '!==': '!=', '≠': '!=', '<>': '!=', '≤': '<=', '≥': '>=', '&&': 'and', '||': 'or', '!': 'not', '÷': '/' }

function tokenize(text: string, rule: boolean): Token[] {
  const out: Token[] = []
  let i = 0
  while (i < text.length) {
    const c = text[i]!
    if (/\s/.test(c)) {
      i += 1
      continue
    }
    const rest = text.slice(i)
    const number = /^(\d+\.?\d*|\.\d+)/.exec(rest)
    if (number) {
      out.push({ k: 'num', v: Number(number[1]) })
      i += number[1]!.length
      continue
    }
    const name = /^[A-Za-z][A-Za-z0-9_]*(\.[xy])?/.exec(rest)
    if (name) {
      const word = name[0].toLowerCase()
      out.push(rule && LOGIC.has(word) ? { k: 'op', v: word } : { k: 'name', v: name[0] })
      i += name[0].length
      continue
    }
    if (rule) {
      const quoted = /^(?:'([^']*)'|"([^"]*)"|‘([^’]*)’|“([^”]*)”)/.exec(rest)
      if (quoted) {
        out.push({ k: 'text', v: (quoted[1] ?? quoted[2] ?? quoted[3] ?? quoted[4] ?? '').trim() })
        i += quoted[0].length
        continue
      }
      const sign = /^(?:===|!==|==|!=|<=|>=|<>|&&|\|\||[<>=!≠≤≥÷])/.exec(rest)
      if (sign) {
        out.push({ k: 'op', v: SAME_IN_RULES[sign[0]] ?? sign[0] })
        i += sign[0].length
        continue
      }
      if (c === '?') throw new Error('"?" cannot be used in a formula. Write if(test, this, that).')
      if (c === '%') throw new Error('"%" cannot be used in a formula. Divide by 100 for a percentage.')
    }
    const op = SAME[c] ?? c
    if ('+-*/^(),'.includes(op)) {
      out.push({ k: 'op', v: op })
      i += 1
      continue
    }
    throw new Error(`"${c}" cannot be used in a formula. Use numbers, names, + - * / ^ and brackets.`)
  }
  return out
}

const COMPARE = new Set(['=', '!=', '<', '<=', '>', '>='])

/** Reads a formula. Throws a plain sentence when it cannot. `2x` and `3(x + 1)` mean times. */
export const parseFormula = (text: string): Formula => parse(text, false)
/** Reads a rule: a formula that may also compare, join tests and hold words in quotes. */
export const parseRule = (text: string): Formula => parse(text, true)

function parse(text: string, rule: boolean): Formula {
  const tokens = tokenize(text, rule)
  let at = 0
  const peek = () => tokens[at]
  const isOp = (v: string) => peek()?.k === 'op' && peek()!.v === v
  const whole = () => (rule ? either() : sum())

  function primary(): Formula {
    const token = tokens[at]
    if (!token) throw new Error('The formula ends too early.')
    at += 1
    if (token.k === 'num') return { t: 'num', v: token.v }
    if (token.k === 'text') return { t: 'text', v: token.v }
    if (token.k === 'name') {
      if (isOp('(')) {
        at += 1
        const args: Formula[] = []
        if (!isOp(')')) {
          args.push(whole())
          while (isOp(',')) {
            at += 1
            args.push(whole())
          }
        }
        if (!isOp(')')) throw new Error(`A bracket after "${token.v}(" is not closed.`)
        at += 1
        return { t: 'call', fn: token.v, args }
      }
      return { t: 'name', name: token.v }
    }
    if (token.v === '(') {
      const inner = whole()
      if (!isOp(')')) throw new Error('A bracket is not closed.')
      at += 1
      return inner
    }
    if (token.v === '-') return { t: 'neg', a: power() }
    if (token.v === '+') return power()
    throw new Error(`"${token.v}" is in the wrong place.`)
  }

  function power(): Formula {
    const base = primary()
    if (isOp('^')) {
      at += 1
      return { t: 'bin', op: '^', a: base, b: unary() }
    }
    return base
  }

  function unary(): Formula {
    if (isOp('-')) {
      at += 1
      return { t: 'neg', a: unary() }
    }
    if (isOp('+')) {
      at += 1
      return unary()
    }
    return power()
  }

  function product(): Formula {
    let left = unary()
    for (;;) {
      if (isOp('*') || isOp('/')) {
        const op = peek()!.v as '*' | '/'
        at += 1
        left = { t: 'bin', op, a: left, b: unary() }
        continue
      }
      // Written side by side, two things multiply: 2x, 3(x + 1), (x + 1)(x - 1).
      const next = peek()
      if (next && (next.k === 'name' || next.k === 'num' || (next.k === 'op' && next.v === '('))) {
        left = { t: 'bin', op: '*', a: left, b: power() }
        continue
      }
      return left
    }
  }

  function sum(): Formula {
    let left = product()
    while (isOp('+') || isOp('-')) {
      const op = peek()!.v as '+' | '-'
      at += 1
      left = { t: 'bin', op, a: left, b: product() }
    }
    return left
  }

  function test(): Formula {
    if (isOp('not')) {
      at += 1
      return { t: 'not', a: test() }
    }
    const left = sum()
    const sign = peek()
    if (sign?.k !== 'op' || !COMPARE.has(sign.v)) return left
    at += 1
    const made: Formula = { t: 'is', op: sign.v as Compare, a: left, b: sum() }
    const again = peek()
    if (again?.k === 'op' && COMPARE.has(again.v)) throw new Error('Two comparisons need "and" between them: x > 0 and x < 5.')
    return made
  }

  function both(): Formula {
    let left = test()
    while (isOp('and')) {
      at += 1
      left = { t: 'and', a: left, b: test() }
    }
    return left
  }

  function either(): Formula {
    let left = both()
    while (isOp('or')) {
      at += 1
      left = { t: 'or', a: left, b: both() }
    }
    return left
  }

  if (tokens.length === 0) throw new Error('The formula is empty.')
  const node = whole()
  if (at < tokens.length) throw new Error(`"${tokens[at]!.v}" is in the wrong place.`)
  return node
}

const partsOf = (node: Formula): Formula[] =>
  'args' in node ? node.args : 'b' in node ? [node.a, node.b] : 'a' in node ? [node.a] : []

/** The names a formula uses, and the functions it calls. */
export function namesIn(node: Formula, names = new Set<string>(), calls = new Set<string>()): { names: Set<string>; calls: Set<string> } {
  if (node.t === 'name') names.add(node.name)
  if (node.t === 'call') calls.add(node.fn)
  for (const part of partsOf(node)) namesIn(part, names, calls)
  return { names, calls }
}

/** A number as the learner sees it: 2 decimals, or 3 figures when it is below 1. What is shown the same is the same. */
export function shown(value: number): number {
  if (!Number.isFinite(value) || Number.isInteger(value)) return value
  return Math.abs(value) >= 1 ? Math.round((value + Math.sign(value) * 1e-9) * 100) / 100 : Number(value.toPrecision(3))
}

/** What was rounded to be shown is never said to be equal. */
export const signFor = (value: unknown): '=' | '≈' => (typeof value === 'number' && Math.abs(shown(value) - value) > 1e-9 * Math.max(1, Math.abs(value)) ? '≈' : '=')

/** Every most() and least() in a goal, each with the name it is about. */
export const bestsIn = (node: Formula): { best: Best; name: string }[] =>
  node.t === 'call' && isBest(node.fn) ? node.args.flatMap(arg => (arg.t === 'name' ? [{ best: node.fn as Best, name: arg.name }] : [])) : partsOf(node).flatMap(bestsIn)

/** The goal with each most() and least() turned into the number it stands for. */
export function withBests(node: Formula, numberOf: (best: Best, name: string) => number): Formula {
  if (node.t === 'and') return { ...node, a: withBests(node.a, numberOf), b: withBests(node.b, numberOf) }
  const [found] = node.t === 'call' ? bestsIn(node) : []
  return found ? { t: 'is', op: '=', a: { t: 'name', name: found.name }, b: { t: 'num', v: numberOf(found.best, found.name) }, best: found.best } : node
}

/** The goal with "= 12" read as "about 12", for each result it asks one number of. */
export function withNear(node: Formula): Formula {
  if (node.t === 'and') return { ...node, a: withNear(node.a), b: withNear(node.b) }
  if (node.t !== 'is' || node.op !== '=') return node
  const [name, number] = node.a.t === 'name' ? [node.a, node.b] : [node.b, node.a]
  return name.t === 'name' && number.t === 'num' && number.v ? { ...node, a: name, b: number, near: Math.abs(number.v) / 50 } : node
}

export function compare(op: Compare, a: Value, b: Value): boolean {
  if (typeof a === 'string' || typeof b === 'string') return (a === b) === (op === '=')
  const [left, right] = [shown(Number(a)), shown(Number(b))]
  switch (op) {
    case '=': return left === right
    case '!=': return left !== right
    case '<': return left < right
    case '<=': return left <= right
    case '>': return left > right
    case '>=': return left >= right
  }
}

type Curves = Record<string, (x: number) => number>
const NO_CURVES: Curves = {}

export function evaluate(node: Formula, values: Values, curves: Curves = NO_CURVES): Value {
  switch (node.t) {
    case 'num':
    case 'text':
      return node.v
    case 'name':
      return Object.hasOwn(values, node.name) ? values[node.name]! : (CONSTANTS[node.name] ?? TRUTH[node.name] ?? NaN)
    case 'neg':
      return -Number(evaluate(node.a, values, curves))
    case 'not':
      return !evaluate(node.a, values, curves)
    case 'and':
      return Boolean(evaluate(node.a, values, curves) && evaluate(node.b, values, curves))
    case 'or':
      return Boolean(evaluate(node.a, values, curves) || evaluate(node.b, values, curves))
    case 'is':
      if (node.near) return Math.abs(Number(evaluate(node.a, values, curves)) - Number(evaluate(node.b, values, curves))) <= node.near
      return compare(node.op, evaluate(node.a, values, curves), evaluate(node.b, values, curves))
    case 'bin': {
      const a = Number(evaluate(node.a, values, curves))
      const b = Number(evaluate(node.b, values, curves))
      if (node.op === '+') return a + b
      if (node.op === '-') return a - b
      if (node.op === '*') return a * b
      if (node.op === '/') return a / b
      return a ** b
    }
    case 'call': {
      // Until its number is known, a best is true: what is left is the rest of the goal.
      if (isBest(node.fn)) return true
      if (node.fn === 'if') return evaluate(node.args[evaluate(node.args[0]!, values, curves) ? 1 : 2]!, values, curves)
      const args = node.args.map(arg => Number(evaluate(arg, values, curves)))
      const curve = curves[node.fn]
      if (curve) return curve(args[0] ?? NaN)
      return FUNCTIONS[node.fn]?.run(...args) ?? NaN
    }
  }
}

/** What a rule gives: a number, true or false ("test"), or one of a few words. */
export type RuleType = 'number' | 'test' | readonly string[]

const isWords = (type: RuleType): type is readonly string[] => typeof type !== 'string'
const listed = (words: readonly string[]) => words.map(word => `'${word}'`).join(', ')

/** The rule as it would be written, for pointing at a part of it. */
function written(node: Formula): string {
  if (node.t === 'name') return node.name
  if (node.t === 'num') return String(node.v)
  if (node.t === 'text') return `'${node.v}'`
  if (node.t === 'call') return `${node.fn}(...)`
  return 'this part'
}

/** What a rule gives, or a plain sentence thrown about the first thing wrong with it. */
export function ruleType(node: Formula, names: ReadonlyMap<string, RuleType>): RuleType {
  const type = (part: Formula) => ruleType(part, names)
  const need = (part: Formula, want: 'number' | 'test') => {
    const got = type(part)
    if (isWords(got)) throw new Error(`${written(part)} is a word, and words can only be compared: ${part.t === 'name' ? part.name : 'gas'} = '${got[0] ?? 'word'}'.`)
    // A test counts as 1 or 0 in a sum, so "a + b + c = 2" means two are on. A number is never a test.
    if (want === 'test' && got === 'number') throw new Error(`${written(part)} is a number, not something true or false. Compare it: ${part.t === 'name' ? part.name : 'x'} > 0.`)
  }
  switch (node.t) {
    case 'num':
      return 'number'
    case 'text':
      return [node.v]
    case 'name': {
      const known = names.get(node.name)
      if (known) return known
      if (Object.hasOwn(CONSTANTS, node.name)) return 'number'
      if (Object.hasOwn(TRUTH, node.name)) return 'test'
      const word = [...names].find(([, one]) => isWords(one) && one.some(each => each.toLowerCase() === node.name.toLowerCase()))
      if (word) throw new Error(`Put quotes round a word: ${word[0]} = '${node.name}'.`)
      throw new Error(`"${node.name}" is not a name here. The names are: ${[...names.keys()].join(', ')}.`)
    }
    case 'neg':
      need(node.a, 'number')
      return 'number'
    case 'bin':
      need(node.a, 'number')
      need(node.b, 'number')
      return 'number'
    case 'not':
      need(node.a, 'test')
      return 'test'
    case 'and':
    case 'or':
      need(node.a, 'test')
      need(node.b, 'test')
      return 'test'
    case 'is': {
      const [a, b] = [type(node.a), type(node.b)]
      if (isWords(a) !== isWords(b)) throw new Error(`${written(node.a)} and ${written(node.b)} cannot be compared: one is a word and the other is not.`)
      if (isWords(a) && isWords(b)) {
        if (node.op !== '=' && node.op !== '!=') throw new Error('Words can only be compared with = or !=.')
        if (!a.some(word => b.includes(word))) throw new Error(`${written(node.a)} is never ${written(node.b)}. It is one of: ${listed(node.a.t === 'text' ? b : a)}.`)
      }
      return 'test'
    }
    case 'call': {
      if (node.fn === 'if') {
        if (node.args.length !== 3) throw new Error('if needs three parts: if(test, this, that).')
        need(node.args[0]!, 'test')
        const [yes, no] = [type(node.args[1]!), type(node.args[2]!)]
        if (isWords(yes) && isWords(no)) return [...new Set([...yes, ...no])]
        if (yes !== no) throw new Error('Both answers of an if must be the same sort of thing: two numbers, two words or two tests.')
        return yes
      }
      if (isBest(node.fn)) {
        const [about] = node.args
        if (node.args.length !== 1 || about?.t !== 'name') throw new Error(`${node.fn}( ) takes the name of one result: ${node.fn}(profit).`)
        need(about, 'number')
        if (type(about) !== 'number') throw new Error(`${about.name} is true or false, so it has no ${node.fn}.`)
        return 'test'
      }
      if (names.has(node.fn)) throw new Error(`Write ${node.fn} * ( ) to multiply by ${node.fn}: ${node.fn}( ) reads as a function.`)
      const known = Object.hasOwn(FUNCTIONS, node.fn) ? FUNCTIONS[node.fn] : undefined
      if (!known) throw new Error(`"${node.fn}" is not a function. The functions are: if, ${Object.keys(FUNCTIONS).join(', ')}.`)
      const several = known.arity === 2 && node.args.length > 2
      if (node.args.length !== known.arity && !several) throw new Error(`${node.fn} takes ${known.arity === 1 ? 'one number' : 'two numbers or more'}, and has ${node.args.length} here.${node.fn === 'round' ? ' Numbers are already shown with 2 decimals at most.' : node.args.length === 1 && /^m(?:ax|in)$/.test(node.fn) ? ` To ask for the ${node.fn === 'max' ? 'most' : 'least'}, the goal is ${node.fn === 'max' ? 'most' : 'least'}( ).` : ''}`)
      node.args.forEach(arg => need(arg, 'number'))
      return 'number'
    }
  }
}

/** How far a test is from being true (or, for want = false, from being false): 0 when it is. For finding the nearest miss. */
export function missBy(node: Formula, values: Values, want = true): number {
  if (node.t === 'not') return missBy(node.a, values, !want)
  if (node.t === 'and' || node.t === 'or') {
    const [a, b] = [missBy(node.a, values, want), missBy(node.b, values, want)]
    return (node.t === 'and') === want ? a + b : Math.min(a, b)
  }
  if (Boolean(evaluate(node, values)) === want) return 0
  if (node.t !== 'is') return 1
  const [a, b] = [evaluate(node.a, values), evaluate(node.b, values)]
  return typeof a === 'string' || typeof b === 'string' ? 1 : Math.abs(Number(a) - Number(b)) || 1e-9
}
