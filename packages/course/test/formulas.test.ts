import { expect, it } from 'vitest'
import { sheetOf } from '../src/index.js'

const problem = (...plan: object[]) => ({ kind: 'problem', input: { plan } })
const median = (v: string) => problem({ do: `Find the midpoint M of ${v}`, midpoint: v }, { do: 'Find the slope of CM', slope: 'CM' }, { do: 'Put C in', line: {} })
const lessons = [
  { id: 'a', name: 'Medians', pages: [{ kind: 'text', input: {} }, median('AB'), median('KL')] },
  { id: 'b', name: 'Distance', pages: [problem({ do: 'Flip and negate', perpendicular: 'l' }, { do: 'Find where they meet', meet: ['l', 'n'] }, { do: 'Find the length', length: 'PQ' })] },
  { id: 'c', name: 'Shapes', pages: [problem({ do: 'Say what is true', choose: [{ say: 'x', if: 'AB parallel CD' }] })] },
]

it('is made of what the problems use, the open lesson first', () => {
  const sheet = sheetOf(lessons, 'b')!
  expect(sheet.here).toEqual(['perpendicular', 'meet', 'length'])
  expect(sheet.others).toEqual(['midpoint', 'slope', 'line', 'parallel'])
  expect(sheet.plans.map(plan => [plan.lesson, plan.here])).toEqual([['Distance', true], ['Medians', false], ['Shapes', false]])
})

it('has a plan once, whatever its points are called', () => {
  expect(sheetOf(lessons, 'a')!.plans.filter(plan => plan.lesson === 'Medians')).toHaveLength(1)
})

it('is not there without problems, and does not break on one that is not finished', () => {
  expect(sheetOf([{ id: 'a', name: 'A', pages: [{ kind: 'text', input: {} }] }, { id: 'b', name: 'B' }], 'a')).toBeNull()
  expect(sheetOf([{ id: 'a', name: 'A', pages: [{ kind: 'problem', input: {} }] }], 'a')).toBeNull()
})

it('has the circle, and where lines meet, also from a choice', () => {
  const asked = problem({ do: 'Write the circle', circle: { centre: 'O', through: 'P' } }, { do: 'How often?', choose: [{ say: 'Once', if: 'l meets n' }] })
  expect(sheetOf([{ id: 'a', name: 'Circles', pages: [asked] }], 'a')!.here).toEqual(['meet', 'circle'])
})
