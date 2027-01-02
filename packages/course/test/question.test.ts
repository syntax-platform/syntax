import { describe, expect, it } from 'vitest'
import type { PageDoc } from '../src/index.js'
import { askedOn, askedTooLong, questionJoined } from '../src/question.js'

const page = (prompt: string, ...before: object[]) => ({ id: 'p', kind: 'keypad', input: { prompt }, ...(before.length ? { before } : {}) }) as unknown as PageDoc
const code = { figure: { type: 'code', language: 'python', code: 'print(1)' } }
const tooLong = (one: PageDoc) => askedTooLong(askedOn(one))

describe('a question of a few short sentences', () => {
  it('takes the sentences above it into the question, and leaves the picture where it is', () => {
    const joined = questionJoined(page('What does it show in 4 hours?', { text: "It's 10 o'clock" }, code, { text: 'The clock has 12 hours.' }))
    expect(joined).toMatchObject({ before: [code], input: { prompt: "It's 10 o'clock. The clock has 12 hours. What does it show in 4 hours?" } })
    expect('before' in questionJoined(page('What will it show?', { text: "It's 10 o'clock." }))).toBe(false)
    expect(tooLong(joined)).toBe(false)
  })

  it('leaves alone what is already so, what is too long to join, and the title of a picture', () => {
    for (const one of [page('What does this show?', code), page('What does this show?'), page('What does this show?', { text: 'The table `orders`:' }, code), page('What now?', { text: 'word '.repeat(36) })]) expect(questionJoined(one)).toBe(one)
  })

  it('finds more than 18 words above the question or in it, with its code and maths not counted', () => {
    expect(tooLong(page('The plug is in and the lever is up. Does it heat?'))).toBe(false)
    expect(tooLong(page('What do you pay?', { text: 'A bag costs £60. The shop takes 10% off.' }))).toBe(false)
    expect(tooLong(page('A toaster heats only with its plug in and its lever down. The plug is in and the lever is up. Does it heat?'))).toBe(true)
    expect(tooLong(page('What do you pay?', { text: `A bag costs £60 ${'and more '.repeat(8)}.` }))).toBe(true)
    expect(tooLong(page('At $x = 3$ the first line is higher. At $x = 4$ the second one is. So where do they cross?'))).toBe(false)
  })

  it('finds a fact that comes after the question, and not how to answer', () => {
    expect(askedOn(page('What current flows with 6 bulbs? Each bulb is 2 Ω.')).late).toEqual(['Each bulb is 2 Ω.'])
    for (const how of ['Give a fraction.', 'Choose all that apply.', '(in ohms)', 'Use a multiplier.']) expect(askedOn(page(`How much is it? ${how}`)).late, how).toEqual([])
  })

  it('is not fooled by points that end no sentence', () => {
    for (const said of ['Mr. Lee pays £2.50 at 9 a.m. for tea.', 'She says **Deux euros.** and waits.', 'He asks "Is it far? Is it dear?" twice.', '`a.b.c()` runs first.']) expect(askedOn(page('What now?', { text: said })).lead, said).toHaveLength(1)
  })
})
