// What a point names on a page (`point` and `pick` of a page's help, in doc.ts). The checker (help.ts) and the lesson both ask here, so they never
// disagree.
import type { PageContent, PageDoc } from './doc.js'
import { graphOf } from './lesson-types/choose-points.js'
import { planeNames, plotInputShape } from './lesson-types/plot.js'
import { saidIn } from './said.js'

/** What a point names: words of the page as they are written there, a piece of its program, a line of it counted from 1,
 *  a place on its graph, a part of it by its name, or a whole graph, table or picture. */
export type Pointed =
  | { on: 'words'; words: string }
  | { on: 'code'; code: string }
  | { on: 'line'; line: number; code: string }
  | { on: 'place'; x: number; y: number }
  | { on: 'part'; name: string }
  | { on: 'graph' | 'table' | 'picture' }

type Loose = Record<string, any>
export interface Axis { min: number; max: number }
export interface Seen { /** All that is written there, outside its programs. */ texts: string[]; programs: string[]; graph: { x?: Axis; y?: Axis } | null; table: boolean; picture: boolean }

const list = (value: unknown): Loose[] => (Array.isArray(value) ? value.filter(one => one && typeof one === 'object') : [])
export const strings = (values: unknown[]) => values.filter((one): one is string => typeof one === 'string' && !!one.trim())
const FENCES = /```[^\n]*\n([\s\S]*?)(?:```|$)/g
/** The fields of a drawing that are words on it. */
const WRITTEN = new Set(['says', 'name', 'names', 'title', 'label', 'lines', 'across', 'down', 'cells', 'unit'])
function writtenIn(value: unknown, field = ''): string[] {
  if (typeof value === 'string') return WRITTEN.has(field) ? [value] : []
  if (Array.isArray(value)) return value.flatMap(one => writtenIn(one, field))
  return value && typeof value === 'object' ? Object.entries(value).flatMap(([key, one]) => writtenIn(one, key)) : []
}
const ON_A_GRAPH = new Set(['plot', 'choose-points', 'move-shape'])
const DRAWN = new Set(['take-hold', 'maths-simulation', 'science-simulation', 'logic-gates', 'drive-rover', 'problem'])

/** What somebody sees of a page before they answer it. */
export function seenOn(page: PageDoc): Seen {
  const input = (page.input && typeof page.input === 'object' ? page.input : {}) as Loose
  const before: PageContent[] = Array.isArray(page.before) ? page.before : []
  const figures: Loose[] = [...before.flatMap(part => ('figure' in part ? [part.figure] : [])), ...list([input.figure, input.picture])]
  const plots = before.flatMap(part => ('plot' in part ? [part.plot] : []))
  const said = [saidIn(page), ...strings([input.teach, input.text])].join('\n')
  const gapped = typeof input.language === 'string' && typeof input.text === 'string' ? [input.text] : []
  const programs = [
    ...figures.filter(({ type }) => type === 'code' || type === 'program').map(({ code }) => code),
    ...(typeof input.code === 'string' ? [[input.above, input.code, input.below].filter(part => typeof part === 'string').join('\n')] : []),
    ...list(input.files).map(({ code }) => code), ...gapped, ...[...said.matchAll(FENCES)].map(([, code]) => code),
  ]
  const others = figures.filter(({ type }) => type !== 'code' && type !== 'program')
  const shapes = JSON.stringify(others)
  const graph = ON_A_GRAPH.has(page.kind) ? { x: input.x, y: input.y } : plots[0] ? { x: plots[0].x, y: plots[0].y }
    : before.some(part => 'motion' in part) || /"type":"(?:grid|curve)"/.test(shapes) ? {} : null
  return {
    texts: [said.replace(FENCES, '\n'), ...others.flatMap(figure => writtenIn(figure)), ...plots.flatMap(plot => writtenIn(plot)), ...writtenIn([input.controls, input.results, input.curves, input.points])],
    programs: strings(programs), graph,
    table: /^\s*\|.*\|/m.test(said) || shapes.includes('"type":"table"'),
    picture: !!graph || !!others.length || DRAWN.has(page.kind) || before.some(part => 'picture' in part),
  }
}

/** Two pieces of writing are the same when only their marks, quotes, spaces or capitals differ: "$3x + 3$" is "3x+3". */
export const sameWriting = (text: string) => text.replace(/\[\[([^|\]]+)\|[^\]]+\]\]/g, '$1')
  .replace(/\\[dt]?frac\s*\{([^{}]*)\}\s*\{([^{}]*)\}/g, '$1/$2').replace(/\\times|\\cdot/g, '×').replace(/\\div/g, '÷').replace(/\\[a-z]+/gi, '')
  .replace(/[*`${}\s\u2060\\]/g, '').replace(/[“”„«»]/g, '"').replace(/[‘’]/g, "'").replace(/−/g, '-')
  .replace(/["']|[.,;:!?](?!\d)/g, '').toLowerCase()

/** How alike two are, from 0 to 1, by the pairs of letters they share. Other numbers are never alike. */
function alike(a: string, b: string): number {
  const numbers = (text: string) => (text.match(/\d+/g) ?? []).sort().join()
  if (numbers(a) !== numbers(b)) return 0
  const pairs = (text: string) => Array.from({ length: Math.max(0, text.length - 1) }, (_, n) => text.slice(n, n + 2))
  const [one, two] = [pairs(a), pairs(b)]
  const left = [...two]
  const both = one.filter(pair => { const at = left.indexOf(pair); if (at < 0) return false; left.splice(at, 1); return true }).length
  return (2 * both) / (one.length + two.length || 1)
}
export function closest(wanted: string, all: readonly string[]): { text: string; n: number; how: number } | null {
  const best = all.map((text, n) => ({ text, n, how: alike(sameWriting(wanted), sameWriting(text)) })).sort((a, b) => b.how - a.how)[0]
  return best && best.how ? best : null
}

/** The names of what stands on a page's graph. */
export function partsOn(page: PageDoc): string[] {
  const input = (page.input ?? {}) as Loose
  const plots = (Array.isArray(page.before) ? page.before : []).flatMap(part => ('plot' in part ? [part.plot as Loose] : []))
  const own = page.kind === 'plot' ? [input] : page.kind === 'choose-points' ? [graphOf(input as Parameters<typeof graphOf>[0])] : []
  return [...new Set([...own, ...plots].flatMap(plot => {
    const read = plotInputShape.safeParse({ ...plot, prompt: plot.prompt || '?' })
    if (!read.success) return []
    const { curves, points, sliders, shapes, across, up } = planeNames(read.data)
    return [...curves, ...page.kind === 'choose-points' && plot === own[0] ? points.filter((_, i) => input.points[i].label) : points, ...sliders, ...shapes, across, up].filter(name => name !== null)
  }))]
}

const LINE = /^(?:the )?line (\d{1,3})$/i
const PLACE = /^\(\s*([-−]?\d+(?:\.\d+)?)\s*[,;]\s*([-−]?\d+(?:\.\d+)?)\s*\)$/
const WHOLE = /^(?:the )?(graph|table|picture)$/i
const inside = (value: number, axis?: Axis) => !axis || typeof axis.min !== 'number' || (value >= axis.min && value <= axis.max)
const number = (text: string) => Number(text.replace('−', '-'))
export const bare = (text: string) => text.trim().replace(/^["'“‘`$]+|["'”’`$]+$/g, '').trim()

/** What `point` names on this page, or null when it names nothing there. */
export function pointsTo(page: PageDoc, point: string): Pointed | null {
  const { texts, programs, graph, table, picture } = seenOn(page)
  const named = bare(point)
  const line = LINE.exec(named)
  if (line) {
    const code = programs.find(program => program.split('\n').length >= Number(line[1]))?.split('\n')[Number(line[1]) - 1]
    return code === undefined || !Number(line[1]) ? null : { on: 'line', line: Number(line[1]), code }
  }
  const place = graph && PLACE.exec(named)
  if (place) {
    const [x, y] = [number(place[1]!), number(place[2]!)]
    return inside(x, graph.x) && inside(y, graph.y) ? { on: 'place', x, y } : null
  }
  const whole = WHOLE.exec(named)?.[1]?.toLowerCase() as 'graph' | 'table' | 'picture' | undefined
  if (whole && { graph, table, picture }[whole]) return { on: whole }
  const wanted = sameWriting(named)
  const part = partsOn(page).find(name => sameWriting(name) === sameWriting(named.replace(/^the /i, '')))
  if (part) return { on: 'part', name: part }
  if (!wanted) return null
  const inCode = programs.some(program => sameWriting(program).includes(wanted))
  // A plain word is looked for in the sentences first, and anything that looks like code in the program.
  const words = texts.some(text => sameWriting(text).includes(wanted))
  if (inCode && (!words || /[^\p{L}\s'’-]/u.test(named) || /^\s*`/.test(point))) return { on: 'code', code: named }
  return words ? { on: 'words', words: named } : null
}
