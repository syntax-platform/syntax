// A problem as its author writes it: what is given, and a plan whose lines each say what they find. No number that has to
// be worked out is ever written: find.ts works them out, and refuses a plan that cannot be followed.
import { z } from 'zod'

export const POINT = /^[A-Z]$/
export const NAME = /^[a-z][a-z0-9]{0,3}$/
const PointName = z.string().regex(POINT, 'A point has one capital letter: "A".')
const Name = z.string().regex(NAME, 'A slope, a length or a line has a small letter, and digits if it needs them: "m", "m2".')
const Pair = z.string().regex(/^[A-Z]{2}$/, 'Name the two points, like "AB".')

const Wrong = z.strictObject({
  answer: z.string().trim().min(1).max(60).describe('The wrong answer, as it is typed: "3/4", "2x - 1", or "(1, 2)" for a point.'),
  say: z.string().trim().min(1).max(200).describe('One sentence about what went wrong. It never says the answer.'),
})

const Pairs = z.union([Pair, z.array(Pair).min(2).max(4)])
const Choice = z.strictObject({
  say: z.string().trim().min(1).max(60).describe('What the learner reads: "They cross at 90°".'),
  if: z.string().trim().min(4).max(200).describe('What makes it true, from the points: "AC perpendicular BD", "M halfway AC and M halfway BD". Also parallel, equals, on, "AB : DE = BC : EF", "angle ABC equals angle DEF", and of two lines "l meets n", "l parallel n" (they never meet) or "l same n". Put "not" before any of them for the opposite. Syntax works out whether it is.'),
  reply: z.string().trim().min(1).max(200).optional().describe('Said to somebody who picks it when it is not true. Left out, Syntax says why it is not.'),
})

export const Step = z.strictObject({
  do: z.string().trim().min(3).max(70).describe('The line of the plan, in a few words, with no numbers worked out: "Find the midpoint M of AB".'),
  as: z.union([z.string().max(4), z.array(z.string().max(4)).min(2).max(4)]).optional().describe('What it finds is called: a name for each where it finds several things. A point needs a capital letter. Left out, a slope is m and a length is d.'),
  midpoint: Pair.optional(),
  slope: Pairs.optional().describe('The slope between two points, "AB", or two slopes on one line of the plan, ["AB", "CD"]. Three or four only where nobody types them.'),
  perpendicular: Name.optional().describe('The slope at right angles to this slope, or to this line.'),
  line: z.strictObject({ through: PointName, slope: Name }).optional().describe('The equation of a line, from a point on it and its slope.'),
  meet: z.tuple([Name, Name]).optional().describe('The point where these two lines meet.'),
  length: Pairs.optional().describe('Like slope: one length, or several.'),
  point: z.tuple([z.string().trim().min(1).max(120), z.string().trim().min(1).max(120)]).optional().describe('A point by formulas for its x and its y: ["(A.x + B.x + C.x) / 3", "(A.y + B.y + C.y) / 3"].'),
  circle: z.strictObject({ centre: PointName, through: PointName }).optional().describe('The equation of a circle, from its centre and a point on it.'),
  isolate: Name.optional().describe('Writes this given line as y = mx + b.'),
  choose: z.array(Choice).min(2).max(4).optional().describe('The end of a proof: what is true? The learner picks every one that is.'),
  value: z.string().trim().min(1).max(120).optional().describe('Any other number, as a formula of what is known: "(A.x + B.x + C.x) / 3".'),
  to: z.int().min(0).max(4).optional().describe('Decimal places, for a length or a value that is rounded.'),
  asked: z.literal(true).optional().describe('In the stage "try" the learner answers this line too, and not only the last. For a proof that needs more than one result.'),
  note: z.string().trim().min(1).max(140).optional().describe('A sentence under the working of a worked problem, for what no number says.'),
  hint: z.string().trim().min(1).max(200).optional().describe('Left out, Syntax gives one.'),
  wrong: z.array(Wrong).max(4).optional().describe('Only a mistake that belongs to this problem. Syntax names the usual ones by itself.'),
})
export type Step = z.infer<typeof Step>

export const FINDS = ['midpoint', 'slope', 'perpendicular', 'line', 'meet', 'length', 'point', 'circle', 'isolate', 'choose', 'value'] as const
export type Finds = (typeof FINDS)[number]
export const findsOf = (step: Step): Finds => FINDS.find(name => step[name] !== undefined)!

/** Who fills the plan in: Syntax, the learner a line at a time, or nobody until the answer is given. */
export const STAGES = ['worked', 'guided', 'try'] as const

export const problemShape = z.strictObject({
  prompt: z.string().trim().min(8, 'The question cannot be empty.').max(240).describe('The whole question, with its numbers.'),
  stage: z.enum(STAGES).describe('worked: Syntax solves it, a line at a time. guided: the learner does each line. try: the learner gives only the last answer (and those of lines with "asked"), and the plan is closed until they open it.'),
  source: z.string().trim().min(2).max(60).optional().describe('Where it is from: "Handout 2, question 1a".'),
  points: z.record(PointName, z.tuple([z.number().min(-1000).max(1000), z.number().min(-1000).max(1000)])).default({}).describe('Every point that is given. It may be left out where two lines are given.'),
  lines: z.record(Name, z.string().trim().min(3).max(40)).optional().describe('Every line that is given: { "l": "y = 2x - 10" }.'),
  draw: z.array(z.string().regex(/^[A-Z]{2,6}$/, 'Name the corners in order, like "ABC", or the two ends, like "AB".')).max(4).optional().describe('The shape to draw. Left out, three or more points make a shape.'),
  plan: z.array(Step).min(1).max(5, 'A plan has at most 5 lines.').describe('The lines in order. A line may use what the lines before it found.'),
  why: z.string().trim().min(1).max(240).optional().describe('Said when it is right.'),
})
export type ProblemInput = z.infer<typeof problemShape>
