// A puzzle to work out: a few things, as many places, and clues. The author lists the things in their right places and
// writes the clues as short sentences. Syntax holds every clue against that order, and tries every other: the page is
// only kept when the clues are true and leave one answer. So a hint, a reply to a wrong board and the reasons at the
// end are all worked out from the clues themselves.
import { z } from 'zod'
import { advice } from '../problems.js'
import type { KindDeclaration } from '../kinds.js'
import { actOnSpaces, eachOnce, offersForSpaces, type Spaces } from '../parts/core/spaces.js'

export const solveCluesFixes = {
  'solve-clues-count': 'Give as many places as things.',
  'solve-clues-same': 'Give every thing and every place different words.',
  'solve-clues-unread': 'Write the clue in one of the forms Syntax reads.',
  'solve-clues-false': 'Change the clue, or list the things in their right places.',
  'solve-clues-open': 'Add a clue that leaves one answer.',
  'solve-clues-told': 'Say things a step removed, so there is something to work out.',
}
type Code = keyof typeof solveCluesFixes

const Words = z.string().trim().min(1, 'This needs words.').max(40, 'Use at most 40 characters.')
const shape = z.strictObject({
  prompt: z.string().trim().min(1, 'The question cannot be empty.').max(400).describe('What to work out, in one or two sentences. The clues are shown by themselves.'),
  things: z.array(Words).min(3, 'Give at least 3 things.').max(6, 'Give at most 6 things.').describe('What is placed, in the right order: the first thing belongs in the first place. Syntax mixes them for the learner.'),
  places: z.array(Words).min(3, 'Give at least 3 places.').max(6, 'Give at most 6 places.').describe('Where, in order: "1st", "2nd", or "Monday", "Tuesday". One for each thing. "before" means earlier in this list.'),
  clues: z.array(z.string().trim().min(1, 'A clue needs words.').max(120, 'A clue is at most 120 characters.')).min(2, 'Give at least 2 clues.').max(8, 'Give at most 8 clues. One clue can rule out several places: "Ana is not 1st or 2nd".')
    .describe('Each is one of: "Ana is 1st", "Ana is not 1st", "Ana is 1st or 2nd", "Ana is before Ben", "Ana is just before Ben", "Ana is next to Ben", "Ana is not next to Ben".'),
})
export type SolveCluesInput = z.infer<typeof shape>
/** The thing in each place, or null for a place still empty. */
export type SolveCluesAnswer = Spaces

// ---- Reading a clue -------------------------------------------------------------------------------------------------

type Relation = 'before' | 'after' | 'just before' | 'just after' | 'next to'
type Clue =
  | { t: 'at'; thing: number; places: number[]; not: boolean }
  | { t: 'pair'; a: number; b: number; relation: Relation; not: boolean }

/** Verbs that only say where something is. Any other could change what the sentence means ("Ana hates tennis"). */
const VERB = 'is|are|was|were|be|comes?|came|goes|go|went|sits?|sat|stands?|stood|finish(?:es|ed)?|happen(?:s|ed)?|lives?|lived|runs?|ran|arrives?|arrived|speaks?|spoke|starts?|started|begins?|began|lies|lay|has|have|had|gets?|got|takes?|took|plays?|played|likes?|liked|owns?|owned|chose|picked|drinks?|drank|eats?|ate|wears?|wore|stud(?:y|ies|ied)|works?|worked|ranks?|ranked|belongs?|appears?|appeared'
const SMALL = '(?:(?:in|on|at|to|the|a|an|place|placed|either|scheduled|ranked|for|as) )*'
const FORM = new RegExp(`^(?:(?:does|do|did) (not) )?(?:(?:${VERB}) )?(?:(not) )?(?:(?:${VERB}) )?${SMALL}(.+)$`)
const RELATIONS: [RegExp, Relation][] = [
  [/^(?:just|right|directly|immediately|exactly one place|one place) (?:before|earlier than) /, 'just before'],
  [/^(?:just|right|directly|immediately|exactly one place|one place) (?:after|later than) /, 'just after'],
  [/^(?:sometime |somewhere )?(?:before|earlier than|ahead of) /, 'before'],
  [/^(?:sometime |somewhere )?(?:after|later than|behind) /, 'after'],
  [/^(?:right |directly |immediately )?(?:next to|beside|adjacent to) /, 'next to'],
]

const plainly = (text: string) => text.toLowerCase().replace(/[’`]/g, "'").replace(/["“”]/g, '').replace(/(^|[^a-z0-9])'/g, '$1').replace(/'(?![a-z0-9])/g, '').replace(/n't\b/g, ' not').replace(/[.!,]+$/, '').replace(/\s+/g, ' ').trim()
const without = (text: string) => text.replace(/^the /, '')

/** Names as they may be said: "Sputnik (first satellite)" is also just Sputnik, unless another thing is. */
function spoken(names: readonly string[]): string[] {
  const short = names.map(name => without(plainly(name)).replace(/ *\([^)]*\)/g, '').trim())
  return short.map((name, i) => (name && short.indexOf(name) === short.lastIndexOf(name) ? name : without(plainly(names[i]!))))
}

export function readClue(clue: string, things: readonly string[], places: readonly string[]): Clue | null {
  const [names, short] = [things.map(name => without(plainly(name))), spoken(things)]
  const text = names.reduce((all, name, i) => all.replaceAll(name, short[i]!), plainly(clue))
  const said = without(text)
  const find = (list: readonly string[], words: string) => list.findIndex(one => without(plainly(one)) === without(words.trim()))
  // The longest name that fits, so "Ana" never takes the start of "Ana Maria".
  const thing = short.map((name, i) => ({ i, name })).filter(({ name }) => said.startsWith(`${name} `)).sort((a, b) => b.name.length - a.name.length)[0]
  if (!thing) return null
  const rest = said.slice(thing.name.length + 1)
  const [, , , bare = ''] = FORM.exec(rest) ?? []
  const nots = rest.slice(0, rest.length - bare.length).match(/\bnot\b/g)?.length ?? 0
  if (nots > 1) return null
  const not = nots === 1
  for (const [form, relation] of RELATIONS) {
    const found = form.exec(bare)
    if (!found) continue
    const b = find(short, bare.slice(found[0].length))
    return b < 0 || b === thing.i ? null : { t: 'pair', a: thing.i, b, relation, not }
  }
  // A place may begin with a small word of its own ("The Hague"), so the words before it are given back if need be.
  const whole = find(places, bare)
  const place = (words: string) => {
    const exact = find(places, words)
    if (exact < 0 && /^(?:first|last)$/.test(words)) return words === 'last' ? places.length - 1 : 0
    // "3rd" for "3rd suspect", when no other place begins so.
    const begins = places.flatMap((one, i) => (without(plainly(one)).startsWith(`${without(words.trim())} `) ? [i] : []))
    return exact < 0 && begins.length === 1 ? begins[0]! : exact
  }
  // "Price up, sales up" is one place: its comma does not part two.
  const marked = places.map((one, i) => ({ i, name: without(plainly(one)) })).filter(({ name }) => /,| n?or /.test(name)).sort((a, b) => b.name.length - a.name.length)
    .reduce((all, { i, name }) => all.replaceAll(name, `#${i}#`), bare)
  const list = whole >= 0 ? [whole] : marked.split(/,? (?:or|nor) |, /).map(part => part.replace(new RegExp(`^${SMALL}`), '')).map(part => (/^#\d#$/.test(part) ? Number(part[1]) : place(part)))
  if (list.includes(-1) || new Set(list).size !== list.length || list.length >= places.length) return null
  return { t: 'at', thing: thing.i, places: list, not }
}

// ---- Solving --------------------------------------------------------------------------------------------------------

const orders = new Map<number, number[][]>()
/** Every way to put n things in n places: the place of each thing. */
function ordersOf(n: number): number[][] {
  let all = orders.get(n)
  if (!all) {
    all = [[]]
    for (let i = 0; i < n; i += 1) all = all.flatMap(order => Array.from({ length: n }, (_, place) => place).filter(place => !order.includes(place)).map(place => [...order, place]))
    orders.set(n, all)
  }
  return all
}

function holds(clue: Clue, at: readonly number[]): boolean {
  if (clue.t === 'at') return clue.places.includes(at[clue.thing]!) !== clue.not
  const far = at[clue.b]! - at[clue.a]!
  const yes = clue.relation === 'before' ? far > 0 : clue.relation === 'after' ? far < 0 : clue.relation === 'just before' ? far === 1 : clue.relation === 'just after' ? far === -1 : Math.abs(far) === 1
  return yes !== clue.not
}

const thingsIn = (clue: Clue) => (clue.t === 'at' ? [clue.thing] : [clue.a, clue.b])

interface Puzzle {
  clues: Clue[]
  orders: number[][]
  /** For each order, the clues it keeps, one bit each. The first order is the right one. */
  keeps: number[]
}
const puzzleOf = (clues: Clue[], n: number): Puzzle => {
  const all = ordersOf(n)
  return { clues, orders: all, keeps: all.map(at => clues.reduce((bits, clue, i) => (holds(clue, at) ? bits | (1 << i) : bits), 0)) }
}
const bitsOf = (mask: number, n: number) => Array.from({ length: n }, (_, i) => i).filter(i => mask & (1 << i))

const read = new WeakMap<SolveCluesInput, { puzzle: Puzzle; answer: number[] }>()
/** The clues read, and the one answer: the place of each thing. Only for a page that passed the checker. */
function solved(input: SolveCluesInput) {
  let found = read.get(input)
  if (!found) {
    const puzzle = puzzleOf(input.clues.map(clue => readClue(clue, input.things, input.places)!), input.things.length)
    found = { puzzle, answer: input.things.map((_, i) => i) }
    read.set(input, found)
  }
  return found
}
/** Groups of clues, the smallest first. */
const masksOf = (n: number) => Array.from({ length: 1 << n }, (_, mask) => ({ mask, size: bitsOf(mask, n).length }))
  .sort((a, b) => a.size - b.size || a.mask - b.mask).map(({ mask }) => mask)

interface Step { thing: number; place: number; clues: number[] }

/** The easiest next thing to place: the fewest clues that, with what is known, leave it one place. */
function nextStep({ puzzle, answer }: ReturnType<typeof solved>, known: ReadonlySet<number>): Step | null {
  const n = puzzle.clues.length
  const open = answer.map((_, thing) => thing).filter(thing => !known.has(thing))
  if (!open.length) return null
  const left = puzzle.orders.flatMap((at, i) => ([...known].every(thing => at[thing] === answer[thing]) ? [{ at, keeps: puzzle.keeps[i]! }] : []))
  for (const mask of masksOf(n)) {
    const fits = left.filter(({ keeps }) => (keeps & mask) === mask)
    const thing = open.find(one => fits.every(({ at }) => at[one] === answer[one]))
    if (thing !== undefined) return { thing, place: answer[thing]!, clues: bitsOf(mask, n) }
  }
  return null
}

/** The fewest clues that cannot all be true with the things on the board where they are. */
function clash({ puzzle }: ReturnType<typeof solved>, placed: ReadonlyMap<number, number>): number[] {
  const n = puzzle.clues.length
  const left = puzzle.keeps.filter((_, i) => [...placed].every(([thing, place]) => puzzle.orders[i]![thing] === place))
  return bitsOf(masksOf(n).find(mask => !left.some(keeps => (keeps & mask) === mask))!, n)
}

// ---- In words -------------------------------------------------------------------------------------------------------

const and = (parts: readonly string[], word = 'and') => (parts.length < 2 ? parts.join('') : `${parts.slice(0, -1).join(', ')} ${word} ${parts.at(-1)}`)
const quote = (input: SolveCluesInput, clues: readonly number[]) => and(clues.map(i => `“${input.clues[i]!.replace(/[.]$/, '')}”`))

/** The next step as somebody would tell it: the one that takes the fewest clues. Either a thing has one place left, or
 *  a place has one thing left for it. */
function tellStep(input: SolveCluesInput, { puzzle, answer }: ReturnType<typeof solved>, known: ReadonlySet<number>): { thing: number; says: string } | null {
  const n = puzzle.clues.length
  const masks = masksOf(n)
  const left = puzzle.orders.flatMap((at, i) => ([...known].every(thing => at[thing] === answer[thing]) ? [{ at, keeps: puzzle.keeps[i]! }] : []))
  const open = answer.map((_, thing) => thing).filter(thing => !known.has(thing))
  /** The fewest clues that keep a thing out of a place. */
  const why = open.map(thing => open.map(other => {
    if (other === thing) return []
    const there = left.filter(({ at }) => at[thing] === answer[other])
    return bitsOf(masks.find(mask => !there.some(({ keeps }) => (keeps & mask) === mask))!, n)
  }))
  const count = (lists: number[][]) => lists.reduce((sum, list) => sum + list.length ** 2, 0)
  const steps = open.flatMap((thing, i) => [
    { thing, cost: count(why[i]!), out: why[i]!, byThing: true },
    { thing, cost: count(why.map(row => row[i]!)) + 0.5, out: why.map(row => row[i]!), byThing: false },
  ]).sort((a, b) => a.cost - b.cost)
  const step = steps[0]
  if (!step) return null
  const [name, place] = [input.things[step.thing]!, input.places[answer[step.thing]!]!]
  const answerIs = `**${name}: ${place}.**`
  if (!step.byThing) {
    const others = open.filter(other => other !== step.thing).map(other => input.things[other]!)
    const clues = [...new Set(step.out.flat())]
    return { thing: step.thing, says: `${answerIs} ${quote(input, clues)} ${clues.length > 1 ? 'rule' : 'rules'} out ${and(others)} there.` }
  }
  const groups = new Map<string, number[]>()
  step.out.forEach((clues, k) => { if (clues.length) groups.set(clues.join(), [...groups.get(clues.join()) ?? [], answer[open[k]!]!]) })
  const told = [...groups].sort(([a], [b]) => a.length - b.length).map(([list, places]) => `Not ${and(places.sort((a, b) => a - b).map(one => input.places[one]!), 'or')}: ${quote(input, list.split(',').map(Number))}.`)
  return { thing: step.thing, says: `${answerIs} ${told.join(' ')}` }
}

/** Steps told with their clues. After these the way is plain, and the rest is only said. */
const STEPS_TOLD = 2
/** The way to the answer, each step from the clues that force it. */
function reasons(input: SolveCluesInput): string {
  const found = solved(input)
  const known = new Set<number>()
  const said: string[] = []
  found.puzzle.clues.forEach((clue, i) => {
    if (clue.t !== 'at' || clue.not || clue.places.length > 1 || known.has(clue.thing)) return
    known.add(clue.thing)
    said.push(`**${input.things[clue.thing]}: ${input.places[clue.places[0]!]}.** A clue says so.`)
  })
  while (known.size < input.things.length) {
    const step = known.size < input.things.length - 1 && said.length < STEPS_TOLD ? tellStep(input, found, known) : null
    if (!step) {
      const rest = input.things.flatMap((name, i) => (known.has(i) ? [] : [`**${name}: ${input.places[i]!}**`]))
      said.push(`${rest.length > 1 ? 'Now the clues leave only' : 'That leaves'} ${and(rest)}.`)
      break
    }
    known.add(step.thing)
    said.push(step.says)
  }
  return said.join('\n')
}

const placedOn = (input: SolveCluesInput, board: SolveCluesAnswer) =>
  new Map(board.flatMap((name, place) => (name === null ? [] : [[input.things.indexOf(name), place] as const])))

/** The clues that are not true on this board, by their place in the list. A clue about something not placed yet is not one. */
export function brokenClues(input: SolveCluesInput, board: SolveCluesAnswer): number[] {
  const placed = placedOn(input, board)
  const at = input.things.map((_, thing) => placed.get(thing) ?? NaN)
  return solved(input).puzzle.clues.flatMap((clue, i) => {
    const about = thingsIn(clue)
    return about.every(thing => placed.has(thing)) && !holds(clue, at) ? [i] : []
  })
}

function whatIsWrong(input: SolveCluesInput, board: SolveCluesAnswer): string {
  const broken = brokenClues(input, board)
  return notTrue(input, broken[0]!, broken.length - 1)
}

const notTrue = (input: SolveCluesInput, clue: number, more: number) =>
  `${quote(input, [clue])} is not true here.${more ? ` ${more} more ${more === 1 ? 'clue is' : 'clues are'} broken too.` : ''}`
const cannotStand = (input: SolveCluesInput, clues: readonly number[]) =>
  `Something has to move. ${quote(input, clues)} cannot ${clues.length > 1 ? 'all ' : ''}be true with the board as it is.`
const lookAt = (input: SolveCluesInput, clues: readonly number[], thing: string, begun: boolean) =>
  `Look at ${quote(input, clues)}${clues.length > 1 ? ' together' : ''}${begun ? ', with what is on the board' : ''}. Where can ${thing} go?`

function hints(input: SolveCluesInput, board: SolveCluesAnswer): string[] {
  const found = solved(input)
  const placed = placedOn(input, board)
  if ([...placed].some(([thing, place]) => found.answer[thing] !== place)) {
    return [cannotStand(input, clash(found, placed))]
  }
  const step = nextStep(found, new Set(placed.keys()))
  if (!step) return ['Every clue fits. Press Check.']
  const [thing, place] = [input.things[step.thing]!, input.places[step.place]!]
  if (!step.clues.length) return [`${thing} takes what is left: ${place}.`]
  // One clue by itself may already rule something out: the first thing a person would see.
  const known = [...placed.keys()]
  const open = found.puzzle.orders.flatMap((at, i) => (known.every(one => at[one] === found.answer[one]) ? [{ place: at[step.thing]!, keeps: found.puzzle.keeps[i]! }] : []))
  const outs = step.clues.length < 2 ? [] : step.clues.map(clue => ({
    clue,
    places: input.places.filter((_, p) => open.some(one => one.place === p) && !open.some(one => one.place === p && one.keeps & (1 << clue))),
  })).sort((a, b) => b.places.length - a.places.length)
  const [first] = outs
  if (first && step.clues.length > 2) return [
    // Three clues at once is too much to begin with, so they come one after another.
    first.places.length ? `Start with ${quote(input, [first.clue])}. Where can ${thing} not go?` : `Start with ${quote(input, [first.clue])}, and think about ${thing}.`,
    ...(first.places.length ? [`${quote(input, [first.clue])} rules out ${and(first.places)} for ${thing}.`] : []),
    `Now add ${quote(input, outs.slice(1).map(out => out.clue))}${placed.size ? ', with what is on the board' : ''}. Where can ${thing} go?`,
    `Only ${place} is left for ${thing}.`,
  ]
  return [
    lookAt(input, step.clues, thing, placed.size > 0),
    ...(outs[0]?.places.length ? [`${quote(input, [outs[0].clue])} rules out ${and(outs[0].places)} for ${thing}.`] : []),
    `Only ${place} is left for ${thing}.`,
  ]
}

// ---- The checker ----------------------------------------------------------------------------------------------------

/** The things in an order that says nothing about where they go: by the alphabet, and where that is the answer or the
 *  answer backwards, every second one first. */
export function thingTiles({ things }: Pick<SolveCluesInput, 'things'>) {
  const sorted = [...things].sort((a, b) => a.localeCompare(b, 'en', { numeric: true }))
  const tells = things.every((name, i) => name === sorted[i]) || things.every((name, i) => name === sorted.at(-1 - i))
  const mixed = tells ? [...sorted.filter((_, i) => i % 2), ...sorted.filter((_, i) => i % 2 === 0)] : sorted
  return mixed.map(says => ({ id: says, says }))
}

/** Every true clue that is a step removed from the answer: never a place outright, never that one comes before its neighbour. */
function trueClues({ things, places }: SolveCluesInput, answer: readonly number[]): { text: string; form: string }[] {
  const ids = things.map((_, i) => i)
  const pairs = ids.flatMap(a => ids.filter(b => b !== a).map(b => ({ a, b, far: answer[b]! - answer[a]! })))
  return [
    ...pairs.filter(({ far }) => far > 1).map(({ a, b }) => ({ form: 'before', text: `${things[a]} is before ${things[b]}` })),
    ...pairs.filter(({ a, b, far }) => a < b && Math.abs(far) > 1).map(({ a, b }) => ({ form: 'apart', text: `${things[a]} is not next to ${things[b]}` })),
    ...ids.flatMap(a => ids.filter(p => p !== answer[a]).map(p => ({ form: 'either', text: `${things[a]} is ${places[Math.min(p, answer[a]!)]} or ${places[Math.max(p, answer[a]!)]}` }))),
    ...pairs.filter(({ a, b, far }) => a < b && Math.abs(far) === 1).map(({ a, b }) => ({ form: 'beside', text: `${things[a]} is next to ${things[b]}` })),
    ...ids.flatMap(a => ids.filter(p => p !== answer[a]).map(p => ({ form: 'not', text: `${things[a]} is not ${places[p]}` }))),
  ]
}

/** Places that stand in an order. "Next to" and "before" say nothing about causes, drinks or countries. */
const IN_ORDER = /\d|\b(?:first|second|third|fourth|fifth|sixth|last|start|middle|end|earliest|latest|left|right|top|bottom|front|back|morning|noon|afternoon|evening|night|(?:mon|tues|wednes|thurs|fri|satur|sun)day|january|february|march|april|may|june|july|august|september|october|november|december|spring|summer|autumn|winter)\b/i
const formOf = (clue: Clue) => (clue.t === 'at' ? (clue.not ? 'not' : 'either') : clue.relation === 'next to' ? (clue.not ? 'apart' : 'beside') : 'before')
/** Things whose own clues, two or more, leave one place: "Lou is 1st or 2nd" and "Lou is 2nd or 3rd" only say that Lou is
 *  2nd. It is a place told outright, cut in pieces. */
const cutUp = (clues: readonly Clue[], count: number) => Array.from({ length: count }, (_, thing) => thing).filter(thing => {
  const own = clues.filter(clue => clue.t === 'at' && clue.thing === thing)
  const open = (some: readonly Clue[]) => Array.from({ length: count }, (_, place) => place).filter(place => some.every(clue => clue.t !== 'at' || clue.places.includes(place) !== clue.not))
  return own.length > 1 && open(own).length === 1 && own.every(clue => open([clue]).length > 1)
})
/** A few clues that leave only the answer. `like`: the clues already there, whose forms are taken first, because the
 *  lesson is about them. */
function cluesFor(input: SolveCluesInput, answer: readonly number[], from: number[][], like: readonly Clue[] = []): string[] {
  const forms = new Set<string>(like.map(formOf))
  const inOrder = input.places.some(place => IN_ORDER.test(place)) || like.some(({ t }) => t === 'pair')
  const all = trueClues(input, answer).flatMap(one => {
    const clue = readClue(one.text, input.things, input.places)
    return clue && (inOrder || clue.t === 'at') ? [{ ...one, clue }] : []
  })
  // The same puzzle with other names is no new puzzle, so which forms come first follows from what the page says.
  const seed = [...input.prompt, ...input.things.join(), ...input.clues.join()].reduce((sum, char) => (Math.imul(sum, 31) + char.codePointAt(0)!) >>> 0, 7)
  const liked = (form: string) => (forms.has(form) ? 0.45 : 1) * (1 + ((seed >>> (['before', 'apart', 'either', 'beside', 'not'].indexOf(form) * 3 + 1)) % 4) / 4)
  const used: typeof all = []
  for (let left = from; left.length > 1;) {
    const said = [...like, ...used.map(({ clue }) => clue)].filter(clue => clue.t === 'at')
    // "Nia is not 2nd" and "Nia is 2nd or 3rd" are one clue cut in two, and "1st or 2nd" is none when somebody else is 1st.
    const idle = ({ clue }: (typeof all)[number]) => clue.t === 'at' && (cutUp([...said, clue], input.things.length).includes(clue.thing) || said.some(other => (other.thing === clue.thing ? !other.not || !clue.not : !clue.not && !other.not && other.places.length === 1 && clue.places.includes(other.places[0]!))))
    const open = all.filter(one => !used.includes(one))
    const fresh = open.filter(one => !idle(one))
    const next = (fresh.some(({ clue }) => left.some(at => !holds(clue, at))) ? fresh : open)
      .map(one => ({ one, keeps: left.filter(at => holds(one.clue, at)), again: used.filter(({ form }) => form === one.form).length + used.filter(({ clue }) => thingsIn(clue).some(thing => thingsIn(one.clue).includes(thing))).length / 2 }))
      .filter(({ keeps }) => keeps.length < left.length)
      .sort((a, b) => a.keeps.length * (1 + a.again) * liked(a.one.form) - b.keeps.length * (1 + b.again) * liked(b.one.form))[0]
    if (!next) break
    used.push(next.one)
    left = next.keeps
  }
  return used.map(({ text }) => text)
}

/** The same puzzle, made to work: its order is one the clues allow, and clues are added until it is the only one. The page
 *  may speak of a clue that was sent, so all of them stay when they can. When together they read the answer out, or
 *  cannot all be true, the fewest are left out.
 *  `madeUp`: the order may give way to the clues. About real things it may not, or Mars could end up nearest the Sun, and
 *  a clue that is not true of it is for the AI to look at.
 *  Null when the puzzle is fine, or cannot be mended. */
export function mendedPuzzle(sent: unknown, madeUp: boolean): Pick<SolveCluesInput, 'things' | 'clues'> | null {
  const parsed = shape.extend({ clues: z.array(z.string()).min(1).max(8) }).safeParse(sent)
  if (!parsed.success) return null
  const input = parsed.data
  const { things, places, clues } = input
  const given = things.map((_, i) => i)
  const cut = (order: readonly string[], said: readonly string[]) => cutUp(said.flatMap(text => readClue(text, order, places) ?? []), things.length).length
  const works = solveCluesInput.safeParse(sent).success
  if (works && !cut(things, clues)) return null
  if (things.length !== places.length || new Set([...things, ...places].map(name => without(plainly(name)))).size < things.length * 2) return null
  const read = clues.map(text => readClue(text, things, places))
  if (read.includes(null)) return null
  const all = ordersOf(things.length)
  if (!madeUp && !read.every(clue => holds(clue!, given))) return null
  const moved = (at: readonly number[]) => at.filter((place, thing) => place !== thing).length
  /** The puzzle in this order with only these of its clues, and as many more as it takes. */
  const madeWith = (at: readonly number[], kept: readonly string[]) => {
    const order = places.map((_, place) => things[at.indexOf(place)]!)
    const again = kept.map(text => readClue(text, order, places)!)
    const left = all.filter(one => again.every(clue => holds(clue, one)))
    const mended = { ...input, things: order, clues: [...kept, ...(left.length > 1 ? cluesFor({ ...input, things: order }, given, left, again) : [])] }
    return solveCluesInput.safeParse(mended).success ? { things: mended.things, clues: mended.clues } : null
  }
  const fits = all.filter(at => read.every(clue => holds(clue!, at)))
  const allowed = (madeUp ? fits : [given]).sort((a, b) => moved(a) - moved(b))
  const wholes = allowed.flatMap(at => { const done = madeWith(at, clues); return done ? [{ at, done }] : [] })
  const plain = wholes.find(({ done }) => !cut(done.things, done.clues))
  if (plain) return plain.done
  // One of the clues that say a place in pieces goes, and another kind of clue comes for it.
  for (const { at } of wholes) for (const mask of masksOf(clues.length)) {
    const fewer = mask ? madeWith(at, clues.filter((_, i) => !(mask & (1 << i)))) : null
    if (fewer && !cut(fewer.things, fewer.clues)) return fewer
  }
  if (wholes.length) return works ? null : wholes[0]!.done
  const at = allowed[0] ?? given
  for (const mask of masksOf(clues.length)) {
    const kept = clues.filter((_, i) => !(mask & (1 << i)) && holds(read[i]!, at))
    if (!mask || !kept.length) continue
    const done = madeWith(at, kept)
    if (done) return done
  }
  return null
}

/** What a page says of its clues and of how to go about them. */
const OF_CLUES = /\b(?:clues?|hints?|chains?|cross(?:es)?|scaffolding|trap)\b|['"“‘](?:not|before|after|next to|or)['"”’]/i
const saysOfClues = (text: string) => text.split('\n').map(line => line.split(/(?<=[.!?…])\s+/).filter(one => !OF_CLUES.test(one)).join(' ')).filter(Boolean).join('\n').trim()

/** What stands above a puzzle, without the clues: Syntax shows those itself. `added`: Syntax added some, so nothing the
 *  page says of them, such as "two clues", need be true any more. */
export function withoutClues(sent: string, { things, places }: Pick<SolveCluesInput, 'things' | 'places'>, added = false): string {
  const text = added ? saysOfClues(sent) : sent
  const isClue = (line: string) => readClue(line.replace(/^\s*(?:[-*•]|\d+[.)])\s*/, '').replace(/\*\*/g, '').replace(/^clue(?: \w+)?:\s*/i, ''), things, places) !== null
  return text.split('\n')
    .filter(line => !/^\W*(?:\w+ ){0,3}clues?\b[^:.]{0,20}:/i.test(line) && !isClue(line))
    .map(line => line.replace(/(?:^|(?<=[.!?] ))[^.!?]*\bclues? (?:below|here|now)\b[^.!?]*[.!?]\s*/gi, '').replace(/(?:^|(?<=[.!?] ))(?:You (?:have|are given|get) )?(?:\w+ ){0,3}clues?:.*$/i, ''))
    .join('\n').replace(/\n{3,}/g, '\n\n').trim()
}

export const solveCluesInput = shape.superRefine((input, ctx) => {
  const say = (code: Code, path: (string | number)[], message: string, fix?: string) =>
    ctx.addIssue({ code: 'custom', path, message, params: fix ? { code, fix } : advice(solveCluesFixes, code) })
  const { things, places, clues } = input
  if (things.length !== places.length) {
    say('solve-clues-count', ['places'], `There are ${things.length} things and ${places.length} places, and each place takes one thing.`)
    return
  }
  const names = [...things, ...places].map(name => without(plainly(name)))
  const again = names.findIndex((name, i) => names.indexOf(name) !== i)
  if (again >= 0) {
    say('solve-clues-same', again < things.length ? ['things', again] : ['places', again - things.length], `"${[...things, ...places][again]}" is there twice.`)
    return
  }
  const heard = clues.map(clue => readClue(clue, things, places))
  const [a, b] = things
  const unread = heard.indexOf(null)
  heard.forEach((clue, i) => {
    if (!clue) say('solve-clues-unread', ['clues', i], `Syntax cannot read "${clues[i]}".`,
      i > unread ? 'Use one of the same forms.' : `Say one thing about one of the things, in one of these forms: "${a} is ${places[0]}", "${a} is not ${places[0]}", "${a} is ${places[0]} or ${places[1]}", "${a} is before ${b}", "${a} is just before ${b}", "${a} is next to ${b}", "${a} is not next to ${b}". Copy the names exactly.`)
  })
  if (heard.includes(null)) return
  const read = heard as Clue[]
  const answer = things.map((_, i) => i)
  const untrue = read.flatMap((clue, i) => (holds(clue, answer) ? [] : [{ clue, i }]))
  const fits = ordersOf(things.length).filter(at => read.every(clue => holds(clue, at)))
  if (untrue.length > 1 && fits.length === 1) {
    const meant = places.map((_, p) => things[fits[0]!.indexOf(p)]!)
    say('solve-clues-false', ['things'], `The things stand in one order and the clues give another: ${meant.join(', ')}.`,
      `The things go in their right order. If the clues are right, use "things": ${JSON.stringify(meant)}. If not, change ${untrue.map(({ i }) => `clues[${i}]`).join(' and ')}.`)
    return
  }
  for (const { clue, i } of untrue) {
    const about = thingsIn(clue)
    say('solve-clues-false', ['clues', i], `"${clues[i]}" is not true of the order you gave: there, ${and(about.map(thing => `${things[thing]} is ${places[thing]}`))}.`)
  }
  if (untrue.length) return
  const told = new Set(read.flatMap(clue => (clue.t === 'at' && clue.places.length === (clue.not ? places.length - 1 : 1) ? [clue.thing] : [])))
  // "A is before B", "B is before C": the answer itself, read out a step at a time. Neighbours tied so are one run.
  const tied = new Set(read.flatMap(clue => (clue.t === 'pair' && !clue.not && clue.relation !== 'next to' && Math.abs(clue.a - clue.b) === 1 ? [Math.min(clue.a, clue.b)] : [])))
  const runs = things.reduce<number[][]>((all, _, i) => (tied.has(i - 1) ? [...all.slice(0, -1), [...all.at(-1)!, i]] : [...all, [i]]), [])
  const longest = Math.max(...runs.map(run => run.length))
  if ((told.size && runs.filter(run => !run.some(thing => told.has(thing))).length < 2) || (longest > 2 && longest >= things.length - 1)) {
    say('solve-clues-told', ['clues'], 'The clues read the answer out, a place or a step at a time, so there is little to work out.',
      `Say things a step removed. These are true and leave one answer: ${JSON.stringify(cluesFor(input, answer, ordersOf(things.length)))}.`)
    return
  }
  if (fits.length > 1) {
    const other = fits.find(at => at.some((place, thing) => place !== thing))!
    say('solve-clues-open', ['clues'], `${fits.length} answers fit these clues, and only yours may. Another is: ${places.map((place, p) => `${place} ${things[other.indexOf(p)]}`).join(', ')}.`,
      `Add ${cluesFor(input, answer, fits).map(clue => `"${clue}"`).join(' and ')}.`)
  }
})

/** The most that is still one easy sentence. */
const EASY = 100

/** Somebody who worked a puzzle out needs the first step of it, not all of them over their board. It is said as a teacher
 *  would, in the words of the clues, and one that rests on many clues only says what to begin with. */
function wayIn(why: string): string {
  const step = why.split('\n')[0]!
  const [, thing, place, because] = /^\*\*(.+): (.+?)\.\*\* (.+)$/.exec(step) ?? []
  if (!thing || !because) return step
  const clues = [...new Set([...because.matchAll(/“([^”]+)”/g)].map(found => found[1]!))]
  if (!clues.length) return `Start with **${thing}**. One clue gives the place away: **${place}**.`
  const byThing = because.startsWith('Not ')
  const said = clues.map((clue, i) => (i ? clue.replace(/^The /, 'the ') : clue)).join(', and ')
  const short = clues.length < 3 && said.length <= EASY
  if (byThing) return short ? `Start with **${thing}**. ${said}, so only **${place}** is left.` : `Start with **${thing}**. Only **${place}** fits every clue.`
  return short ? `Start with **${place}**. ${said}, so only **${thing}** can go there.` : `Start with **${place}**. Only **${thing}** fits there.`
}

export const solveCluesKind: KindDeclaration<SolveCluesInput, SolveCluesAnswer> = {
  kind: 'solve-clues',
  name: 'Solve the Clues',
  purpose: 'The learner works out from clues where each thing goes, and puts it there.',
  task: 'Work it out from the clues',
  input: solveCluesInput,
  question: {
    first: 'Fill Every Place First',
    inParts: true,
    answer: z.array(z.string().nullable()),
    begin: q => q.places.map(() => null),
    valid: (q, a) => eachOnce(thingTiles(q), a, q.places.length),
    canCheck: (_, a) => a.every(name => name !== null),
    judge: (q, a) => (brokenClues(q, a).length ? { outcome: 'wrong', note: whatIsWrong(q, a) } : { outcome: 'right' }),
    hints,
    reveal: q => [...q.things],
    rightWords: q => q.things.map((name, i) => `${q.places[i]} ${name}`).join(', '),
    why: reasons,
    after: wayIn,
    everyNote(q) {
      const long = q.clues.map((_, i) => i).sort((a, b) => q.clues[b]!.length - q.clues[a]!.length)
      const thing = q.things.reduce((most, name) => (name.length > most.length ? name : most))
      return [
        notTrue(q, long[0]!, long.length - 1), cannotStand(q, long.slice(0, 2)), lookAt(q, long.slice(0, 2), thing, true),
        ...hints(q, q.places.map(() => null)),
      ]
    },
    act: (q, a, call) => actOnSpaces(thingTiles(q), a, call, 'place'),
    offers: (q, a) => offersForSpaces(thingTiles(q), a, 'place'),
  },
  example: {
    prompt: 'Put these metals in order, most reactive first.',
    things: ['Magnesium', 'Zinc', 'Iron', 'Copper'],
    places: ['1st', '2nd', '3rd', '4th'],
    clues: ['Iron is 3rd or 4th', 'Iron is before Copper', 'Zinc is not 1st'],
  },
  advice: [
    'Use it when an order or a match can be worked out from evidence: events, layers, suspects, reactions, steps.',
    'Each clue says one thing: is, is not, is one or another, before, after, just before, just after, next to, not next to.',
    'List the things in their right places, first to last: Syntax mixes them, refuses a clue that is not true of that order or clues that leave more than one, and gives every hint.',
    'About real things, every clue must be true in the world too.',
    'Give clues that only work together. Never the answer a step at a time: "Ana is before Ben", "Ben is before Caro". Say what is a step removed: "Ana is not next to Caro", "Ben is 2nd or 3rd".',
  ],
}
