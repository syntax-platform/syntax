import { describe, expect, it } from 'vitest'
import { repliesOf } from '../src/index.js'
import { gapTiles, type FillGapsInput } from '../src/kinds/fill-gaps.js'
import type { ChooseManyInput } from '../src/kinds/choose-many.js'
import { stopsOfControl, type ChangeAndSeeInput } from '../src/kinds/change-and-see.js'
import type { MatchPairsInput } from '../src/kinds/match-pairs.js'
import type { SolveCluesInput } from '../src/kinds/solve-clues.js'
import { courseKinds } from '../src/parts/index.js'

const kinds = courseKinds()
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
}

describe('what a question can say is known before it is answered', () => {
  for (const [kind, answers] of Object.entries(ANSWERS)) {
    it(`${kind} never says more than its page keeps room for`, () => {
      const { question, example } = kinds.get(kind)!
      const longest = repliesOf(question!, example)[0]!.length
      const all = answers(example as never)
      expect(all.length).toBeGreaterThan(1)
      for (const answer of all) {
        expect(question!.judge(example, answer)?.note?.length ?? 0).toBeLessThanOrEqual(longest)
        for (const hint of question!.hints?.(example, answer) ?? []) expect(hint.length).toBeLessThanOrEqual(longest)
      }
    })
  }

  it('gives every graded kind something to keep room for, its hints among them', () => {
    for (const { kind, question, example } of kinds.list()) {
      if (question && (question.graded?.(example) ?? true)) expect(repliesOf(question, example), kind).not.toEqual([])
    }
    const { question, example } = kinds.get('write-code')!
    expect(repliesOf(question!, example)).toEqual(expect.arrayContaining((example as { hints: string[] }).hints))
  })
})
