// The lines a page names and the lines its graph draws. A page that says $2x - y = 1$ and draws $y = 2x + 1$ shows
// a wrong picture, the worst thing a page can do: it is believed.
import type { PageDoc } from '../doc.js'
import { evaluate, namesIn, parseFormula, type Formula } from '../lesson-types/formula.js'

/** "$2x - y = 1$" as a formula the graph can read: left minus right, zero on the line. */
function lineOf(latex: string): Formula | null {
  const plain = latex
    .replace(/\\mark\{((?:[^{}]|\{[^{}]*\})*)\}/g, '$1')
    .replace(/\\frac\{([^{}]+)\}\{([^{}]+)\}/g, '(($1)/($2))')
    .replace(/\\left|\\right/g, '')
    .replace(/\\cdot|\\times/g, '*')
    .replace(/[−–]/g, '-')
  if (/\\|[<>≤≥≠]/.test(plain)) return null
  const sides = plain.split('=')
  if (sides.length !== 2 || !/(?<![a-zA-Z])x(?![a-zA-Z])/.test(plain) || !/(?<![a-zA-Z])y(?![a-zA-Z])/.test(plain)) return null
  try {
    const formula = parseFormula(`(${sides[0]!.replace(/[{}]/g, '')}) - (${sides[1]!.replace(/[{}]/g, '')})`)
    const { names } = namesIn(formula)
    return [...names].every(name => name === 'x' || name === 'y') ? formula : null
  } catch { return null }
}

const AT = [-2, 0, 1, 3]
const valueOf = (formula: Formula, x: number, y = 0) => {
  const value = evaluate(formula, { x, y })
  return typeof value === 'number' && Number.isFinite(value) ? value : NaN
}
/** y at each x of AT, for a straight line in x and y that is not upright. Null for anything else. */
function heights(line: Formula): number[] | null {
  const ys = AT.map(x => {
    const none = valueOf(line, x), one = valueOf(line, x, 1), two = valueOf(line, x, 2)
    // Straight in y: each step of y changes it by the same.
    if (Math.abs((two - one) - (one - none)) > 1e-9 || Math.abs(one - none) < 1e-12) return NaN
    return -none / (one - none)
  })
  if (ys.some(Number.isNaN)) return null
  // Straight in x too.
  const slope = (ys[1]! - ys[0]!) / (AT[1]! - AT[0]!)
  return ys.every((y, n) => Math.abs(y - (ys[0]! + slope * (AT[n]! - AT[0]!))) < 1e-9) ? ys : null
}
const drawnAt = (formula: string) => {
  try {
    const curve = parseFormula(formula)
    return [...namesIn(curve).names].every(name => name === 'x') ? AT.map(x => valueOf(curve, x)) : null
  } catch { return null }
}
const same = (a: readonly number[], b: readonly number[]) => a.every((one, n) => Math.abs(one - b[n]!) < 1e-6)
const formulaFor = ([at0, at1]: readonly number[]) => {
  const slope = at1! - at0!, cut = at0!
  const number = (n: number) => String(Math.round(n * 1000) / 1000)
  const times = slope === 1 ? 'x' : slope === -1 ? '-x' : `${number(slope)}x`
  return slope === 0 ? number(cut) : cut === 0 ? times : `${times} ${cut < 0 ? '-' : '+'} ${number(Math.abs(cut))}`
}

/** The straight lines the page names, once each. */
function namedOn(page: PageDoc) {
  const input = (page.input ?? {}) as { body?: unknown; prompt?: unknown }
  const told = [...(page.before ?? []).map(part => ('text' in part ? part.text : '')), input.body, input.prompt].filter((one): one is string => typeof one === 'string').join('\n')
  return [...told.matchAll(/\$([^$]+)\$/g)].flatMap(([, latex]) => {
    const line = lineOf(latex!)
    const ys = line && heights(line)
    return ys ? [{ latex: latex!.trim(), ys }] : []
  }).filter((one, n, all) => all.findIndex(other => same(other.ys, one.ys)) === n)
}
/** The straight lines a graph draws, each with whether the page names it. */
function drawnOn(plot: { curves?: readonly { formula: string }[] }, named: ReturnType<typeof namedOn>) {
  return (plot.curves ?? []).flatMap((curve, at) => {
    const ys = drawnAt(curve.formula)
    return ys && lineOf(`y = ${curve.formula}`) && heights(lineOf(`y = ${curve.formula}`)!) ? [{ at, formula: curve.formula, ys, named: named.some(one => same(one.ys, ys)) }] : []
  })
}

/** The graph of a page draws lines, and none of them is a line the page names: what it should draw instead. */
export function linesNotDrawn(page: PageDoc): string | null {
  if (page.kind === 'plot') return null
  const named = namedOn(page)
  if (!named.length) return null
  for (const part of page.before ?? []) {
    const curves = 'plot' in part ? drawnOn(part.plot, named) : []
    if (!curves.length || curves.some(curve => curve.named)) continue
    return `The page names ${named.map(one => `$${one.latex}$`).join(' and ')}, and its graph draws ${curves.map(curve => `"${curve.formula}"`).join(' and ')}, which is none of them. As formulas of x, the page's lines are ${named.map(one => `"${formulaFor(one.ys.slice(1, 3))}"`).join(' and ')}.`
  }
  return null
}

/** Where one line the graph draws is wrong and one line the page names is missing, only one picture can be meant: the
 *  wrong curve is drawn as the missing line. */
export function linesPutRight<T>(page: T): T {
  const sent = page as PageDoc
  if (!sent || typeof sent !== 'object' || sent.kind === 'plot' || !Array.isArray(sent.before) || !sent.before.some(part => part && 'plot' in part)) return page
  const named = namedOn(sent)
  if (!named.length) return page
  let changed = false
  const before = sent.before.map(part => {
    if (!part || !('plot' in part) || !Array.isArray(part.plot.curves)) return part
    const curves = drawnOn(part.plot, named)
    const wrong = curves.filter(curve => !curve.named)
    const missing = named.filter(one => !curves.some(curve => same(curve.ys, one.ys)))
    if (wrong.length !== 1 || missing.length !== 1) return part
    changed = true
    return { ...part, plot: { ...part.plot, curves: part.plot.curves.map((curve, at) => (at === wrong[0]!.at ? { ...curve, formula: formulaFor(missing[0]!.ys.slice(1, 3)) } : curve)) } }
  })
  return changed ? ({ ...sent, before } as T) : page
}
