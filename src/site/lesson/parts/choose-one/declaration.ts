// Choose one answer: the declaration. Everything else about this kind is produced from this file:
// the inputs an author writes (with their rules), the state a program can read, the actions it can
// take, and how an answer is judged.
import { z } from 'zod'
import type { ActionCall, ActionOffer, Kind, KindReading, Outcome, Verdict } from '../core/contract'
import { Figure } from '../core/figure'
import { markTrouble, plain } from '../core/text'

const PURPOSE = 'A question with one right answer among 2 to 8 options. The learner chooses one and asks for a check; a wrong option is ruled out and they choose again.'

const RICH = 'Plain words. Put maths between $ signs ($x^2$) and code between backticks.'

const Option = z.strictObject({
  id: z
    .string()
    .regex(/^[a-z0-9][a-z0-9-]{0,23}$/, 'An option id is 1 to 24 lowercase letters, digits or hyphens, such as "a" or "two-thirds".')
    .describe('A short name for this option, unique in the question, such as "a". Programs choose by it; learners never see it.'),
  text: z
    .string()
    .min(1, 'An option needs some text.')
    .max(200, 'An option can be at most 200 characters. Put the detail in the prompt.')
    .describe(`What the option says. ${RICH}`),
  whyWrong: z
    .string()
    .min(1)
    .max(240, 'whyWrong can be at most 240 characters: one or two sentences.')
    .optional()
    .describe(`For a wrong option: one sentence shown when the learner checks it, saying what went wrong without giving the answer away. ${RICH}`),
})

function crossRules(q: { options: { id: string; text: string; whyWrong?: string }[]; answer: string; prompt: string; whyRight?: string; layout: string }, ctx: z.RefinementCtx) {
  const say = (path: (string | number)[], message: string) => ctx.addIssue({ code: 'custom', path, message })
  const ids = q.options.map(o => o.id)

  ids.forEach((id, i) => {
    if (ids.indexOf(id) !== i) say(['options', i, 'id'], `Two options have the id "${id}". Give each option its own id.`)
  })
  if (!ids.includes(q.answer)) say(['answer'], `"answer" is "${q.answer}", but no option has that id. Use one of: ${ids.join(', ')}.`)

  const shown = q.options.map(o => plain(o.text).toLowerCase())
  shown.forEach((text, i) => {
    const first = shown.indexOf(text)
    if (first !== i) say(['options', i, 'text'], `Options "${ids[first]}" and "${ids[i]}" say the same thing ("${plain(q.options[i]!.text)}"). A learner cannot tell them apart: change one.`)
  })

  q.options.forEach((o, i) => {
    if (o.id === q.answer && o.whyWrong !== undefined) say(['options', i, 'whyWrong'], `Option "${o.id}" is the answer, so it cannot have "whyWrong". Move that sentence to "whyRight".`)
    const trouble = markTrouble(o.text)
    if (trouble) say(['options', i, 'text'], `The text of option "${o.id}" ${trouble}.`)
    const noteTrouble = o.whyWrong ? markTrouble(o.whyWrong) : null
    if (noteTrouble) say(['options', i, 'whyWrong'], `The whyWrong of option "${o.id}" ${noteTrouble}.`)
    if (q.layout === 'grid' && plain(o.text).length > 40) say(['options', i, 'text'], `Layout "grid" puts options side by side, so each can be at most 40 characters. Option "${o.id}" has ${plain(o.text).length}. Use layout "list".`)
  })
  for (const [key, text] of [['prompt', q.prompt], ['whyRight', q.whyRight]] as const) {
    const trouble = text ? markTrouble(text) : null
    if (trouble) say([key], `"${key}" ${trouble}.`)
  }
}

export const ChooseOneInput = z
  .strictObject({
    prompt: z
      .string()
      .min(1, 'The prompt cannot be empty: it is the question.')
      .max(400, 'The prompt can be at most 400 characters. Put longer material in the lesson text above the question.')
      .describe(`The question the learner answers. It also names the group of options for a screen reader. ${RICH}`),
    options: z
      .array(Option)
      .min(2, 'A choice needs at least 2 options.')
      .max(8, 'A choice takes at most 8 options. With more, split the question.')
      .describe('The options, in the order shown. 2 to 8. No two may say the same thing.'),
    answer: z.string().describe('The id of the one right option. It must be the id of an option in "options".'),
    whyRight: z
      .string()
      .min(1)
      .max(300, 'whyRight can be at most 300 characters.')
      .optional()
      .describe(`One or two sentences shown when the learner is right, saying why. Optional. ${RICH}`),
    layout: z
      .enum(['list', 'grid'])
      .default('list')
      .describe('"list" stacks the options (the default, and right for sentences). "grid" sets them two to a row, for short options of 40 characters or fewer.'),
    figure: Figure.optional().describe('Something to look at above the options: a small bar chart or a block of code. Optional.'),
  })
  .superRefine(crossRules)
  .describe(PURPOSE)

export type ChooseOneInput = z.infer<typeof ChooseOneInput>

export interface ChooseOneState {
  /** The id of the option chosen, or null. */
  chosen: string | null
  /** Options ruled out by a wrong check. They cannot be chosen again. */
  out: readonly string[]
}

const inPlay = (q: ChooseOneInput, s: ChooseOneState) => q.options.map(o => o.id).filter(id => !s.out.includes(id))

export const chooseOne: Kind<ChooseOneInput, ChooseOneState, string | null, string[]> = {
  id: 'choose-one',
  name: 'Choose one answer',
  purpose: PURPOSE,
  input: ChooseOneInput as unknown as z.ZodType<ChooseOneInput>,
  notes: {
    use: [
      'Use it when exactly one option is right and the others are mistakes a learner would really make.',
      'Give each wrong option a "whyWrong" that names the mistake. It is what turns a wrong answer into a lesson.',
      'Keep options alike in length and form, so the right one does not stand out by its shape.',
    ],
    avoid: [
      'Do not use it when several options are right, or when the learner should work the answer out and type it.',
      'Do not write "all of the above" or "none of the above": a ruled-out option changes what they mean.',
      'Do not give the answer away in a "whyWrong". Say what went wrong, not what is right.',
    ],
  },

  begin: () => ({ chosen: null, out: [] }),

  read(q, s): KindReading<string | null, string[]> {
    // There is nothing to clear: a choice is changed by choosing another option.
    return { value: s.chosen, canCheck: s.chosen !== null, undo: 'nothing', inPlay: inPlay(q, s) }
  },

  offers(q, s): ActionOffer[] {
    const open = inPlay(q, s)
    if (!open.length) return []
    return [{
      action: 'choose',
      purpose: 'Choose one option. It replaces any earlier choice. Nothing is judged until "check".',
      args: { option: { purpose: 'The id of an option still in play.', oneOf: open } },
    }]
  },

  act(q, s, call: ActionCall): Outcome<ChooseOneState> {
    const open = inPlay(q, s)
    if (call.action !== 'choose') {
      return { ok: false, fix: `A choose-one has no action "${String(call.action)}". It has one: {"action":"choose","option":"<id>"}, with an option still in play: ${open.join(', ')}.` }
    }
    const option = call.option
    if (typeof option !== 'string') {
      return { ok: false, fix: `"choose" takes "option": the id of an option, as text. Still in play: ${open.join(', ')}.` }
    }
    if (!q.options.some(o => o.id === option)) {
      return { ok: false, fix: `"${option}" is not an option of this question. Its options: ${q.options.map(o => o.id).join(', ')}.` }
    }
    if (s.out.includes(option)) {
      return { ok: false, fix: `Option "${option}" was already checked and found wrong, so it is out of play. Still in play: ${open.join(', ')}.` }
    }
    return { ok: true, value: { chosen: option, out: s.out } }
  },

  judge(q, s): Verdict | null {
    if (s.chosen === null) return null
    if (s.chosen === q.answer) return q.whyRight ? { outcome: 'right', note: q.whyRight } : { outcome: 'right' }
    const note = q.options.find(o => o.id === s.chosen)?.whyWrong
    return note ? { outcome: 'wrong', note } : { outcome: 'wrong' }
  },

  whyNoCheck: () => 'Choose one option first. Nothing is judged until you ask.',

  // A wrong option is ruled out, so the same wrong answer cannot be given twice.
  afterWrong(_q, s) {
    if (s.chosen === null) return s
    return { chosen: null, out: [...s.out, s.chosen] }
  },

  reveal(q, s) {
    const out = s.chosen !== null && s.chosen !== q.answer && !s.out.includes(s.chosen) ? [...s.out, s.chosen] : s.out
    return { chosen: q.answer, out }
  },

  answerInWords: q => q.options.find(o => o.id === q.answer)?.text ?? '',

  nextStep(_q, s) {
    if (s.chosen !== null) return 'Check when you are ready.'
    if (s.out.length === 0) return 'Choose one option.'
    return `${s.out.length} ruled out. Choose another.`
  },

  everyNote: q => [...q.options.flatMap(o => (o.whyWrong ? [o.whyWrong] : [])), ...(q.whyRight ? [q.whyRight] : [])],
}

/** The inputs as JSON Schema, for a catalogue, a prompt or a tool definition. */
export const chooseOneJsonSchema = () => z.toJSONSchema(ChooseOneInput, { io: 'input' })
