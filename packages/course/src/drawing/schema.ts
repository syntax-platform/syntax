// A drawing, written as data. A few named values, and a short list of things to draw that may depend on them through the
// same formulas as change-and-see. It never says a size in pixels: Syntax finds the scale on which everything fits.
import { z } from 'zod'
import { RULE_WORDS } from '../kinds/formula.js'

const NAME = /^[A-Za-z][A-Za-z0-9]{0,15}$/
export const DRAWING_WORDS = new Set(['checked', 'solved', 'answer', 'level'])
const Name = z.string().regex(NAME, 'A name is a letter, then letters or digits, 16 at most.')
  .refine(name => !RULE_WORDS.has(name.toLowerCase()) && !DRAWING_WORDS.has(name), 'Formulas use this word already. Choose another name.')

const Formula = z.string().trim().min(1, 'Write a number or a formula.').max(160, 'A formula is at most 160 characters. Give a part of it a name in "values".')
const Amount = z.union([z.number().min(-1e6).max(1e6), Formula]).describe('A number, or a formula of the names in "values": "180 - a".')
export type Amount = z.infer<typeof Amount>
const Place = z.union([
  z.tuple([Amount, Amount]),
  z.strictObject({ angle: Amount, far: Amount, from: z.tuple([Amount, Amount]).optional() }),
]).describe('[across, up]. Or {"angle": 40, "far": 5}: so far from [0, 0], or from "from", turned that many degrees from the right, anticlockwise.')
export type Place = z.infer<typeof Place>

const Said = z.string().trim().min(1).max(80, 'Words on a drawing are at most 80 characters.')
const Short = z.string().trim().min(1).max(24, 'A name on a drawing is at most 24 characters.')
const Color = z.enum(['blue', 'pink', 'ink', 'gray'])

const shared = {
  color: Color.optional().describe('Left out, what the learner moves is blue and the rest is ink. Pink is for the one thing it is compared with.'),
  when: Formula.optional().describe('Drawn only when this is true. "checked" is true once the learner has pressed Check, and "solved" once it is right or shown.'),
}
const held = { hold: z.union([Name, z.tuple([Name, Name])]).optional().describe('The value, or the two values, that the learner changes by pulling at this. Its handle stands at the far end.') }
const named = { name: Short.optional().describe('A few words or a letter written beside it. {n} writes a value.') }

/** Something that stands at a place. */
export const THINGS = ['lamp', 'eye', 'person', 'ball', 'weight', 'car', 'cup', 'coin', 'switch', 'sun', 'house', 'tree', 'magnet', 'drop', 'battery', 'heart', 'robot'] as const
export const PIECES = ['block', 'part', 'dot', 'ticket', 'coin', 'ball', 'person', 'lamp', 'drop', 'heart', 'cup', 'pane'] as const

const Row = z.strictObject({
  type: z.literal('row'),
  of: z.enum(PIECES).default('block').describe('"part" cuts one long bar into equal parts, so a bar of 4 parts is as long as one of 8. "pane" makes them the panes of one window.'),
  count: Amount.describe('How many.'),
  across: z.union([z.number().int().min(1).max(20), Formula]).optional().describe('How many stand side by side before a new line starts, or a formula, and then the pieces move into new lines. 1 makes a pile. Left out, all of them up to 10. With it, a "part" is a square of one sheet.'),
  filled: z.union([Amount, z.tuple([Amount, Amount])]).optional().describe('How many of them, from the left, are coloured, or from which to which: [3, 5]. The others are empty places. Left out, all.'),
  arrow: Amount.optional().describe('An arrow points at the piece with this number. The first is 1.'),
  says: z.union([z.string(), z.array(z.string()).min(1).max(20)]).refine(says => [says].flat().every(one => one.trim() && one.length <= 6), 'What stands on a piece is 1 to 6 characters.').optional().describe('Written on each piece: "x". Or one for each: ["2", "5", "9"].'),
  more: z.union([z.boolean(), Formula]).optional().describe('True lets the row fade out at its end: it goes on.'),
  worth: Amount.optional().describe('On a balance: what one piece weighs. Left out, 1.'),
  tap: Name.optional().describe('Gives the pieces to the learner to tap on and off. The name is then how many are on, and name_1, name_2 say it of each, from the left and the top.'),
  ...held, ...named, ...shared,
})

const base = [
  z.strictObject({ type: z.literal('point'), at: Place, ...held, ...named, ...shared }),
  z.strictObject({ type: z.literal('line'), from: Place, to: Place, dashed: z.boolean().optional(), looks: z.enum(['light', 'mirror']).optional().describe('A ray of light, or a mirror.'), ...held, ...named, ...shared }),
  z.strictObject({ type: z.literal('arrow'), from: Place, to: Place, dashed: z.boolean().optional(), ...held, ...named, ...shared }),
  z.strictObject({ type: z.literal('angle'), at: Place, from: Amount.describe('In degrees from the right, anticlockwise.'), to: Amount, far: Amount.optional().describe('How far out it is drawn. Best left out.'), quiet: z.boolean().optional().describe('True leaves its number out. A right angle given as two numbers, 90 apart, is drawn as a small square without one.'), ...named, ...shared }),
  z.strictObject({ type: z.literal('circle'), at: Place, r: Amount, parts: z.number().int().min(2).max(24).optional().describe('Cuts it into so many equal parts.'), filled: Amount.optional().describe('How many parts are coloured.'), tap: Name.optional().describe('Gives the parts to the learner to tap on and off, as in a row.'), ...held, ...named, ...shared }),
  z.strictObject({ type: z.literal('dial'), at: Place.optional().describe('Left out, [0, 0].'), r: Amount.optional().describe('Left out, 5.'),
    numbers: z.number().int().min(2).max(24).describe('How many stand round it: 12 on a clock.'), first: z.number().int().min(-99).max(99).default(1).describe('The least of them, 1 when left out. With 0, the 0 stands at the top.'),
    hand: Amount.describe('The number it points at. "if(checked, answer, 10)" turns to the answer.'), was: Amount.optional().describe('A second, pale hand: where it stood before.'), ...held, ...named, ...shared })
    .describe('A clock, or any ring of numbers with a hand.'),
  z.strictObject({ type: z.literal('box'), at: Place.describe('Its lower left corner.'), wide: Amount, high: Amount, ...held, ...named, ...shared }),
  z.strictObject({ type: z.literal('shape'), places: z.array(Place).min(3).max(12), ...named, ...shared }),
  z.strictObject({ type: z.literal('curve'), y: Formula.describe('A formula of x: "3 * sin(6 * x)". Angles are in degrees.'), from: Amount, to: Amount, dashed: z.boolean().optional(), filled: z.boolean().optional(), ...named, ...shared }),
  z.strictObject({ type: z.literal('grid'), from: z.tuple([z.number(), z.number()]), to: z.tuple([z.number(), z.number()]), step: z.number().positive().default(1) }),
  z.strictObject({ type: z.literal('ruler'), from: Place, to: Place, low: z.number(), high: z.number(), step: z.number().positive().default(1), unit: z.string().max(8).optional() }).describe('A line with ticks and numbers, across or up.'),
  z.strictObject({ type: z.literal('words'), at: Place, says: Said, ...shared }),
  z.strictObject({ type: z.literal('thing'), what: z.enum(THINGS), at: Place, size: z.number().positive().optional().describe('Its height on the scale of the drawing. Best left out.'), says: z.string().trim().min(1).max(8).optional().describe('Written on it: "2 kg".'), on: Formula.optional().describe('For a lamp or a switch: true when it is on.'), left: z.boolean().optional().describe('True turns it to face left.'), tap: Name.optional().describe('The learner turns it on and off. The name is 1 or 0.'), ...held, ...named, ...shared }),
] as const
const Turn = z.strictObject({
  type: z.literal('turn'), at: Place.describe('The place it turns about. Places inside it are counted from here.'), angle: Amount.describe('Degrees, anticlockwise.'),
  draw: z.array(z.discriminatedUnion('type', [...base])).min(1).max(20),
})

const blocks = [
  Row,
  z.strictObject({ type: z.literal('card'), title: Short.optional(), lines: z.array(z.string().max(60).regex(/\S/, 'A line cannot be empty.')).max(5).default([]).describe('Each on its own line. "Each visit: 5" puts the name at the left and the number at the right.'), looks: z.enum(['board', 'shop', 'tag', 'speech', 'code']).default('board').describe('A price board, a shop with its name over the door and its prices beside it, a tag, a speech bubble, or lines of code.'), ...shared }),
  z.strictObject({ type: z.literal('bars'), bars: z.array(z.strictObject({ name: Short, value: Amount, ...held, ...shared })).min(1).max(6), unit: z.string().max(8).optional(), when: shared.when }).describe('Bars that lie on one scale, each with its number at its end.'),
  z.strictObject({ type: z.literal('balance'), left: z.array(Row).min(1).max(3), right: z.array(Row).min(1).max(3), names: z.tuple([Short, Short]).optional() }).describe('A scale with two pans. It tips by itself to the heavier side.'),
  z.strictObject({ type: z.literal('beam'), long: z.number().int().min(2).max(12).describe('How many steps long. Marks stand from 0 at its left end to this at its right.'), hung: Amount.describe('The mark where its thread holds it.'), hold: held.hold,
    weights: z.array(z.strictObject({ at: Amount.describe('The mark it hangs from.'), weighs: z.number().positive().max(99), ...held, color: shared.color })).min(1).max(5) })
    .describe('A bar on a thread, with weights that hang from its marks. It is kept level until Check. Then it tips by itself to the side that pulls more, or stays, and says what each side pulls. "level" is true when both pull the same: "goal": "level".'),
  z.strictObject({ type: z.literal('sum'), says: Said.describe('A line of maths or words, large: "5 × {n} + 20". {n} writes a value.'), tap: Name.optional().describe('The learner taps one part of it. The parts are what stands in [ ]: "[5] × [{n}] + [20]". name_2 is 1 when the second is tapped.'), ...shared }),
  z.strictObject({ type: z.literal('table'), across: z.array(z.string().max(14)).min(1).max(7), down: z.array(z.string().max(14)).max(7).default([]), cells: z.array(z.array(z.string().max(14)).max(7)).min(1).max(7).describe('Row by row. "x" is a cross, "ok" a tick, "" is empty.'), tap: Name.optional().describe('Gives the empty cells to the learner to tap, as in a row.') }),
] as const
const Beside = z.strictObject({ type: z.literal('beside'), draw: z.array(z.discriminatedUnion('type', [...blocks])).min(2).max(4), when: shared.when }).describe('Puts these side by side.')

const Thing = z.discriminatedUnion('type', [...base, Turn, ...blocks, Beside])
export type Thing = z.infer<typeof Thing>
export type Block = Extract<Thing, { type: 'row' | 'card' | 'bars' | 'balance' | 'beam' | 'sum' | 'table' }>
export type BeamThing = Extract<Thing, { type: 'beam' }>
export type Placed = Exclude<Thing, Block | { type: 'beside' }>
export type RowThing = z.infer<typeof Row>

const Range = z.strictObject({
  from: z.number().describe('The least it can be.'),
  to: z.number().describe('The most it can be.'),
  step: z.number().positive().default(1).describe('It goes from step to step. 1 when left out.'),
  start: z.number().optional().describe('Where it stands first. Left out, "from".'),
  name: z.string().trim().min(1).max(48, 'The name of a value is at most 48 characters.').optional().describe('What it is, for a learner who hears the page: "Left angle".'),
  unit: z.string().max(8).optional(),
})
export type Range = z.infer<typeof Range>

export const drawingShape = {
  says: z.string().trim().min(1).max(240).describe('The picture in one line, for somebody who hears the page.'),
  values: z.record(Name, z.union([Range, Amount])).default({})
    .describe('The names that the drawing uses. {"from": 0, "to": 90, "step": 5} is one the learner changes. "180 - a" follows from those above it. A number stays as it is.'),
  draw: z.array(Thing).min(1).max(30).describe('What is drawn. Things with a place share one scale, the same across and up. Rows, cards, bars, a balance, a beam, a sum and a table need no place: they stand one under the other.'),
}
export const Drawing = z.strictObject({ type: z.literal('drawing'), ...drawingShape })
export type Drawing = z.infer<typeof Drawing>
export type Picture = Omit<Drawing, 'type'>
export type Beside = z.infer<typeof Beside>
