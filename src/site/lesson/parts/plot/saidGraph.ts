// The graph of an explanation that has none of its own. Words about "y = (x + 1)(x - 5)" stand beside that curve, with the
// places they name marked on it, so nobody has to picture it. Only a line or a parabola is drawn: its whole shape is known,
// so the paper can be cut to show all of what matters.
import { curvesAt, formulaSaid, GraphShown, type PlotInput } from '@syntax-platform/course'

const MATHS = /\$([^$]+)\$/g
/** A table is working, step by step, and its equations are not what the page is about. */
const TABLE = /^\s*\|.*$/gm
const CURVE = /^(?:y|[a-zA-Z]\(x\))\s*=/
const AT_X = /^x\s*=\s*(-?\d+(?:\.\d+)?)$/
const PLACE = /^\(\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*\)$/

const near = (a: number, b: number) => Math.abs(a - b) < 1e-6
const graphs = new Map<string, PlotInput | null>()

function read(text: string): PlotInput | null {
  const maths = [...text.replace(/```[\s\S]*?```/g, '').replace(TABLE, '').matchAll(MATHS)].map(([, latex]) => latex!.replace(/\\mark\{([^{}]*)\}/g, '$1').trim())
  const formulas = [...new Set(maths.filter(one => CURVE.test(one)).map(one => formulaSaid(one).replace(/\s+/g, ' ')).filter(formula => formula.includes('x')))]
  const formula = formulas[0]
  if (!formula || formulas.length > 1) return null
  const first = GraphShown.safeParse({ curves: [{ formula }] })
  if (!first.success) return null
  const f = curvesAt(first.data, {}).f!
  // What a parabola of these three places says at a fourth and a fifth.
  const c = f(0), a = (f(1) + f(-1)) / 2 - c, b = (f(1) - f(-1)) / 2
  if (![3, -4.5].every(x => near(f(x), a * x * x + b * x + c)) || (near(a, 0) && near(b, 0))) return null

  const bends = !near(a, 0)
  const turn = bends ? -b / (2 * a) : -c / b
  const named = [
    ...maths.flatMap(one => { const x = AT_X.exec(one.split(/\\quad|\\Rightarrow/).at(-1)!.replace(/\\text\{[^{}]*\}/g, '').trim()); return x ? [Number(x[1])] : [] })
      .filter(x => near(f(x), 0) || (bends && near(x, turn))).map(x => [x, f(x)] as const),
    ...maths.flatMap(one => { const place = PLACE.exec(one); return place ? [[Number(place[1]), Number(place[2])] as const] : [] }).filter(([x, y]) => near(f(x), y)),
  ]
  const marks = named.filter(([x], i) => named.findIndex(([other]) => near(other, x)) === i).slice(0, 4)

  const reach = marks.map(([x]) => Math.abs(x - turn))
  const crosses = bends && b * b - 4 * a * c > 0 ? Math.sqrt(b * b - 4 * a * c) / Math.abs(2 * a) : 0
  const half = Math.ceil(Math.max(3, crosses, ...reach)) + 1
  const x = { min: Math.min(-1, Math.floor(turn - half)), max: Math.max(1, Math.ceil(turn + half)) }
  const wide = x.max - x.min
  const heights = [0, ...marks.map(([, y]) => y), bends ? f(turn) : c]
  const [low, high] = [Math.min(...heights), Math.max(...heights)]
  const room = Math.max(2, Math.ceil((wide * 0.9 - (high - low)) / (bends ? 3 : 2)))
  // More paper on the side a parabola opens to.
  const y = { min: Math.floor(low - room * (bends && a < 0 ? 2 : 1)), max: Math.ceil(high + room * (bends && a > 0 ? 2 : 1)) }
  const drawn = GraphShown.safeParse({
    x, y, curves: [{ formula }],
    points: marks.map(([at, up], i) => ({ name: 'ABCD'[i], x: at, y: up + 0, drag: 'none', color: 'orange' })),
  })
  return drawn.success ? drawn.data : null
}

/** The graph that goes with an explanation, or null where its words name no curve, or more than one. */
export function graphOfWords(text: string): PlotInput | null {
  if (!graphs.has(text)) graphs.set(text, read(text))
  return graphs.get(text)!
}
