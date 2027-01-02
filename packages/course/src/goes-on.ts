// A page that goes on with the program or the graph of the page before it. An author writes only what is new, and what is
// kept is always a whole page: the last picture with its right answer in it, the same for everybody, and then the new.
import { withHoles } from './lesson-types/run-code.js'
import { plotInputShape, solvePlot, startValues, type PlotInput } from './lesson-types/plot.js'
import { wholeCode } from './parts/code/run.js'

type Loose = Record<string, any>
const isObject = (value: unknown): value is Loose => !!value && typeof value === 'object' && !Array.isArray(value)
const listOf = (value: unknown): Loose[] => (Array.isArray(value) ? value : value === undefined || value === null ? [] : [value]).filter(isObject)

/** What an AI is told of it: of a program where code is taught, and else of a graph. */
export const GOES_ON_IN_WORDS = {
  program: '"goesOn": true keeps the program of the page before, with its right answer in it, so send only what is new: "change": [{ "line": 2, "to": "for week in range(___):" }], "add": "print(total)".',
  graph: '"goesOn": true keeps the graph of the page before, with its right answer on it, so send only what is new: "add": { "curves": [{ "formula": "3x" }] }.',
}

/** What an author writes beside "kind" on such a page. */
export const GOES_ON_FIELDS = ['goesOn', 'add', 'change'] as const
const WRITES_PROGRAM = ['run-code', 'write-code']
const DRAWN = ['curves', 'points', 'shapes'] as const

type Kept = { program: { language: string; code: string } } | { graph: Loose }

/** What a page leaves on the screen once it is answered right. */
function leftBy(page: unknown): Kept | null {
  if (!isObject(page)) return null
  const input: Loose = isObject(page.input) ? page.input : {}
  if (page.kind === 'run-code' && typeof input.code === 'string') return { program: { language: input.language ?? 'python', code: withHoles({ code: input.code }, listOf(input.holes).map(hole => hole.answer ?? null)) } }
  if (page.kind === 'write-code' && typeof input.solution === 'string') return { program: { language: input.language, code: wholeCode(input, input.solution) } }
  if (page.kind === 'plot') return graphOf(input)
  for (const { figure, plot } of listOf(page.before).reverse()) {
    if (isObject(figure) && (figure.type === 'program' || figure.type === 'code') && typeof figure.code === 'string') return { program: { language: figure.language ?? 'python', code: figure.code } }
    if (isObject(plot)) return graphOf(plot, input.sameAs)
  }
  return null
}

const A_FORMULA = /^[\dx+\-*/^(). ]+$/
const rounded = (value: number) => Number(value.toFixed(6))

/** A graph as its question leaves it: what was moved stands where it belongs, and nothing can be moved any more. */
function graphOf(written: Loose, typed?: unknown): Kept | null {
  const read = plotInputShape.safeParse({ prompt: 'The graph before', ...written })
  if (!read.success) return null
  const input: PlotInput = read.data
  const values = solvePlot(input).values ?? startValues(input)
  const named = (formula: string) => input.sliders.reduce((text, { name }) => text.replace(new RegExp(`\\b${name}\\b`, 'g'), `(${rounded(values[name]!)})`), formula)
  const placed = (value: unknown): unknown => (typeof value === 'string' ? named(value) : Array.isArray(value) ? value.map(placed) : value)
  return { graph: {
    x: input.x, y: input.y,
    ...Object.fromEntries((['grid', 'square', 'axes'] as const).filter(name => input[name] !== undefined).map(name => [name, input[name]])),
    curves: input.curves.flatMap(({ after: _, ...curve }) => (curve.formula !== 'answer' ? [{ ...curve, formula: named(curve.formula) }]
      : typeof typed === 'string' && A_FORMULA.test(typed) ? [{ ...curve, formula: typed }] : [])),
    points: input.points.map(({ min: _, max: __, ...point }) => ({ ...point, x: rounded(values[`${point.name}.x`] ?? point.x), y: rounded(values[`${point.name}.y`] ?? point.y), drag: 'none' })),
    ...(input.shapes ? { shapes: input.shapes.map(({ then, ...shape }) => ({ ...shape, of: placed(shape.of), ...(then ? { color: then } : {}) })) } : {}),
  } }
}

/** The old things and then the new. One with the name of an old one takes its place, and a curve without a name gets one. */
function joined(old: Loose[], more: Loose[], name: (typeof DRAWN)[number]): Loose[] {
  const taken = new Set(old.map(one => one.name ?? 'f'))
  const free = ['f', 'g', 'h', 'k', 'p', 'q'].filter(letter => !taken.has(letter))
  const added = name === 'curves' ? more.map(one => (one.name ? one : { ...one, name: free.shift() })) : more
  return [...old.filter(one => !added.some(other => one.name !== undefined && other.name === one.name)), ...added]
}

/** The marks of an author's page, which may stand beside "input" or in it. */
function marksOf(page: Loose): { marks: Loose; rest: Loose } {
  const { goesOn, add, change, ...rest } = page
  if (goesOn === undefined && isObject(rest.input) && 'goesOn' in rest.input) {
    const { goesOn, add, change, ...input } = rest.input
    return { marks: { goesOn, add, change }, rest: { ...rest, input } }
  }
  return { marks: { goesOn, add, change }, rest }
}

/** Every page with what it goes on with written into it. A page that brings a picture of its own keeps that. `fix` says
 *  what is wrong on page `at`. */
export function wentOn(pages: readonly unknown[]): { pages: unknown[] } | { at: number; fix: string } {
  const out: unknown[] = []
  for (const [at, page] of pages.entries()) {
    if (!isObject(page) || !('goesOn' in page || (isObject(page.input) && 'goesOn' in page.input))) { out.push(page); continue }
    const { marks: { goesOn, add, change }, rest } = marksOf(page)
    const input: Loose = isObject(rest.input) ? rest.input : {}
    const before = listOf(rest.before)
    if (!goesOn || typeof input.code === 'string' || before.some(part => part.plot || part.figure)) { out.push(rest); continue }
    const kept = at ? leftBy(out[at - 1]) : null
    if (!kept) return { at, fix: at ? `Page ${at} has "goesOn", and page ${at - 1} has no program or graph to go on with. Give page ${at} its own, without "goesOn".` : 'Page 0 has "goesOn", and there is no page before it. Give it its own program or graph, without "goesOn".' }
    if ('graph' in kept) {
      if (WRITES_PROGRAM.includes(rest.kind)) return { at, fix: `Page ${at} goes on with page ${at - 1}, which has a graph and no program. Give page ${at} its own "code", without "goesOn".` }
      const asks = rest.kind === 'plot'
      const more = isObject(add) ? add : {}
      const drawn = Object.fromEntries(DRAWN.map(name => [name, joined(kept.graph[name] ?? [], [...listOf(more[name]), ...(asks ? listOf(input[name]) : [])], name)] as const).filter(([, list]) => list.length))
      const graph = { ...kept.graph, ...more, ...(asks ? input : {}), ...drawn }
      out.push(asks ? { ...rest, input: graph } : { ...rest, before: [...before, { plot: graph }] })
      continue
    }
    if (rest.kind === 'plot') return { at, fix: `Page ${at} goes on with page ${at - 1}, which has a program and no graph. Leave "goesOn" out of page ${at}.` }
    const { language, code } = kept.program
    const lines = code.replace(/\n+$/, '').split('\n')
    for (const { line, to } of listOf(change)) {
      if (!Number.isInteger(line) || line < 1 || line > lines.length || typeof to !== 'string') return { at, fix: `"change" on page ${at} is a list like [{ "line": 2, "to": "the whole new line" }]. The program of page ${at - 1} has lines 1 to ${lines.length}:\n${lines.join('\n')}` }
      lines[line - 1] = to.replace(/\n+$/, '')
    }
    if (typeof add === 'string' && add.trim()) lines.push(add.replace(/^\n+|\s+$/g, ''))
    const program = lines.join('\n')
    out.push(WRITES_PROGRAM.includes(rest.kind) ? { ...rest, input: { ...input, language, code: program } }
      : { ...rest, before: [...before, { figure: { type: language === 'python' && /\bprint\(/.test(program) ? 'program' : 'code', language, code: program } }] })
  }
  return { pages: out }
}

/** A page of a draft as its author sent it, so that it follows when the page before it is mended. */
export function asWritten(whole: Loose, sent: unknown): Loose {
  if (!isObject(sent)) return whole
  const { marks, rest } = marksOf(sent)
  const had: Loose = isObject(rest.input) ? rest.input : {}
  if (!marks.goesOn || typeof had.code === 'string' || listOf(rest.before).some(part => part.plot || part.figure)) return whole
  const { before, input, ...page } = whole
  const marked = { ...page, ...Object.fromEntries(Object.entries(marks).filter(([, value]) => value !== undefined)) }
  if (page.kind === 'plot' || WRITES_PROGRAM.includes(page.kind)) {
    const drawn = page.kind === 'plot' ? ['x', 'y', ...DRAWN] : ['code', 'language']
    return { ...marked, ...(before ? { before } : {}), input: { ...Object.fromEntries(Object.entries(input as Loose).filter(([name]) => !drawn.includes(name))), ...Object.fromEntries(drawn.filter(name => name in had).map(name => [name, had[name]])) } }
  }
  const own = listOf(before).slice(0, -1)
  return { ...marked, ...(own.length ? { before: own } : {}), input }
}
