import { expect, it } from 'vitest'
import type { PageDoc } from '@syntax-platform/course'
import { pageAloud } from '@syntax-platform/course/aloud'
import { heardOf } from './RobotPlace'

const page = { id: 'p', kind: 'text', before: [{ text: 'Look at the program.' }], input: { parts: [{ say: 'It prints once.', on: 'print' }, { say: 'It counts to ten.', on: 'range' }, { say: 'That is a loop.' }] } } as unknown as PageDoc
const reads = (came: readonly [number, number] | undefined) => {
  const heard = heardOf(page, 'p-0', { place: null, came, next: null, back: null })
  return { turn: heard.turn, said: heard.page && pageAloud(heard.page).map(({ words }) => words.map(({ seen }) => seen).join(' ')) }
}

it('reads each part of a page as it comes, and what stands above only with the first', () => {
  expect(reads([0, 1])).toEqual({ turn: 'p-0/1', said: ['Look at the program.', 'It prints once.'] })
  expect(reads([1, 3])).toEqual({ turn: 'p-0/3', said: ['It counts to ten.', 'That is a loop.'] })
})

it('reads a whole page under its own name, and leaves a longer text to the learner', () => {
  expect(heardOf(page, 'p-0', null)).toEqual({ page, turn: 'p-0' })
  expect(reads(undefined)).toEqual({ turn: 'p-0', said: undefined })
})
