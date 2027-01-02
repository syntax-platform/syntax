// Ten lesson types ended, because each could be passed without working anything out (N240). A page somebody saved of one
// opens as a type that stays (N186): the same question, answer and replies, under the same id. Nothing here reads the
// declarations of the ten, so they can be deleted and this goes on working.
import { PageContent, type PageDoc } from './doc.js'
import { drawingFaults } from './drawing/check.js'
import { pickedParts, rangesOf, solve, tapsOf } from './drawing/machine.js'
import type { Picture } from './drawing/schema.js'
import { evaluate, parseRule, type Value, type Values } from './lesson-types/formula.js'

export const ENDED = ['build-from-tiles', 'change-and-see', 'choose-many', 'choose-points', 'fill-gaps', 'match-pairs', 'move-shape', 'read-code', 'solve-clues', 'take-hold'] as const
export type Ended = (typeof ENDED)[number]

type Turned = Pick<PageDoc, 'kind' | 'input'> & { shown?: PageContent[] }
interface Choice { label: string; hint?: string }

/** Sorted by what they say, so the place of an answer tells nothing. */
const inOrder = (all: Choice[]) => [...all].sort((a, b) => a.label.localeCompare(b.label, 'en', { numeric: true }) || (a.label < b.label ? -1 : 1))
const short = (text: string, most: number) => (text.length <= most ? text : undefined)
const say = (...parts: (string | undefined)[]) => parts.filter(Boolean).join('\n\n')

/** The question and its answer, to read. What is left when nothing can be asked. */
const told = (prompt: string, answer: string, why?: string): Turned => ({ kind: 'text', input: { body: say(prompt, answer, why).slice(0, 1200) } })

function oneOf(prompt: string, right: string, wrong: Choice[], why?: string): Turned {
  const others = wrong.filter((one, i) => one.label !== right && wrong.findIndex(({ label }) => label === one.label) === i).slice(0, 3)
  if (!others.length || prompt.length > 400 || [right, ...others.map(one => one.label)].some(label => label.length > 400)) return told(prompt, right, why)
  const choices = inOrder([{ label: right }, ...others]).map(({ label, hint }, i) => ({ id: `c${i + 1}`, label, ...(hint && hint.length <= 200 ? { hint } : {}) }))
  return { kind: 'choose-one', input: { prompt, choices, answer: choices.find(({ label }) => label === right)!.id, ...(why ? { why } : {}) } }
}

/** Every right one was chosen. Now the whole set is: the right one, one with a wrong thing in it, one with a thing missing. */
function setOf(prompt: string, all: (Choice & { right: boolean })[], why?: string): Turned {
  const right = all.filter(one => one.right), wrong = all.filter(one => !one.right)
  if (right.length === 1) return oneOf(prompt, right[0]!.label, [...wrong.filter(one => one.hint), ...wrong.filter(one => !one.hint)], why)
  // "1 and 0, 0 and 1" cannot be read, so names of more than a word stand on a line each.
  const apart = all.some(({ label }) => /[,\s]/.test(label)) ? '\n' : ', '
  const set = (some: Choice[]) => all.filter(one => some.some(({ label }) => label === one.label)).map(({ label }) => label).join(apart)
  const [worst = wrong[0], next] = [...wrong.filter(one => one.hint), ...wrong.filter(one => !one.hint)]
  const less = right.slice(0, -1)
  return oneOf(prompt, set(right), worst ? [
    { label: set([...right, worst]), hint: worst.hint },
    { label: set(less), hint: 'These are right, and one more is.' },
    { label: set([...less, next ?? worst]), hint: (next ?? worst).hint },
  ] : [], why)
}

const TURN: Record<Ended, (q: any) => Turned> = {
  'choose-many': q => setOf(q.prompt, q.choices.map((one: Choice & { id: string }) => ({ label: one.label, hint: one.hint, right: q.answers.includes(one.id) })), q.why),

  'choose-points'(q) {
    const places = q.points.map((point: any) => ({ ...point, label: point.label ?? `(${minus(point.x)}, ${minus(point.y)})` }))
    // A graph over a question holds six points.
    const kept = [...places.filter((point: any) => point.right), ...places.filter((point: any) => !point.right)].slice(0, 6)
    const { x, y, curves, shapes, grid } = q
    const points = kept.map((point: any, i: number) => ({ name: `P${i}`, x: point.x, y: point.y, drag: 'none', ...(point.label.startsWith('(') ? {} : { label: point.label }) }))
    return { ...setOf(q.prompt, kept.map((point: any) => ({ label: point.label, hint: point.hint, right: !!point.right })), q.why), shown: [{ plot: { x, y, curves, ...(shapes ? { shapes } : {}), ...(grid === undefined ? {} : { grid }), points } } as unknown as PageContent] }
  },

  'match-pairs'({ prompt, pairs, why }) {
    const asked = pairs.find((pair: any) => pair.hint) ?? pairs[0]
    const all = pairs.map((pair: any) => `${pair.left}: ${pair.right}`).join('\n')
    return oneOf(say(prompt, `${asked.left}:`), asked.right, pairs.filter((pair: any) => pair !== asked).map((pair: any) => ({ label: pair.right, hint: asked.hint })), short(say(why, all), 400) ?? why)
  },

  'fill-gaps'(q) {
    const fill = (tiles: string[]) => tiles.map(tile => (q.language ? `\`${tile}\`` : tile)).join(q.answers.some((tile: string) => tile.includes(',')) ? ' ; ' : ', ')
    const right = [q.answers, ...(q.also ?? [])].map(fill)
    const ways: { tiles: string[]; put: string; gap: number }[] = q.answers.flatMap((answer: string, gap: number) => [...(q.instead?.[gap] ?? []), ...(q.extra ?? []), ...(q.instead ? [] : q.answers)]
      .filter((put: string) => put !== answer).map((put: string) => ({ put, gap, tiles: q.answers.map((tile: string, i: number) => (i === gap ? put : tile)) })))
    const wrong = ways.map(({ tiles, put, gap }) => ({ label: fill(tiles), hint: q.mistakes?.find((one: any) => one.put === put && (one.gap ?? gap + 1) === gap + 1)?.say }))
      .filter(({ label }) => !right.includes(label))
    const shown = q.language ? { figure: { type: 'code', language: q.language, code: q.text } } : { text: q.text }
    return { ...oneOf(q.prompt, right[0]!, [...wrong.filter(one => one.hint), ...wrong.filter(one => !one.hint)], q.why), shown: [shown as PageContent] }
  },

  'build-from-tiles'(q) {
    const sorts = [...new Set<string>(q.tiles)]
    const line = (tiles: readonly string[]) => `$${q.line.split('?').reduce((all: string, piece: string, i: number) => `${all}${i ? ` ${SIGNS.has(tiles[i - 1]!) ? tiles[i - 1] : `{${tiles[i - 1]}}`} ` : ''}${piece.trim()}`, '').trim()}${q.equalTo ? ` = ${q.equalTo}` : ''}$`
    const ofKey = (key: string) => key.split('.').map(i => sorts[Number(i)]!)
    const shown = q.figure ? [{ figure: q.figure } as PageContent] : undefined
    const right: string | undefined = q.worked?.right?.[0]
    if (!right) return { ...told(q.prompt, `$${q.line}$`, q.whyRight), shown }
    const wrong = [
      ...(q.mistakes ?? []).map((one: any) => ({ label: line(one.tiles), hint: one.say })),
      ...Object.entries<{ is: string }>(q.worked.table).filter(([, mark]) => mark.is === 'wrong').map(([key]) => ({ label: line(ofKey(key)) })),
    ]
    return { ...oneOf(q.prompt, line(ofKey(right)), wrong, short(q.whyRight ?? '', 400)), shown }
  },

  'move-shape'({ prompt, x, y, shape, moves, why }) {
    const goal = afterMoves(shape, moves)
    const at = moves.findIndex((move: Move & { given?: boolean }) => !move.given)
    const wrong = slipsOf(moves[at]!).map(slip => moves.map((move: Move, i: number) => (i === at ? slip : move))).filter(all => !covers(afterMoves(shape, all), goal))
    const words = (all: Move[]) => all.map(moveInWords).join(', then ')
    const outline = (of: Corner[], more: object) => (of.length > 1 ? [{ shape: of.length > 2 ? 'polygon' : 'segment', of, ...more }] : [])
    const points = shape.length > 1 ? [] : [{ name: 'A', x: shape[0][0], y: shape[0][1], drag: 'none' }, { name: 'B', x: goal[0]![0], y: goal[0]![1], drag: 'none' }]
    return {
      ...oneOf(say(prompt, 'Which move does it?'), words(moves), wrong.map(all => ({ label: words(all) })), why),
      shown: [{ plot: { x, y, curves: [], points, shapes: [...outline(shape, { color: 'blue' }), ...outline(goal, { color: 'gray', dashed: true })] } } as unknown as PageContent],
    }
  },

  'read-code'({ title, body, language, code, notes }) {
    const input = (more?: string) => ({ ...(title ? { title } : {}), body: say(body, more) || title || 'Read this program.' })
    const shown = (piece: string, more = {}) => ({ figure: { type: 'code', language, code: piece, ...more } } as PageContent)
    if (code.length <= 1200) return { kind: 'text', input: input(), shown: [shown(code, { notes })] }
    // Too long for one picture of a program, so it stands in two, and what was said of its parts is under them.
    const lines: string[] = code.split('\n'), half = Math.ceil(lines.length / 2)
    return { kind: 'text', input: input(notes.map((note: any) => `- \`${note.on.split('\n')[0]}\`: ${note.say}`).join('\n').slice(0, 790)), shown: [lines.slice(0, half), lines.slice(half)].map(part => shown(part.join('\n'))) }
  },

  'solve-clues': ({ prompt, things, places, clues }) => ({
    kind: 'put-in-order', input: { prompt: short(say(prompt, `From ${places[0]} to ${places.at(-1)}.`), 400) ?? prompt, items: things.map((label: string, i: number) => ({ id: `t${i + 1}`, label })) },
    shown: [{ text: clues.map((clue: string) => `- ${clue}`).join('\n') }],
  }),

  'change-and-see'(q) {
    const right = settingThatDoes(q)
    if (!right) return told(q.prompt, '', q.why)
    const called = ({ name, label }: { name: string; label?: string }) => label ?? name.replaceAll('_', ' ')
    const line = (one: { name: string; label?: string; unit?: string }) => `- ${called(one)}: **${valueInWords(right[one.name]!, one.unit)}**`
    return told(q.prompt, [...q.controls, ...q.results].map(line).join('\n'), q.why)
  },

  'take-hold'(q) {
    const picture = { ...q.picture, values: q.picture.values ?? {} } as Picture
    const right = solve(picture, q.goal).right
    if (!right) return told(q.prompt, '', q.why)
    const ranges = rangesOf(picture), taps = tapsOf(picture)
    const words = [
      ...ranges.map(([name, range]) => `- ${range.name ?? name}: **${valueInWords(right[name] as number, range.unit)}**`),
      // The part of a line that was to be pressed. How many of a row were is in the picture.
      ...picture.draw.flatMap(thing => (thing.type === 'sum' && thing.tap ? pickedParts(thing.says).filter(({ piece }) => piece !== null && (right[thing.tap!] as number[]).includes(piece)).map(({ text }) => `**${text}**`) : [])),
    ].join('\n')
    const still = {
      ...picture, draw: picture.draw.map(({ hold: _, tap: __, ...thing }: any) => thing),
      values: { ...picture.values, ...Object.fromEntries(ranges.map(([name]) => [name, right[name]])), ...Object.fromEntries(taps.map(({ name }) => [name, (right[name] as number[]).length])) },
    } as Picture
    return { ...told(q.prompt, words, q.why), shown: drawingFaults(still).length ? [] : [{ figure: { type: 'drawing', ...still } }] }
  },
}

// ---- Maths -----------------------------------------------------------------------------------------------------------

const SIGNS = new Set(['+', '-', '\\times', '\\div', '(', ')'])
const clean = (value: number) => Math.round(value * 1e6) / 1e6 + 0
const minus = (value: number) => String(Math.round(value * 100) / 100).replace('-', '\u2212')

type Corner = readonly [number, number]
type Move = { slide: [number, number] } | { turn: number } | { mirror: ['x' | 'y', number] } | { stretch: number }
const moved = (move: Move, [x, y]: Corner): Corner => {
  if ('slide' in move) return [clean(x + move.slide[0]), clean(y + move.slide[1])]
  if ('stretch' in move) return [clean(x * move.stretch), clean(y * move.stretch)]
  if ('mirror' in move) return move.mirror[0] === 'x' ? [clean(2 * move.mirror[1] - x), y] : [x, clean(2 * move.mirror[1] - y)]
  return move.turn === 90 ? [clean(-y), x] : move.turn === 180 ? [clean(-x), clean(-y)] : [y, clean(-x)]
}
const afterMoves = (shape: Corner[], moves: Move[]) => moves.reduce((now, move) => now.map(corner => moved(move, corner)), shape)
const covers = (a: Corner[], b: Corner[]) => a.every(one => b.some(other => one[0] === other[0] && one[1] === other[1])) && b.every(one => a.some(other => one[0] === other[0] && one[1] === other[1]))
function slipsOf(move: Move): Move[] {
  if ('slide' in move) { const [x, y] = move.slide; return [{ slide: [-x, y] }, { slide: [x, -y] }, { slide: [y, x] }, { slide: [x + 1, y] }] }
  if ('turn' in move) return [90, 180, 270].filter(turn => turn !== move.turn).map(turn => ({ turn }))
  if ('mirror' in move) { const [line, at] = move.mirror; return [{ mirror: [line === 'x' ? 'y' : 'x', at] }, { mirror: [line, at ? -at : 1] }, { mirror: [line, at + 1] }] }
  return [{ stretch: move.stretch + 1 }, { stretch: clean(1 / move.stretch) }, { stretch: move.stretch * 2 }].filter(({ stretch }) => stretch !== 1)
}
function moveInWords(move: Move): string {
  if ('slide' in move) {
    const way = (by: number, more: string, less: string) => (by ? `${Math.abs(by)} ${by > 0 ? more : less}` : '')
    return `Slide ${[way(move.slide[0], 'right', 'left'), way(move.slide[1], 'up', 'down')].filter(Boolean).join(' and ')}`
  }
  if ('turn' in move) return `Turn ${move.turn}° against the clock`
  return 'mirror' in move ? `Mirror over $${move.mirror[0]} = ${move.mirror[1]}$` : `Stretch to ${move.stretch} times as big`
}

const BEFORE = /^[£$€¥₹₩₽]$/
function valueInWords(value: Value, unit = ''): string {
  if (typeof value === 'boolean') return value ? 'on' : 'off'
  if (typeof value === 'string') return value
  return BEFORE.test(unit) ? `${unit === '$' ? '\\$' : unit}${minus(value)}` : `${minus(value)}${!unit || /^[°%]/.test(unit) ? unit : ` ${unit}`}`
}

/** The first setting of the controls that meets the goal. */
function settingThatDoes({ controls, results, goal }: any): Values | null {
  const stops = (one: any): Value[] => {
    if (one.choices) return one.choices
    if (one.min === undefined) return [false, true]
    const step = one.step ?? 1
    return Array.from({ length: Math.min(100, Math.floor((one.max - one.min) / step + 1e-6)) + 1 }, (_, i) => clean(one.min + i * step))
  }
  const rules = results.map(({ name, formula }: any) => ({ name, formula: parseRule(formula) })), test = parseRule(goal)
  let left = 20_000
  const search = (at: number, now: Values): Values | null => {
    if (left < 0) return null
    if (at < controls.length) {
      for (const value of stops(controls[at])) { const found = search(at + 1, { ...now, [controls[at].name]: value }); if (found) return found }
      return null
    }
    left--
    const values = { ...now }
    for (const { name, formula } of rules) values[name] = evaluate(formula, values)
    return evaluate(test, values) === true ? values : null
  }
  return search(0, {})
}

/** A page of an ended type as one that stays. Any other page, and one that cannot be read, is given back as it is. */
export function turnEnded(page: PageDoc): PageDoc {
  if (!(ENDED as readonly string[]).includes(page?.kind)) return page
  try {
    const { shown, ...turned } = TURN[page.kind as Ended](page.input)
    // A picture that cannot be drawn is left out: a course with one part that is refused does not open at all.
    const before = [...(page.before ?? []), ...(shown ?? []).filter(one => PageContent.safeParse(one).success)]
    return { id: page.id, ...(before.length ? { before } : {}), ...turned }
  } catch {
    return page
  }
}
