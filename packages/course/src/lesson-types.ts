// The lesson types a page can be. Each lesson type is declared once: its input schema, one example, and its advice
// to an author. The checker, the JSON Schema, the reference page and the MCP's tool descriptions all
// come from that one declaration, and so do its name and what is said about it. A new lesson type is a declaration here and a
// drawing in the app (src/site/course/pages.tsx). Nothing else in Syntax names a lesson type to know how it behaves.
import { TextParts, type TextPart } from './figures/parts.js'
import { z } from 'zod'
import { advice } from './problems.js'
import { numberIn } from './said-number.js'
import { chooseManyType } from './lesson-types/choose-many.js'
import { choosePointsType } from './lesson-types/choose-points.js'
import { fillGapsType } from './lesson-types/fill-gaps.js'
import { matchPairsType } from './lesson-types/match-pairs.js'
import { putInOrderType } from './lesson-types/put-in-order.js'
import { logicGatesType } from './lesson-types/logic-gates.js'
import { moveShapeType } from './lesson-types/move-shape.js'
import { driveRoverType } from './lesson-types/drive-rover.js'
import { plotType, Range } from './lesson-types/plot.js'
import { graphsTrouble, partingInWords } from './figures/graph-answers.js'
import { readCodeType } from './lesson-types/read-code.js'
import { changeAndSeeType } from './lesson-types/change-and-see.js'
import { solveCluesType } from './lesson-types/solve-clues.js'
import { introductionType } from './lesson-types/core/introduction.js'
import { passageType } from './lesson-types/passage.js'
import { takeHoldType } from './lesson-types/take-hold.js'
import { mathsSimulation } from './lesson-types/maths/simulation/index.js'
import { scienceSimulation } from './lesson-types/science/simulation/index.js'

export { judge as judgeChooseMany } from './lesson-types/choose-many.js'
export { gapPieces, gapTiles, wrongGaps, type FillGapsAnswer, type FillGapsInput } from './lesson-types/fill-gaps.js'
export { judge as judgeMatchPairs, pairToldOf } from './lesson-types/match-pairs.js'
export { dealt, firstWrong, judge as judgePutInOrder, placesRight, pushedIn, shuffled } from './lesson-types/put-in-order.js'
export { captionAt, CURVE_COLORS, curvesAt, dragEnds, equationAt, everyEquation, everyRatio, judgePlot, missInWords, movesOf, parseFormula, planeNames, pointsMet, putIn, ratiosAt, settled, shapesAt, solvePlot, startValues, plotInput, type PlacedShape, type PlotInput } from './lesson-types/plot.js'
export { drawnPlot, linesToDraw, MEETS, whereTheyMeet } from './lesson-types/maths/plot/draw.js'
export type { NumberNow, RatioNow } from './lesson-types/ratios.js'
export { equationInWords, type EquationPiece } from './lesson-types/equation.js'

export { drawCircuit, FOOT as CIRCUIT_FOOT, type Drawing, type Net } from './lesson-types/circuit.js'
export { aimsOf, answerTo, chanceAt, circuitOf, kindOfControl, labelOf, resultsAt, meets, sayAim, sayValue, spanOf, startSetting, stopsOfControl, TRIES, type ChangeAndSeeControl, type ChangeAndSeeInput, type Setting } from './lesson-types/change-and-see.js'
export { parseRule, shown, signFor, type Formula } from './lesson-types/formula.js'
export { brokenClues, thingTiles, type SolveCluesAnswer, type SolveCluesInput } from './lesson-types/solve-clues.js'

import type { Verdict, ActionCall, ActionOffer, Outcome } from './parts/core/contract.js'

/** One thing an answer says: a number, or words that a picture may know, such as the name of a bar. */
export type SaidOne = number | string
/** `against` are the steps that go against the right order, each by the place in the list it leaves. */
export interface SaidInTurn { readonly inTurn: readonly SaidOne[]; readonly against?: readonly number[] }
/** What an answer says: one thing, several at once, several in turn, or numbers by name. */
export type Said = SaidOne | readonly SaidOne[] | SaidInTurn | Readonly<Record<string, number>> | null

export interface Question<I, A> {
  /** Said when Check is pressed before there is an answer: "Match Every Pair First". Left out, "Answer First". */
  first?: string
  /** The answer has several parts, so a list of them never goes into a title. */
  inParts?: true
  answer: z.ZodType<A>
  begin(input: I): A
  graded?(input: I): boolean
  valid?(input: I, answer: A): boolean
  canCheck(input: I, answer: A): boolean
  whyNoCheck?(input: I, answer: A): string
  judge(input: I, answer: A): Verdict | null
  retry?(input: I, answer: A): A
  reveal?(input: I, answer: A): A
  /** The answer to go on with once this part of the page is over: `how` says how it went. Null after the last part. */
  onward?(input: I, answer: A, how: 'first' | 'miss' | 'shown'): A | null
  /** What is asked again at the end of the lesson, once the last part is over. Left out, a page whose answer was shown is
   *  asked again whole. */
  again?(input: I, answer: A, how: 'right' | 'shown'): A | null
  /** Whether a part before this one was missed. */
  slipped?(answer: A): boolean
  /** Every wrong answer has been tried. Nobody is asked to press the only one left. */
  spent?(input: I, tried: readonly unknown[]): boolean
  /** The learner may check as often as they like, as when writing code. The answer is shown only when they ask. */
  patient?: true
  /** The right answer in words: of the whole page, or of the part that this answer is on. */
  rightWords(input: I, answer?: A): string
  /** What this answer says. A picture above draws it once it is checked, so that a wrong one shows why. */
  says?(input: I, answer: A): Said
  /** What stands there so far, for a picture above that is drawn as it is typed. */
  soFar?(input: I, answer: A): Said
  /** Which of several things that were said are wrong, where the page tells the learner so. */
  missed?(input: I, answer: A): readonly SaidOne[]
  /** What a wrong answer could say, or the longest of each sort: a picture above may reply to it, and the page keeps room for that. */
  couldSay?(input: I): Said[]
  /** The right answer, for the picture, where the learner's own answer stays on the page once it is over. */
  rightAnswer?(input: I): A
  why(input: I, answer?: A): string
  /** What to say once it is over, where the whole reason is too long for it. Left out, the reason. */
  after?(why: string): string
  /** Hints worked out from the answer as it stands, for a lesson type that knows what is true of it. Easiest first. */
  hints?(input: I, answer: A): string[]
  /** Every sentence it could say to an answer, or the longest of each sort where there is no end of them. The page keeps
   *  room for the tallest, so it does not move when one comes. What the author wrote in "hint" and "hints" is known already. */
  everyNote?(input: I): string[]
  act?(input: I, answer: A, call: ActionCall): Outcome<A>
  offers?(input: I, answer: A): ActionOffer[]
}

export interface LessonType<Input = unknown, Answer = unknown> {
  question?: Question<Input, Answer>
  /** The name a page uses in its `kind` field. */
  kind: string
  /** What a person calls it: "Match Pairs". */
  name: string
  /** What a learner does in it, where a course is described. Left out, its name. Null where it is not worth naming. */
  does?: string | null
  /** One sentence: what the learner does on this page. */
  purpose: string
  /** The usual one-line instruction. A page can replace it with its own `task`. */
  task: string
  /** The page's input. */
  input: z.ZodType<Input>
  /** What an author supplies before Syntax runs and verifies a program. */
  authoring?: { input: z.ZodType; example: unknown }
  /** The input told in words, for a lesson type whose JSON Schema is too long to send. */
  inWords?(): string
  /** A complete, correct input, used in the reference and as the starting point for a new page. */
  example: Input
  /** Short rules an author (or a small model) follows to use this lesson type well. */
  advice: readonly string[]
  /** An older page with no "why" still opens. The checker warns instead of refusing. */
  warnWithoutWhy?: boolean
}

export class LessonTypes {
  private readonly types = new Map<string, LessonType>()

  register<Input, Answer>(declaration: LessonType<Input, Answer>): this {
    if (this.types.has(declaration.kind)) {
      throw new Error(`The lesson type "${declaration.kind}" is already registered. Give the new one its own name.`)
    }
    this.types.set(declaration.kind, declaration as LessonType)
    return this
  }

  get(kind: string): LessonType | undefined {
    return this.types.get(kind)
  }

  names(): string[] {
    return [...this.types.keys()].sort()
  }

  list(): LessonType[] {
    return this.names().map(name => this.types.get(name)!)
  }
}

/** Plain reading: a short title and the text. The smallest useful page. */
export const textType: LessonType<{ title?: string; body?: string; parts?: TextPart[] }> = {
  kind: 'text',
  name: 'Read',
  does: null,
  purpose: 'The learner reads a short piece of explanation.',
  task: 'Read this',
  input: z
    .object({
      title: z.string().max(80).optional(),
      body: z.string().min(1, 'A text page needs a body.').max(1200, 'Keep a text page under 1200 characters; split it into two pages.').optional(),
      parts: TextParts.optional(),
    })
    .strict()
    .superRefine(({ body, parts }, ctx) => {
      if (body === undefined && !parts) ctx.addIssue({ code: 'custom', path: ['body'], message: 'A text page needs its words: a "body", or "parts" that light a picture above.' })
      if (body !== undefined && parts) ctx.addIssue({ code: 'custom', path: ['parts'], message: 'Give "body" or "parts", not both.' })
    }),
  example: { title: 'What Slope Means', body: 'The line through $(0, 0)$ and $(3, 6)$ goes up 6 while it goes 3 across. So it goes up 2 for every 1 across:\n\n$6 \\div 3 = 2$\n\nThat 2 is its **slope**.' },
  advice: [
    'One idea per page. If it needs a second paragraph, it is probably a second page.',
    'Follow a text page with a page where the learner does something.',
    'The body may use markdown. A short program may sit in a fenced block, with its language after the opening marks. A program they should work through line by line is a run-code page, which asks what it prints.',
    'Where the words explain a program the learner has just worked on, keep it in "before" as { "figure": { "type": "program", "language": "python", "code": "..." } } and write "parts" instead of "body": [{ "say": "Each run adds 5.", "on": "height + 5" }, ...]. About 35 words in all: what it does first, then the new word in bold.',
  ],
}

export const chooseOneFixes = {
  'choose-one-answer-not-an-option': 'Use the id of one of the choices as answer.',
  'choose-one-duplicate-choice': 'Give each choice a unique id.',
  'choose-one-graphs': 'Give two or four answers a "graph" each, such as "x^2 - 4", all of them different where the paper shows them.',
}

/** One question, a few answers, exactly one right. */
export const chooseOneType: LessonType<{
  prompt: string
  choices: { id: string; label: string; hint?: string; shows?: string; graph?: string }[]
  answer: string
  axes?: { x?: { min: number; max: number }; y?: { min: number; max: number } }
  why?: string
  hint?: string
}, string> = {
  kind: 'choose-one',
  name: 'Choose One',
  does: 'Choose an Answer',
  question: {
    first: 'Pick an Answer First',
    answer: z.string(),
    begin: () => '',
    valid: (q, a) => !a || q.choices.some(c => c.id === a),
    canCheck: (_, a) => !!a,
    judge: (q, a) => a === q.answer ? { outcome: 'right' } :
      { outcome: 'wrong', note: q.choices.find(c => c.id === a)?.hint || (partingInWords(q, a) ?? q.hint) },
    // A choice already tried is closed, so trying again starts with nothing picked.
    retry: () => '',
    reveal: q => q.answer,
    spent: (q, tried) => q.choices.length - new Set(tried).size <= 1,
    rightWords: q => q.choices.find(c => c.id === q.answer)!.label,
    says: (q, a) => {
      const choice = q.choices.find(c => c.id === a)
      return choice ? choice.shows ?? numberIn(choice.label) ?? choice.label : null
    },
    couldSay: q => q.choices.map(choice => choice.shows ?? numberIn(choice.label) ?? choice.label),
    why: q => q.why ?? '',
    everyNote: q => q.choices.flatMap(c => c.hint ?? partingInWords(q, c.id) ?? []),
  },
  purpose: 'The learner picks the one right answer from two to five choices.',
  task: 'Choose the right answer',
  warnWithoutWhy: true,
  input: z
    .object({
      prompt: z.string().min(1, 'The question cannot be empty.').max(400),
      choices: z
        .array(z.object({ id: z.string().min(1), label: z.string().min(1).max(400, 'A choice is at most 400 characters. A few words is best.'), hint: z.string().min(1).max(200).optional(),
          shows: z.string().trim().min(1).max(80).optional().describe('What this answer claims about the picture above, drawn into it after a check. Over a number line, the name of a place on it. Over a graph with an "answer", what is drawn for it: "y = 2x + 1" or "(2, 3)". Over a bar chart, one bar or a claim: "Wed > Mon + Thu", "Mon < Tue < Wed", "Tue = 2 x Thu". Leave it out where the label says it already.'),
          graph: z.string().trim().min(1).max(120).optional().describe('This answer is a graph, drawn on the page in place of its label: what stands after "y =", such as "2x^2 - 4". Every answer has one, or none. Leave the label out: Syntax says in words how the graph looks, for whoever has it read aloud.') }).strict())
        .min(2, 'Give at least two choices.')
        .max(5, 'Give at most five choices.'),
      answer: z.string().min(1, 'Name the right choice by its id in "answer".'),
      axes: z.strictObject({ x: Range.optional(), y: Range.optional() }).optional().describe('How far the graphs to choose from go, the same for all: { "x": { "min": -5, "max": 5 }, "y": { "min": -5, "max": 5 } }. Leave it out, and Syntax finds what shows them all.'),
      why: z.string().max(400).optional(),
      hint: z.string().max(200).optional(),
    })
    .strict()
    .superRefine((input, ctx) => {
      const ids = input.choices.map(choice => choice.id)
      if (!ids.includes(input.answer)) {
        ctx.addIssue({
          code: 'custom', params: advice(chooseOneFixes, 'choose-one-answer-not-an-option'),
          path: ['answer'],
          message: `"answer" is "${input.answer}", which is not a choice. Use one of: ${ids.join(', ')}.`,
        })
      }
      if (new Set(ids).size !== ids.length) {
        ctx.addIssue({ code: 'custom', params: advice(chooseOneFixes, 'choose-one-duplicate-choice'), path: ['choices'], message: 'Two choices share an id. Give each choice its own id.' })
      }
      const trouble = graphsTrouble(input)
      if (trouble) ctx.addIssue({ code: 'custom', params: advice(chooseOneFixes, 'choose-one-graphs'), path: trouble.at === undefined ? ['choices'] : ['choices', trouble.at, 'graph'], message: trouble.message })
    }),
  example: {
    prompt: 'A line rises 2 for every 4 it runs. What is its slope?',
    choices: [
      { id: 'half', label: '1/2' },
      { id: 'two', label: '2', hint: 'That is how far it rises. Divide the 2 by the 4 it runs.' },
      { id: 'four', label: '4', hint: 'That is how far it runs. Divide the 2 it rises by the 4.' },
    ],
    answer: 'half',
    why: 'It goes up 2 while it goes 4 across, so it goes up 1/2 for each 1 across.',
  },
  advice: [
    'Every wrong choice should be a mistake a real learner makes, not a joke.',
    'Say why in "why"; the learner sees it after answering.',
    'Give each wrong choice a "hint" about that mistake. The page hint is the fallback.',
    'Under a bar chart, give an answer such as "Yes" or a sentence a "shows" with what it claims, such as "Wed > Mon + Thu". The chart then shows why it is right or wrong.',
    'To ask which graph fits a rule, give each of two or four choices only a "graph", such as "x^2 - 4", and no "label". Make each wrong one a real mistake: the sign turned round, moved across in place of down. Syntax draws them and shows on a wrong one where it leaves the right one, so it needs no "hint".',
  ],
}

/** The line the learner is told to do: the page's own task, or the lesson type's usual one. */
export function taskOf(page: { kind: string; task?: string }, lessonTypes: LessonTypes): string {
  const written = page.task?.trim()
  if (written) return written
  return lessonTypes.get(page.kind)?.task ?? ''
}

/** The lesson types every Syntax install has. */
export function builtInLessonTypes(): LessonTypes {
  return new LessonTypes()
    .register(introductionType)
    .register(textType)
    .register(chooseOneType)
    .register(chooseManyType)
    .register(choosePointsType)
    .register(matchPairsType)
    .register(putInOrderType)
    .register(plotType)
    .register(moveShapeType)
    .register(driveRoverType)
    .register(logicGatesType)
    .register(readCodeType)
    .register(fillGapsType)
    .register(changeAndSeeType)
    .register(solveCluesType)
    .register(passageType)
    .register(takeHoldType)
    .register(mathsSimulation.type)
    .register(scienceSimulation.type)
}

export type { ChooseManyInput } from './lesson-types/choose-many.js'
export type { MatchPairsInput } from './lesson-types/match-pairs.js'
export type { PutInOrderInput } from './lesson-types/put-in-order.js'
export type { ReadCodeInput } from './lesson-types/read-code.js'
export type ChooseOneInput = z.infer<typeof chooseOneType.input>
export type TextInput = z.infer<typeof textType.input>
