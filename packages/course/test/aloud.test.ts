import { describe, expect, it } from 'vitest'
import { allAloud, aloud, pageAloud, saidOf } from '../src/aloud.js'
import { courseLessonTypes } from '../src/parts/index.js'

const said = (text: string) => aloud(text).map(one => saidOf(one).replace(/\n/g, ' '))

describe('what a voice says of a lesson', () => {
  it('says sums and code as a person would', () => {
    expect(said('Add $3x + 2$, then stop.')).toEqual(['Add 3 x plus 2, then stop.'])
    expect(said('The test `guess == secret` is true.')).toEqual(['The test guess is equal to secret is true.'])
    expect(said('You get $-4$.')[0]).toMatch(/^You get (minus|negative) 4\.$/)
  })
  it('keeps each word as it is seen beside how it is said', () => {
    const [one] = aloud('So $x = 3$.')
    expect(one!.words.map(({ seen }) => seen)).toEqual(['So', '$x = 3$.'])
    expect(one!.words[1]!.said).toBe('x equals 3.')
  })
  it('ends a sentence where one ends', () => {
    expect(said('One is 3.5 long. Two is e.g. a number. Three!')).toHaveLength(3)
  })
  it('does not read programs or tables', () => {
    expect(aloud('```python\nprint(1)\n```')).toEqual([])
    expect(said('Look:\n\n| a | b |\n| - | - |\n| 1 | 2 |')).toEqual(['Look:'])
  })
  it('records what a page can say: its question, and its reply to each answer', () => {
    const page = { id: 'q', kind: 'choose-one', input: { prompt: 'Which is even?', choices: [{ id: 'a', label: '2' }, { id: 'b', label: '3', hint: 'Three leaves one over.' }], answer: 'a', why: 'Two splits into two ones.' } }
    expect(pageAloud(page).map(saidOf)).toEqual(['Which\nis\neven?'])
    const all = allAloud(page, courseLessonTypes())
    for (const text of ['Three\nleaves\none\nover.', 'Which\nis\neven?', 'Two\nsplits\ninto\ntwo\nones.', 'Correct.', 'Not\nyet.']) expect(all).toContain(text)
    expect(new Set(all).size).toBe(all.length)
  })
})
