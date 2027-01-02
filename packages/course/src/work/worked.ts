// A worked example that Syntax writes itself, for a pair of equations in two letters, when a question asks for a move
// no example showed. It is another pair of the same kind, on other numbers, solved with the question's own moves. Each
// line gets its reason from reasons.ts, which proves it, and an example with a line it cannot prove is not made.
import { withReasons, type Equation } from './reasons.js'
import { equationIn, equivalent, movesIn, type Move } from './moves.js'

export type Method = 'put-in' | 'letter-alone' | 'add-equations' | 'subtract-equations' | 'scale-add' | 'scale-subtract'

/** The method of a question, from its moves: the moves of the example that shows them all. */
export function methodFor(moves: readonly Move[]): Method | null {
  if (moves.includes('letter-alone')) return 'letter-alone'
  if (moves.includes('scale-equation')) return moves.includes('subtract-equations') ? 'scale-subtract' : 'scale-add'
  if (moves.includes('subtract-equations')) return 'subtract-equations'
  if (moves.includes('add-equations')) return 'add-equations'
  if (moves.includes('put-in')) return 'put-in'
  return null
}

const TITLE: Record<Method, string> = {
  'put-in': 'Putting One Equation Into the Other',
  'letter-alone': 'Getting a Letter Alone First',
  'add-equations': 'Adding the Equations',
  'subtract-equations': 'Taking One Equation From the Other',
  'scale-add': 'Multiplying an Equation First',
  'scale-subtract': 'Multiplying an Equation First',
}

/** "2x + 3y - 4" from its terms: a number with its letter, or alone. A term of 0 is left out. */
function side(terms: readonly (readonly [number, string])[]): string {
  const kept = terms.filter(([k]) => k !== 0)
  if (!kept.length) return '0'
  return kept.map(([k, letter], n) => {
    const size = Math.abs(k) === 1 && letter ? letter : `${Math.abs(k)}${letter}`
    return n ? `${k < 0 ? '-' : '+'} ${size}` : `${k < 0 ? '-' : ''}${size}`
  }).join(' ')
}
const times = (k: number, inside: string) => `${k === -1 ? '-' : k === 1 ? '' : k}(${inside})`
const value = (n: number) => (n < 0 ? `(${n})` : String(n))
/** "3(2)", "(-1)" or "2": a number put in for a letter, with what stood in front of the letter. */
const putFor = (k: number, n: number) => (k === 1 ? value(n) : k === -1 ? `-${value(n)}` : `${k}(${n})`)

interface Pair { a1: number; b1: number; c1: number; a2: number; b2: number; c2: number }

/** The lines of the working, after the two equations: each one a single move from what stands before it. */
function working(method: Method, [A, O]: readonly [string, string], { a1, b1, c1, a2, b2, c2 }: Pair, [A0, O0]: readonly [number, number]): string[] | null {
  const eq = (left: string, right: string | number) => `${left} = ${right}`
  const lines: string[] = []
  // From a line that holds one letter, "bO + k = r", to its value.
  const finish = (letter: string, k: number, rest: number, r: number, is: number) => {
    if (rest !== 0) lines.push(eq(side([[k, letter], [rest, '']]), r))
    if (rest !== 0 || k === 1) lines.push(eq(side([[k, letter]]), r - rest))
    if (k !== 1) lines.push(eq(letter, is))
  }
  if (method === 'put-in') {
    // A = b1·O + c1, and a2·A + b2·O = c2.
    lines.push(eq(`${times(a2, side([[b1, O], [c1, '']]))} + ${side([[b2, O]])}`.replace('+ -', '- '), c2))
    lines.push(eq(side([[a2 * b1, O], [a2 * c1, ''], [b2, O]]), c2))
    finish(O, a2 * b1 + b2, a2 * c1, c2, O0)
    lines.push(eq(A, `${putFor(b1, O0)}${c1 ? ` ${c1 < 0 ? '-' : '+'} ${Math.abs(c1)}` : ''}`), eq(A, A0))
    return lines
  }
  if (method === 'letter-alone') {
    // A + b1·O = c1 gives A = c1 - b1·O, put into a2·A + b2·O = c2.
    const alone = side([[c1, ''], [-b1, O]])
    lines.push(eq(A, alone))
    lines.push(eq(`${times(a2, alone)} + ${side([[b2, O]])}`.replace('+ -', '- '), c2))
    lines.push(eq(side([[a2 * c1, ''], [-a2 * b1, O], [b2, O]]), c2))
    const k = b2 - a2 * b1
    lines.push(eq(side([[a2 * c1, ''], [k, O]]), c2))
    lines.push(eq(side([[k, O]]), c2 - a2 * c1))
    if (k !== 1) lines.push(eq(O, O0))
    lines.push(eq(A, `${c1} ${b1 < 0 ? '+' : '-'} ${putFor(Math.abs(b1), O0)}`), eq(A, A0))
    return lines
  }
  const scaled = method === 'scale-add' || method === 'scale-subtract'
  const k = scaled ? (method === 'scale-add' ? -b2 / b1 : b2 / b1) : 1
  if (scaled) lines.push(eq(side([[k * a1, A], [k * b1, O]]), k * c1))
  const adding = method === 'add-equations' || method === 'scale-add'
  const joined = adding ? k * a1 + a2 : k * a1 - a2
  lines.push(eq(side([[joined, A]]), adding ? k * c1 + c2 : k * c1 - c2))
  if (joined !== 1) lines.push(eq(A, A0))
  // Back into the first equation as it was given.
  lines.push(eq(`${putFor(a1, A0)} + ${side([[b1, O]])}`.replace('+ -', '- '), c1))
  if (a1 !== 1) lines.push(eq(side([[a1 * A0, ''], [b1, O]]), c1))
  lines.push(eq(side([[b1, O]]), c1 - a1 * A0))
  if (b1 !== 1) lines.push(eq(O, O0))
  return lines
}

/** The numbers of a pair for a method: small, whole, and the letters' values whole too. */
function* pairsFor(method: Method): Generator<{ pair: Pair; values: [number, number] }> {
  const values: [number, number][] = [[4, 1], [2, 5], [5, 3], [1, 4], [3, 2], [6, 1], [3, -1], [-2, 3], [2, -3]]
  for (const [A0, O0] of values) {
    const make = (a1: number, b1: number, a2: number, b2: number) => ({ pair: { a1, b1, c1: a1 * A0 + b1 * O0, a2, b2, c2: a2 * A0 + b2 * O0 }, values: [A0, O0] as [number, number] })
    if (method === 'put-in') for (const [b1, a2, b2] of [[2, 3, 1], [3, 2, -1], [2, 4, -3], [-2, 3, 2]]) {
      // A = b1·O + c1 is stored as a1 = 1: A - b1·O = c1.
      const pair = { a1: 1, b1: b1!, c1: A0 - b1! * O0, a2: a2!, b2: b2!, c2: a2! * A0 + b2! * O0 }
      if (a2! * b1! + b2! !== 0) yield { pair, values: [A0, O0] }
    }
    if (method === 'letter-alone') for (const [b1, a2, b2] of [[3, 2, -1], [2, 3, 1], [4, 2, 3], [-2, 3, 1]]) if (b2! - a2! * b1! !== 0) yield make(1, b1!, a2!, b2!)
    if (method === 'add-equations') for (const [a1, b, a2] of [[2, 3, 1], [3, 2, 1], [1, 4, 3], [2, 1, 3]]) yield make(a1!, b!, a2!, -b!)
    if (method === 'subtract-equations') for (const [a1, b, a2] of [[3, 2, 1], [4, 3, 2], [5, 2, 3], [3, 1, 2]]) yield make(a1!, b!, a2!, b!)
    if (method === 'scale-add') for (const [a1, b1, a2, k] of [[3, 1, 2, 2], [2, 1, 3, 3], [1, 2, 3, 2], [4, 1, 1, 3]]) if (k! * a1! + a2! !== 0) yield make(a1!, b1!, a2!, -k! * b1!)
    if (method === 'scale-subtract') for (const [a1, b1, a2, k] of [[3, 1, 2, 2], [4, 1, 3, 3], [2, 1, 1, 3], [5, 2, 3, 2]]) if (k! * a1! - a2! !== 0) yield make(a1!, b1!, a2!, k! * b1!)
  }
}

const SAID: Record<Method, (A: string, O: string, pair: Pair) => string> = {
  'put-in': (A, O, { b1, c1 }) => `The first equation says what $${A}$ equals. Put $${side([[b1, O], [c1, '']])}$ in place of $${A}$ in the second equation, and only $${O}$ is left.`,
  'letter-alone': (A, O) => `Neither equation has a letter alone yet. In the first one, $${A}$ has no number in front of it, so get $${A}$ alone there first. Then put what it equals into the second equation, and only $${O}$ is left.`,
  'add-equations': (_, O, { b1, b2 }) => `$${side([[b1, O]])}$ and $${side([[b2, O]])}$ are opposites, so adding the two equations makes $${O}$ cancel. Both sides of each equation are equal, so their sums are equal too.`,
  'subtract-equations': (_, O, { b1 }) => `Both equations have $${side([[b1, O]])}$, so taking one equation from the other makes $${O}$ cancel. You take equal amounts from both sides, so what is left is still equal.`,
  'scale-add': (_, O, { b1, b2 }) => `No letter cancels yet. Multiply every term of the first equation by $${-b2 / b1}$, on both sides, and $${side([[b1, O]])}$ becomes $${side([[-b2, O]])}$, the opposite of $${side([[b2, O]])}$. Then adding makes $${O}$ cancel.`,
  'scale-subtract': (_, O, { b1, b2 }) => `No letter cancels yet. Multiply every term of the first equation by $${b2 / b1}$, on both sides, and $${side([[b1, O]])}$ becomes $${side([[b2, O]])}$, as in the second. Then taking one from the other makes $${O}$ cancel.`,
}

/**
 * A worked example of `method` in the letters `[A, O]`: A is found first, O is the one that cancels or is left. It uses
 * none of the equations in `avoid`, so it never solves a question of the lesson. Null when no pair proves every line.
 */

export function workedExample(method: Method, letters: readonly [string, string], avoid: readonly Equation[]): { title: string; body: string } | null {
  const [A, O] = letters
  // The values the lesson's own questions come to are left to them: "x = 3" five pages running needs no maths.
  const found = (letter: string) => new Set(avoid.filter(one => one.left.trim() === letter && /^-?\d+$/.test(one.right.trim())).map(one => Number(one.right)))
  const taken = [found(A), found(O)]
  const all = [...pairsFor(method)]
  for (const { pair, values } of [...all.filter(({ values }) => !taken[0]!.has(values[0]) && !taken[1]!.has(values[1])), ...all]) {
    const first = method === 'put-in' ? `${A} = ${side([[pair.b1, O], [pair.c1, '']])}` : `${side([[pair.a1, A], [pair.b1, O]])} = ${pair.c1}`
    const second = `${side([[pair.a2, A], [pair.b2, O]])} = ${pair.c2}`
    if ([first, second].some(one => avoid.some(other => equivalent(equationIn(one)!, other)))) continue
    const lines = working(method, letters, pair, values)
    if (!lines) continue
    const body = [SAID[method](A, O, pair), `$${first}$\n$${second}$`, lines.map(line => `$${line}$`).join('\n'), `Both equations are true for $${A} = ${values[0]}$ and $${O} = ${values[1]}$.`].join('\n\n')
    const reasoned = withReasons(body)
    const told = reasoned.split('\n').filter(line => /^\$[^$]+\$ \(.+\)$/.test(line)).length
    // Every line is proved, and the example shows every move of its method.
    const moves = movesIn([first, second, ...lines].map(one => equationIn(one)!), 2).map(({ move }) => move)
    const needs: Move[] = method === 'letter-alone' ? ['letter-alone', 'put-in'] : method === 'scale-add' ? ['scale-equation', 'add-equations'] : method === 'scale-subtract' ? ['scale-equation', 'subtract-equations'] : [method]
    if (told === lines.length && needs.every(move => moves.includes(move))) return { title: TITLE[method], body: reasoned }
  }
  return null
}
