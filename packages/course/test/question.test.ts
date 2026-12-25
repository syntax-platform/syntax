import { describe, expect, it } from 'vitest'
import type { PageDoc } from '../src/index.js'
import { leadOf, leadTooLong, questionJoined } from '../src/question.js'

const page = (prompt: string, ...before: object[]) => ({ id: 'p', kind: 'keypad', input: { prompt }, ...(before.length ? { before } : {}) }) as unknown as PageDoc
const code = { figure: { type: 'code', language: 'python', code: 'print(1)' } }
const tooLong = (one: PageDoc) => leadTooLong(leadOf(one))

describe('a question that needs nothing above it', () => {
  it('takes one short sentence into the question, and leaves the picture where it is', () => {
    const joined = questionJoined(page('What will the clock show in 4 hours?', { text: "It's 10 o'clock" }, code))
    expect(joined).toMatchObject({ before: [code], input: { prompt: "It's 10 o'clock. What will the clock show in 4 hours?" } })
    expect('before' in questionJoined(page('What will it show?', { text: "It's 10 o'clock." }))).toBe(false)
    expect(tooLong(joined)).toBe(false)
  })

  it('leaves alone what is already so, and the title of a picture', () => {
    for (const one of [page('What does this show?', code), page('What does this show?'), page('What does this show?', { text: 'The table `orders`:' }, code)]) expect(questionJoined(one)).toBe(one)
  })

  it('finds more than one sentence before a question, above it or in it', () => {
    expect(tooLong(page('What do you pay?', { text: 'A bag costs £60. The shop takes 10% off.' }))).toBe(true)
    expect(tooLong(page('A bag costs £60. The shop takes 10% off. What do you pay?'))).toBe(true)
    expect(tooLong(page('What do you pay?', { text: `A bag costs £60 ${'and more '.repeat(10)}.` }))).toBe(true)
  })

  it('is not fooled by points that end no sentence', () => {
    for (const said of ['Mr. Lee pays £2.50 at 9 a.m. for tea.', 'She says **Deux euros.** and waits.', 'He asks "Is it far? Is it dear?" twice.', '`a.b.c()` runs first.']) expect(leadOf(page('What now?', { text: said })).sentences, said).toHaveLength(1)
    // What stands after the question is no setting.
    expect(tooLong(page('How much is it? Give the answer with its decimal point.'))).toBe(false)
  })
})
