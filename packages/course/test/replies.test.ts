import { describe, expect, it } from 'vitest'
import { pictureReply, repliesOf, type PageDoc } from '../src/index.js'
import { gapTiles, type FillGapsInput } from '../src/lesson-types/fill-gaps.js'
import type { ChooseManyInput } from '../src/lesson-types/choose-many.js'
import { stopsOfControl, type ChangeAndSeeInput } from '../src/lesson-types/change-and-see.js'
import type { MatchPairsInput } from '../src/lesson-types/match-pairs.js'
import { holeOptions, type RunCodeInput } from '../src/lesson-types/run-code.js'
import type { SolveCluesInput } from '../src/lesson-types/solve-clues.js'
import { courseLessonTypes } from '../src/parts/index.js'

const lessonTypes = courseLessonTypes()
const page = (kind: string, input: unknown, before?: PageDoc['before']) => ({ id: 'q', kind, input, ...(before ? { before } : {}) }) as PageDoc
const orders = <T,>(all: readonly T[]): T[][] =>
  all.length < 2 ? [[...all]] : all.flatMap((one, i) => orders([...all.slice(0, i), ...all.slice(i + 1)]).map(rest => [one, ...rest]))
const picks = <T,>(all: readonly T[]): T[][] => all.reduce<T[][]>((sets, one) => [...sets, ...sets.map(set => [...set, one])], [[]])
const settings = ({ controls }: ChangeAndSeeInput) => controls.reduce<Record<string, unknown>[]>(
  (all, control) => all.flatMap(one => stopsOfControl(control).map(stop => ({ ...one, [control.name]: stop }))), [{}])

/** Every answer a learner could check, for the kinds whose answers can be counted. */
const ANSWERS: Record<string, (input: never) => unknown[]> = {
  'choose-one': (q: { choices: { id: string }[] }) => q.choices.map(choice => choice.id),
  'choose-many': (q: ChooseManyInput) => picks(q.choices.map(choice => choice.id)).filter(set => set.length),
  'fill-gaps': (q: FillGapsInput) => orders(gapTiles(q).map(tile => tile.id)).map(order => order.slice(0, q.answers.length)),
  'match-pairs': (q: MatchPairsInput) => orders(q.pairs.map(pair => pair.id)).map(order => Object.fromEntries(q.pairs.map((pair, i) => [pair.id, order[i]!]))),
  'put-in-order': (q: { items: { id: string }[] }) => orders(q.items.map(item => item.id)),
  'solve-clues': (q: SolveCluesInput) => orders(q.things),
  'change-and-see': settings,
  'run-code': (q: RunCodeInput) => q.holes.reduce<string[][]>((all, hole) => all.flatMap(put => holeOptions(hole).map(one => [...put, one])), [[]]).map(put => ({ put })),
}

describe('what a question can say is known before it is answered', () => {
  for (const [kind, answers] of Object.entries(ANSWERS)) {
    it(`${kind} never says more than its page keeps room for`, () => {
      const { question, example } = lessonTypes.get(kind)!
      const longest = repliesOf(question!, page(kind, example))[0]!.length
      const all = answers(example as never)
      expect(all.length).toBeGreaterThan(1)
      for (const answer of all) {
        expect(question!.judge(example, answer)?.note?.length ?? 0).toBeLessThanOrEqual(longest)
        for (const hint of question!.hints?.(example, answer) ?? []) expect(hint.length).toBeLessThanOrEqual(longest)
      }
    })
  }

  it('keeps room for what a picture above says of each answer', () => {
    const { question } = lessonTypes.get('choose-one')!
    const asked = page('choose-one', { prompt: 'How far?', choices: [{ id: 'a', label: '3' }, { id: 'b', label: '4' }], answer: 'a' },
      [{ figure: { type: 'number-line', low: 0, high: 10, step: 1, marks: [], hop: { from: 2, to: 5 } } }] as never)
    expect(pictureReply(asked, 4)).toBeTruthy()
    expect(repliesOf(question!, asked)).toContain(pictureReply(asked, 4))
  })

  it('gives every graded kind something to keep room for, its hints among them', () => {
    for (const { kind, question, example } of lessonTypes.list()) {
      if (question && (question.graded?.(example) ?? true)) expect(repliesOf(question, page(kind, example)), kind).not.toEqual([])
    }
    const { question, example } = lessonTypes.get('write-code')!
    expect(repliesOf(question!, page('write-code', example))).toEqual(expect.arrayContaining((example as { hints: string[] }).hints))
  })
})
