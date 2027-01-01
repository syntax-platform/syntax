// Logic gates and the wires between them. The author says what joins what and marks what is missing with "?": an input,
// a gate or an output. The signal is worked out here, so an answer is right when the circuit does what it shows.
import { z } from 'zod'
import { advice } from '../problems.js'
import type { LessonType } from '../lesson-types.js'
import { actOnSpaces, eachOnce, offersForSpaces, type Spaces } from '../parts/core/spaces.js'

export const logicGatesFixes = {
  'logic-gates-unknown-name': 'Use the name of an input, or of a gate that stands before this one in the list.',
  'logic-gates-name-twice': 'Give every input and every gate a name of its own.',
  'logic-gates-count': 'NOT takes 1 name in "of", and every other gate takes 2.',
  'logic-gates-unused': 'Send it to a gate or to an output, or take it out.',
  'logic-gates-too-long': 'Keep it to 3 gates one after another.',
  'logic-gates-nothing-missing': 'Put "?" where the learner answers: an input, a gate or an output.',
  'logic-gates-mixed': 'Ask for one sort of thing: put every "?" on outputs, or on inputs, or on gates.',
  'logic-gates-impossible': 'Change what an output shows, or give another input.',
  'logic-gates-any-answer': 'Change what an output shows, so that a wrong answer can be told from a right one.',
}

export const GATES = ['AND', 'OR', 'NOT', 'NAND', 'NOR', 'XOR'] as const
export type GateName = (typeof GATES)[number]
export type Bit = 0 | 1
const Bit = z.union([z.literal(0), z.literal(1)])
const Name = z.string().regex(/^[A-Za-z][A-Za-z0-9]{0,7}$/, 'A name is a letter, then letters or digits, 8 at most.')

const logicGatesShape = z.strictObject({
  prompt: z.string().min(1, 'The question cannot be empty.').max(400),
  inputs: z.array(z.strictObject({ name: Name, is: z.union([Bit, z.literal('?')]) })).min(1).max(5, 'Give at most 5 inputs.').describe('What goes in, from the top down.'),
  gates: z.array(z.strictObject({
    name: Name, is: z.enum([...GATES, '?']), of: z.array(Name).min(1).max(2).describe('Where its wires come from: inputs, or gates before it in the list.'),
  })).min(1).max(6, 'Give at most 6 gates.'),
  outputs: z.array(z.strictObject({ from: Name, is: z.union([Bit, z.literal('?')]).describe('"?" for the learner to answer. Syntax works out what is right.') })).min(1).max(4, 'Give at most 4 outputs.').describe('What comes out, from the top down.'),
  choices: z.array(z.enum(GATES)).min(2).max(5).optional().describe('The gates offered for a "?" gate. Left out: AND, OR and XOR.'),
  why: z.string().max(400).optional(),
})
export type LogicGatesInput = z.infer<typeof logicGatesShape>

export const gateGives = (gate: GateName, [a, b = a]: readonly Bit[]): Bit => {
  const [one, both] = [a! | b!, a! & b!]
  return ({ AND: both, OR: one, NOT: 1 - a!, NAND: 1 - both, NOR: 1 - one, XOR: one - both } as Record<GateName, Bit>)[gate]
}

export interface GateHole { at: 'input' | 'gate' | 'output'; index: number }
export const gateHoles = (q: LogicGatesInput): GateHole[] =>
  (['input', 'gate', 'output'] as const).flatMap(at => q[`${at}s`].flatMap((one, index) => (one.is === '?' ? [{ at, index }] : [])))
/** What may stand in a hole. */
export const fitsHole = (q: LogicGatesInput, { at, index }: GateHole): readonly string[] =>
  at !== 'gate' ? ['0', '1'] : q.gates[index]!.of.length === 1 ? ['NOT'] : (q.choices ?? ['AND', 'OR', 'XOR']).filter(gate => gate !== 'NOT')

export interface GateTile { id: string; says: string; only: number }
/** Every hole has pieces of its own, so the same gate can stand in two of them. */
export const gateTiles = (q: LogicGatesInput): GateTile[] => gateHoles(q).flatMap((hole, only) => fitsHole(q, hole).map(says => ({ id: `${only + 1}:${says}`, says, only })))

/** What the learner put in a hole: "1", "AND", or null while it is open. */
const putIn = (q: LogicGatesInput, spaces: Spaces, at: GateHole['at'], index: number): string | null =>
  spaces[gateHoles(q).findIndex(hole => hole.at === at && hole.index === index)]?.split(':')[1] ?? null

/** The signal on every wire, by the name it comes from, with the learner's pieces in the holes. Null where it cannot be known yet. */
export function signalsOf(q: LogicGatesInput, spaces: Spaces): Record<string, Bit | null> {
  const signals: Record<string, Bit | null> = {}
  q.inputs.forEach(({ name, is }, i) => { const bit = is === '?' ? putIn(q, spaces, 'input', i) : is; signals[name] = bit === null ? null : (Number(bit) as Bit) })
  q.gates.forEach(({ name, is, of }, i) => {
    const gate = (is === '?' ? putIn(q, spaces, 'gate', i) : is) as GateName | null
    const into = of.map(one => signals[one] ?? null)
    signals[name] = gate && into.every(bit => bit !== null) ? gateGives(gate, into as Bit[]) : null
  })
  return signals
}
export const outputShows = (q: LogicGatesInput, spaces: Spaces, index: number): Bit | null => {
  const { is } = q.outputs[index]!
  const bit = is === '?' ? putIn(q, spaces, 'output', index) : is
  return bit === null ? null : (Number(bit) as Bit)
}
/** Outputs that say something else than what comes out of the wire. */
export const wrongOutputs = (q: LogicGatesInput, spaces: Spaces): number[] => {
  const signals = signalsOf(q, spaces)
  return q.outputs.flatMap(({ from }, i) => (signals[from] === outputShows(q, spaces, i) ? [] : [i]))
}

const found = new WeakMap<LogicGatesInput, { right: Spaces | null; any: boolean }>()
/** The first answer that works, and whether every answer does. */
function answersOf(q: LogicGatesInput) {
  const known = found.get(q)
  if (known) return known
  const holes = gateHoles(q)
  const signals = signalsOf(q, holes.map(() => null))
  let right: Spaces | null = null
  let any = true
  const given = holes.length > 0 && holes.every(({ at }) => at === 'output')
  if (given) [right, any] = [holes.map(({ index }, i) => `${i + 1}:${signals[q.outputs[index]!.from]}`), false]
  else {
    const go = (spaces: (string | null)[]) => {
      if (spaces.length < holes.length) { for (const one of fitsHole(q, holes[spaces.length]!)) go([...spaces, `${spaces.length + 1}:${one}`]) }
      else if (wrongOutputs(q, spaces).length) any = false
      else right ??= spaces
    }
    go([])
  }
  const result = { right, any }
  found.set(q, result)
  return result
}

/** An answer that works, for when it is shown. */
export const logicGatesAnswer = (q: LogicGatesInput): Spaces => answersOf(q).right ?? []

const RULE: Record<GateName, string> = {
  AND: 'gives 1 only when both are 1', OR: 'gives 1 when at least one is 1', NOT: 'turns 1 into 0, and 0 into 1',
  NAND: 'gives 0 only when both are 1', NOR: 'gives 1 only when both are 0', XOR: 'gives 1 when one is 1 and the other is 0',
}
const article = (gate: string) => (/^[AOX]/.test(gate) ? 'an' : 'a')
/** What the gate before the first wrong output does with what reaches it. */
function missed(q: LogicGatesInput, spaces: Spaces): string {
  const signals = signalsOf(q, spaces)
  const { from } = q.outputs[wrongOutputs(q, spaces)[0] ?? 0]!
  const index = q.gates.findIndex(({ name }) => name === from)
  if (index < 0) return `This wire comes straight from ${from}, so it carries ${signals[from]}.`
  const { is, of } = q.gates[index]!
  const gate = (is === '?' ? putIn(q, spaces, 'gate', index) : is) as GateName
  const into = of.map(name => signals[name])
  const got = into.length === 1 ? `${into[0]}` : into[0] === into[1] ? `${into[0]} twice` : '1 and 0'
  // An answer to work out is not given away: what the gate gets, and its rule, are enough to see it.
  return `The last gate gets ${got}, and ${article(gate)} ${gate} gate ${RULE[gate]}.`
}

const depthsOf = (q: LogicGatesInput) => {
  const depth: Record<string, number> = Object.fromEntries(q.inputs.map(({ name }) => [name, 0]))
  for (const { name, of } of q.gates) depth[name] = 1 + Math.max(...of.map(one => depth[one] ?? 0))
  return depth
}
/** How many gates a signal has been through at each name. An input is 0. */
export const gateDepths = depthsOf

export const logicGatesInput = logicGatesShape.superRefine((q, ctx) => {
  const say = (code: keyof typeof logicGatesFixes, path: (string | number)[], message: string) => { ctx.addIssue({ code: 'custom', params: advice(logicGatesFixes, code), path, message }); return false }
  const names = new Set<string>()
  let sound = true
  const take = (name: string, path: (string | number)[]) => { if (names.has(name)) sound = say('logic-gates-name-twice', path, `"${name}" is used twice.`); names.add(name) }
  q.inputs.forEach(({ name }, i) => take(name, ['inputs', i, 'name']))
  q.gates.forEach(({ name, is, of }, i) => {
    of.forEach((one, k) => { if (!names.has(one)) sound = say('logic-gates-unknown-name', ['gates', i, 'of', k], `Nothing before this gate is called "${one}".`) })
    if (is !== '?' && of.length !== (is === 'NOT' ? 1 : 2)) sound = say('logic-gates-count', ['gates', i, 'of'], `This ${is} gate has ${of.length === 1 ? '1 wire' : '2 wires'} going in.`)
    if (is === '?' && of.length === 1) sound = say('logic-gates-count', ['gates', i, 'of'], 'With 1 wire going in it can only be a NOT, so there is nothing to choose.')
    take(name, ['gates', i, 'name'])
  })
  q.outputs.forEach(({ from }, i) => { if (!names.has(from)) sound = say('logic-gates-unknown-name', ['outputs', i, 'from'], `Nothing is called "${from}".`) })
  if (!sound) return
  const used = new Set([...q.gates.flatMap(({ of }) => of), ...q.outputs.map(({ from }) => from)])
  for (const [list, all] of [['inputs', q.inputs], ['gates', q.gates]] as const) all.forEach(({ name }, i) => { if (!used.has(name)) sound = say('logic-gates-unused', [list, i], `"${name}" goes nowhere.`) })
  if (Math.max(...Object.values(depthsOf(q))) > 3) sound = say('logic-gates-too-long', ['gates'], 'A signal goes through more than 3 gates here, and a phone has no room for them.')
  const holes = gateHoles(q)
  if (!holes.length) return void say('logic-gates-nothing-missing', ['outputs'], 'Nothing is missing, so there is nothing to answer.')
  if (new Set(holes.map(({ at }) => at)).size > 1) return void say('logic-gates-mixed', ['outputs'], 'Different sorts of things are missing at once.')
  if (!sound) return
  const { right, any } = answersOf(q)
  if (!right) say('logic-gates-impossible', ['outputs'], 'Nothing the learner can put in gives these outputs.')
  else if (any) say('logic-gates-any-answer', ['outputs'], 'Whatever the learner puts in is right.')
})

export const logicGatesType: LessonType<LogicGatesInput, Spaces> = {
  kind: 'logic-gates',
  name: 'Logic Gates',
  does: 'Finish the Circuit',
  purpose: 'The learner finishes a circuit of logic gates: what comes out, what has to go in, or which gate is missing. On Check the signal runs through it.',
  task: 'Finish the circuit',
  warnWithoutWhy: true,
  input: logicGatesInput as unknown as z.ZodType<LogicGatesInput>,
  question: {
    first: 'Fill Every Space First',
    inParts: true,
    answer: z.array(z.string().nullable()),
    begin: q => gateHoles(q).map(() => null),
    valid: (q, a) => eachOnce(gateTiles(q), a, gateHoles(q).length),
    canCheck: (_, a) => a.every(one => one !== null),
    judge: (q, a) => (a.includes(null) ? null : wrongOutputs(q, a).length ? { outcome: 'wrong', note: missed(q, a) } : { outcome: 'right' }),
    reveal: logicGatesAnswer,
    rightWords: q => logicGatesAnswer(q).map(one => one?.split(':')[1]).join(', '),
    why: q => q.why ?? '',
    everyNote(q) {
      const right = logicGatesAnswer(q)
      const holes = gateHoles(q)
      return [...new Set(right.flatMap((_, i) => fitsHole(q, holes[i]!).flatMap(other => {
        const spaces = right.map((one, at) => (at === i ? `${i + 1}:${other}` : one))
        return wrongOutputs(q, spaces).length ? [missed(q, spaces)] : []
      })))]
    },
    act: (q, a, call) => actOnSpaces(gateTiles(q), a, call, 'space'),
    offers: (q, a) => offersForSpaces(gateTiles(q), a, 'space'),
  },
  example: {
    prompt: 'What comes out?',
    inputs: [{ name: 'A', is: 1 }, { name: 'B', is: 0 }, { name: 'C', is: 1 }],
    gates: [{ name: 'first', is: 'AND', of: ['A', 'B'] }, { name: 'last', is: 'OR', of: ['first', 'C'] }],
    outputs: [{ from: 'last', is: '?' }],
    why: 'A is 1 but B is 0, so the AND gate gives 0. The OR gate gets that 0 and the 1 from C, and one 1 is enough for an OR gate.',
  },
  advice: [
    'Put "?" on outputs to ask what comes out. Put it on inputs, or on gates, with every output 0 or 1, to ask for what is missing.',
    'Never write the answer to a "?". Syntax works it out, and counts every answer that works.',
    'The learner does not see the names. Say "the top input" or "the OR gate".',
    'One gate may go to a gate and to an output: name it in both.',
    'Start with one gate, and go up to three in a row.',
  ],
}
