// A shape and the place it has to reach. The learner finishes the moves in words, and on Check the shape does exactly
// what they say. The author sends the right moves; the goal, the holes and what may go in each are worked out from them.
import { z } from 'zod'
import { advice } from '../problems.js'
import type { KindDeclaration } from '../kinds.js'
import { actOnSpaces, eachOnce, offersForSpaces, type Spaces } from '../parts/core/spaces.js'
import { plotInputShape } from './plot.js'

export const moveShapeFixes = {
  'move-shape-off-graph': 'Make the graph wider, or the moves smaller.',
  'move-shape-stays': 'Change a move so that the shape ends somewhere else.',
  'move-shape-nothing-to-fill': 'Leave "given" out of at least one move.',
}

const Whole = z.number().finite()
const given = z.boolean().optional().describe('True writes this move out, so the learner only fills the others.')
const Move = z.union([
  z.object({ slide: z.tuple([Whole, Whole]).describe('[across, up]'), given }).strict(),
  z.object({ turn: z.union([z.literal(90), z.literal(180), z.literal(270)]).describe('Degrees, against the clock, round (0, 0).'), given }).strict(),
  z.object({ mirror: z.tuple([z.enum(['x', 'y']), Whole]).describe('The mirror line: ["x", 0] is the line x = 0.'), given }).strict(),
  z.object({ stretch: z.number().positive().max(6).describe('Times as big, from (0, 0).'), given }).strict(),
])
export type ShapeMove = z.infer<typeof Move>
export type Corner = readonly [x: number, y: number]

const { x, y } = plotInputShape.shape
const moveShapeShape = z.object({
  prompt: z.string().min(1, 'The question cannot be empty.').max(400),
  x, y,
  shape: z.array(z.tuple([Whole, Whole])).min(1).max(6, 'Give at most 6 corners.').describe('Its corners in order. One corner is a point.'),
  moves: z.array(Move).min(1).max(3, 'Give at most 3 moves.').describe('The right moves, in order.'),
  why: z.string().max(400).optional(),
}).strict()
export type MoveShapeInput = z.infer<typeof moveShapeShape>

const clean = (value: number) => Math.round(value * 1e6) / 1e6 + 0

/** A corner part of the way through a move: 0 is before it and 1 after. A turn goes round, and a mirror folds flat. */
export function moved(move: ShapeMove, [px, py]: Corner, part = 1): Corner {
  if ('slide' in move) return [clean(px + move.slide[0] * part), clean(py + move.slide[1] * part)]
  if ('stretch' in move) { const by = 1 + (move.stretch - 1) * part; return [clean(px * by), clean(py * by)] }
  if ('mirror' in move) {
    const [line, at] = move.mirror
    return line === 'x' ? [clean(px + 2 * (at - px) * part), py] : [px, clean(py + 2 * (at - py) * part)]
  }
  const angle = (move.turn * part * Math.PI) / 180
  return [clean(px * Math.cos(angle) - py * Math.sin(angle)), clean(px * Math.sin(angle) + py * Math.cos(angle))]
}
/** The shape before the first move and after each. */
export const stopsOfShape = (shape: readonly Corner[], moves: readonly ShapeMove[]): Corner[][] =>
  moves.reduce<Corner[][]>((all, move) => [...all, all.at(-1)!.map(corner => moved(move, corner))], [[...shape]])

const sameCorner = (a: Corner, b: Corner) => Math.abs(a[0] - b[0]) < 1e-6 && Math.abs(a[1] - b[1]) < 1e-6
/** Drawn on top of each other, whichever corner lies on which. */
const covers = (a: readonly Corner[], b: readonly Corner[]) => a.every(one => b.some(other => sameCorner(one, other))) && b.every(one => a.some(other => sameCorner(one, other)))

const minus = (value: number) => String(clean(value)).replace('-', '\u2212')
/** The words of a move, with a number for each of its holes. */
export const moveInParts = (move: ShapeMove): { name: string; words: string[]; holds: (number | string)[] } =>
  'slide' in move ? { name: 'slide', words: ['across', 'up', ''], holds: [...move.slide] }
    : 'turn' in move ? { name: 'turn', words: ['by', ''], holds: [move.turn] }
      : 'mirror' in move ? { name: 'mirror', words: ['over', '=', ''], holds: [...move.mirror] }
        : { name: 'stretch', words: ['', 'times as big'], holds: [move.stretch] }

export interface MoveHole { move: number; part: number; tiles: (number | string)[] }
const isOn = ({ x, y }: Pick<MoveShapeInput, 'x' | 'y'>, stop: readonly Corner[]) => stop.every(([a, b]) => a >= x.min && a <= x.max && b >= y.min && b <= y.max)
/** The same move with something else in one of its holes. */
const withHole = (move: ShapeMove, part: number, put: number | string): ShapeMove => {
  const holds = moveInParts(move).holds.map((one, i) => (i === part ? put : one))
  return ('slide' in move ? { slide: holds } : 'turn' in move ? { turn: holds[0] } : 'mirror' in move ? { mirror: holds } : { stretch: holds[0] }) as ShapeMove
}
/** What may go in each hole: the right one, and slips that leave the shape where it can be seen, in order. */
export function holesOf(q: Pick<MoveShapeInput, 'moves' | 'shape' | 'x' | 'y'>): MoveHole[] {
  const { moves } = q
  return moves.flatMap((move, at) => {
    if (move.given) return []
    const { holds } = moveInParts(move)
    return holds.map((right, part): MoveHole => {
      if (typeof right === 'string') return { move: at, part, tiles: ['x', 'y'] }
      if ('turn' in move) return { move: at, part, tiles: [90, 180, 270] }
      const slips = 'slide' in move ? [-right, move.slide[1 - part]!, -move.slide[1 - part]!, right + 1, right - 1, right + 2, right - 2]
        : 'stretch' in move ? [right + 1, clean(1 / right), right * 2] : [-right, right + 1, right - 1, 0, right + 2, right - 2]
      const all = [...new Set([right, ...slips].map(value => clean(value)).filter(value => !('stretch' in move) || (value > 0 && value !== 1 && Number.isInteger(value * 2))))]
      const seen = all.filter(value => stopsOfShape(q.shape, moves.map((one, i) => (i === at ? withHole(move, part, value) : one))).every(stop => isOn(q, stop)))
      return { move: at, part, tiles: (seen.length > 1 ? seen : all).slice(0, 4).sort((a, b) => (a as number) - (b as number)) }
    })
  })
}
export interface MoveTile { id: string; says: string; only: number }
export const moveTiles = (q: MoveShapeInput): MoveTile[] =>
  holesOf(q).flatMap(({ move, tiles }, only) => tiles.map(tile => ({ id: `${only + 1}:${tile}`, only, says: typeof tile === 'string' ? tile : 'turn' in q.moves[move]! ? `${tile}°` : minus(tile) })))

/** The moves as the learner filled them, or null while a hole is open. */
export function filledMoves(q: MoveShapeInput, spaces: Spaces): ShapeMove[] | null {
  const holes = holesOf(q)
  if (spaces.length !== holes.length || spaces.includes(null)) return null
  return q.moves.map((move, at): ShapeMove => {
    if (move.given) return move
    const put = holes.flatMap((hole, i) => { const says = spaces[i]!.split(':')[1]!; return hole.move === at ? [/^[xy]$/.test(says) ? says : Number(says)] : [] })
    return ('slide' in move ? { slide: put } : 'turn' in move ? { turn: put[0] } : 'mirror' in move ? { mirror: put } : { stretch: put[0] }) as ShapeMove
  })
}
export const rightSpaces = (q: MoveShapeInput): Spaces => holesOf(q).map(({ move, part }, i) => `${i + 1}:${moveInParts(q.moves[move]!).holds[part]}`)
export const goalOf = (q: MoveShapeInput): Corner[] => stopsOfShape(q.shape, q.moves).at(-1)!
export const reaches = (q: MoveShapeInput, moves: readonly ShapeMove[]): boolean => covers(stopsOfShape(q.shape, moves).at(-1)!, goalOf(q))

const steps = (by: number, more: string, less: string) => (by ? `${minus(Math.abs(by))} too far ${by > 0 ? more : less}` : '')
/** Where it came to, against where it should be. It never says which number to change. */
function missed(q: MoveShapeInput, moves: readonly ShapeMove[]): string {
  const [end, goal] = [stopsOfShape(q.shape, moves).at(-1)!, goalOf(q)]
  const what = q.shape.length === 1 ? 'The point' : 'The shape'
  const [dx, dy] = [clean(end[0]![0] - goal[0]![0]), clean(end[0]![1] - goal[0]![1])]
  if (q.shape.length > 1 ? end.every((corner, i) => sameCorner(corner, [goal[i]![0] + dx, goal[i]![1] + dy])) : 'slide' in q.moves.at(-1)!) {
    return `${what} came ${[steps(dx, 'right', 'left'), steps(dy, 'up', 'down')].filter(Boolean).join(' and ')}.`
  }
  const at = end.findIndex((corner, i) => !sameCorner(corner, goal[i]!))
  const say = ([a, b]: Corner) => `(${minus(a)}, ${minus(b)})`
  return `Follow the ${q.shape.length === 1 ? 'point' : 'corner'} at ${say(q.shape[at]!)}. Yours went to ${say(end[at]!)}, and it belongs at ${say(goal[at]!)}.`
}

export const moveShapeInput = moveShapeShape.superRefine((input, ctx) => {
  const say = (code: keyof typeof moveShapeFixes, path: (string | number)[], message: string) => ctx.addIssue({ code: 'custom', params: advice(moveShapeFixes, code), path, message })
  const stops = stopsOfShape(input.shape, input.moves)
  stops.forEach((stop, i) => {
    const off = stop.find(corner => !isOn(input, [corner]))
    if (off) say('move-shape-off-graph', i ? ['moves', i - 1] : ['shape'], `${i ? `After move ${i} a` : 'A'} corner is at (${off.join(', ')}), off the graph.`)
  })
  if (covers(stops.at(-1)!, input.shape)) say('move-shape-stays', ['moves'], 'These moves bring the shape back to where it began, so there is no goal to see.')
  if (input.moves.every(move => move.given)) say('move-shape-nothing-to-fill', ['moves'], 'Every move is given, so there is nothing to fill in.')
})

export const moveShapeKind: KindDeclaration<MoveShapeInput, Spaces> = {
  kind: 'move-shape',
  name: 'Move a Shape',
  does: 'Move a Shape',
  purpose: 'The learner finishes the moves in words, and the shape does what they say: slide, turn, mirror, stretch.',
  task: 'Bring the shape to its goal',
  warnWithoutWhy: true,
  input: moveShapeInput as unknown as z.ZodType<MoveShapeInput>,
  question: {
    first: 'Fill Every Move First',
    inParts: true,
    answer: z.array(z.string().nullable()),
    begin: q => holesOf(q).map(() => null),
    valid: (q, a) => eachOnce(moveTiles(q), a, holesOf(q).length),
    canCheck: (_, a) => a.every(id => id !== null),
    judge(q, a) {
      const moves = filledMoves(q, a)
      return !moves ? null : reaches(q, moves) ? { outcome: 'right' } : { outcome: 'wrong', note: missed(q, moves) }
    },
    reveal: rightSpaces,
    rightWords: q => q.moves.map(move => {
      const { name, words, holds } = moveInParts(move)
      return `${name} ${words.map((word, i) => `${word} ${i < holds.length ? (typeof holds[i] === 'number' ? minus(holds[i] as number) + (name === 'turn' ? '°' : '') : holds[i]) : ''}`).join(' ')}`.replace(/\s+/g, ' ').trim()
    }).join(', then '),
    why: q => q.why ?? '',
    everyNote(q) {
      const right = rightSpaces(q)
      const notes = holesOf(q).flatMap(({ tiles }, i) => tiles.flatMap(tile => {
        const moves = filledMoves(q, right.map((id, at) => (at === i ? `${i + 1}:${tile}` : id)))!
        return reaches(q, moves) ? [] : [missed(q, moves)]
      }))
      return [...new Set(notes)]
    },
    act: (q, a, call) => actOnSpaces(moveTiles(q), a, call, 'space'),
    offers: (q, a) => offersForSpaces(moveTiles(q), a, 'space'),
  },
  example: {
    prompt: 'Bring the shape to the dashed outline.',
    x: { min: -5, max: 5 },
    y: { min: -4, max: 4 },
    shape: [[1, 1], [1, 3], [4, 1]],
    moves: [{ turn: 180 }],
    why: 'Half a turn round (0, 0) puts every corner as far away on the other side.',
  },
  advice: [
    'Send the right moves with their numbers. Syntax makes the holes, the tiles and the goal from them, so never write the goal yourself.',
    'Give the shape no symmetry, or a turn and a mirror look the same: a triangle such as [[1, 1], [1, 3], [4, 1]].',
    'One move is easy, two are hard. Put "given": true on a move to write it out for the learner.',
    'The prompt does not name the numbers. "Bring the shape to the dashed outline." is enough.',
    'A turn and a stretch are from (0, 0), and a turn goes against the clock.',
  ],
}
