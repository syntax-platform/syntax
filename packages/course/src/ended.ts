// Ten lesson types ended, because each could be passed without working anything out (N240). A page somebody saved of one
// whose code is gone opens as a type that stays (N186, N289): the same question, answer and replies, under the same id.
// Nothing here reads the declarations of the ten, so the rest can be deleted and this goes on working.
import { PageContent, type PageDoc } from './doc.js'
import { drawingFaults } from './drawing/check.js'
import { hangsOn } from './drawing/lights.js'
import { doingsOf, farFrom, fillWords, meetsGoal, partsOf, pickedParts, rangesOf, ruleOf, solve, tapsOf, worthOf, type Doing } from './drawing/machine.js'
import { Drawing, type Picture } from './drawing/schema.js'
import { evaluate, namesIn, parseRule, type Value, type Values } from './lesson-types/formula.js'

export const ENDED = ['build-from-tiles', 'change-and-see', 'choose-many', 'choose-points', 'fill-gaps', 'match-pairs', 'move-shape', 'read-code', 'solve-clues', 'take-hold'] as const
export type Ended = (typeof ENDED)[number]
/** Those whose code is gone. A page of one is turned wherever a saved course is opened. */
export const GONE: readonly Ended[] = ['choose-points', 'move-shape', 'solve-clues', 'take-hold']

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
  // "1 and 0, 0 and 1" cannot be read, so names of more than a word stand on a line each. Places have brackets round them.
  const apart = all.some(({ label }) => /[,\s]/.test(label) && !/^\([^()]*\)$/.test(label)) ? '\n' : ', '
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
      ...oneOf(say(prompt, 'Which move does it?'), words(moves), wrong.map(all => ({ label: words(all), hint: 'Follow one corner with this move. It does not land on the dashed one.' })), why),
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
    kind: 'put-in-order', input: { prompt: short(`${prompt} From ${places[0]} to ${places.at(-1)}.`, 400) ?? prompt, items: things.map((label: string, i: number) => ({ id: `t${i + 1}`, label })), why: 'It is the one order in which every clue is true.' },
    shown: [{ text: clues.map((clue: string) => `- ${clue}`).join('\n') }],
  }),

  'change-and-see'(q) {
    const right = settingThatDoes(q)
    if (!right) return told(q.prompt, '', q.why)
    const called = ({ name, label }: { name: string; label?: string }) => label ?? name.replaceAll('_', ' ')
    const line = (one: { name: string; label?: string; unit?: string }) => `- ${called(one)}: **${valueInWords(right[one.name]!, one.unit)}**`
    return told(q.prompt, [...q.controls, ...q.results].map(line).join('\n'), q.why)
  },

  // The picture can still be pulled, to try it. What was right to leave it at is now chosen.
  'take-hold'(q) {
    // A page may leave out what has one usual value, such as a step of 1.
    const { type: _, ...picture } = Drawing.parse({ type: 'drawing', ...q.picture })
    const right = solve(picture, q.goal)
    if (!right) return told(q.prompt, '', q.why)
    const { words, numbered } = doingInWords(picture, q.goal, right), label = words(right)
    const filled = (text: string | undefined, doing: Doing) => text && fillWords(text, worthOf(picture, doing, { checked: true }))
    const alsoRight = new Set<string>(), wrong = new Map<string, { far: number; hint?: string }>()
    for (const doing of doingsOf(picture, ruleOf(q.goal))) {
      const said = words(doing)
      if (meetsGoal(picture, q.goal, doing)) { alsoRight.add(said); continue }
      if (wrong.has(said)) continue
      const worth = worthOf(picture, doing, { checked: true })
      wrong.set(said, { far: farFrom(picture, doing, right), hint: filled(q.wrong?.find((one: any) => !one.if || evaluate(ruleOf(one.if), worth) === true)?.say ?? q.hint, doing) })
    }
    const near = [...wrong].filter(([said]) => !alsoRight.has(said)).sort(([, a], [, b]) => a.far - b.far).map(([said, { hint }]) => ({ label: said, hint }))
    const firstToSay = near.filter((one, i) => one.hint && near.findIndex(({ hint }) => hint === one.hint) === i)
    return {
      ...oneOf(`${q.prompt} Try it in the picture, then choose.${numbered ? ' The pieces are numbered from the left and the top.' : ''}`, label, [...firstToSay, ...near], filled(q.why, right)),
      shown: drawingFaults(picture).length ? [] : [{ figure: { type: 'drawing', ...picture } } as PageContent],
    }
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

/** What was done to a drawing, as an answer to choose. */
function doingInWords(picture: Picture, goal: string, right: Doing): { words(doing: Doing): string; numbered: boolean } {
  const names = [...namesIn(ruleOf(goal)).names], all = [...partsOf(picture.draw)], worth = worthOf(picture, right, { checked: true })
  // What is only there to be tried is no part of the answer. Whether a beam is level hangs on all of it.
  const counts = (name: string) => names.some(one => one === 'level' || one === name || one.replace(/_\d+$/, '') === name || (Object.hasOwn(picture.values, one) && hangsOn(one, name, picture)))
  const ranges = rangesOf(picture).filter(([name]) => counts(name)), tapped = tapsOf(picture).filter(({ name }) => counts(name)), alone = ranges.length + tapped.length === 1
  let numbered = false
  const taps = tapped.map(({ name, count }) => {
    const thing: any = all.find(one => 'tap' in one && one.tap === name)
    const scale: any = all.find(one => one.type === 'balance' && [...one.left, ...one.right].includes(thing))
    const called: string = thing.name ?? (scale ? scale.names?.[scale.left.includes(thing) ? 0 : 1] ?? (scale.left.includes(thing) ? 'Left' : 'Right') : typeof thing.says === 'string' && count === 1 ? thing.says : name)
    const each = count > 1 && new RegExp(`\\b${name}_\\d`).test(goal)
    const says = thing.type === 'sum' ? pickedParts(thing.says).flatMap(({ text, piece }) => (piece === null ? [] : [fillWords(text, worth)])) : thing.says
    const own = Array.isArray(says) && new Set(says).size === count
    if (each && !own) numbered = true
    return { name, count, called, told: (on: number[]) => (!each ? `${on.length} of ${count}` : on.map(i => (own ? says[i] : i + 1)).join(', ') || 'None') }
  })
  // Lamps and switches are on or off, and only those that are on are said.
  const lamps = taps.filter(({ count }) => count === 1), rows = taps.filter(({ count }) => count > 1)
  const words = (doing: Doing) => [
    ...ranges.map(([name, range]) => `${alone ? '' : `${range.name ?? name}: `}${valueInWords(doing[name] as number, range.unit)}`),
    ...rows.map(({ name, called, told }) => `${alone ? '' : `${called}: `}${told(doing[name] as number[])}`),
    ...(lamps.length ? [`On: ${lamps.filter(({ name }) => (doing[name] as number[]).length).map(({ called }) => called).join(', ') || 'none'}`] : []),
  ].join('\n')
  return { words, numbered }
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

/**
 * The answer that keeps a finished page finished, or undefined when the page was not one of a type that is gone. What a
 * learner answered then does not fit the question it is now, and nobody is asked twice what they have worked out.
 */
export function answerNow({ kind, input }: Pick<PageDoc, 'kind' | 'input'>, then: unknown): unknown {
  const q = input as any
  if (kind === 'choose-one') return typeof then === 'object' && then ? q.answer : undefined
  const named = kind === 'put-in-order' && Array.isArray(then) && then.length === q.items.length && q.items.every(({ id, label }: { id: string; label: string }) => then.includes(label) && !then.includes(id))
  return named ? q.items.map(({ id }: { id: string }) => id) : undefined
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
