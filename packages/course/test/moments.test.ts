import { describe, expect, it } from 'vitest'
import { saidOf } from '../src/aloud.js'
import type { PageDoc } from '../src/doc.js'
import { allAloud, isStuck, MOMENTS, momentOfAnswer, OWN_WORDS, saidAt } from '../src/moments.js'
import { courseLessonTypes } from '../src/parts/index.js'

const types = courseLessonTypes()
const asks = (more: Partial<PageDoc> = {}): PageDoc => ({ id: 'q', kind: 'choose-one', input: { prompt: 'What is $x$ when $3x = 9$?', choices: [{ id: 'a', label: '3' }, { id: 'b', label: '27', hint: 'That is 3 times 9.' }], answer: 'a', why: 'Nine shared by three is three.' }, ...more })
const heard = (...args: Parameters<typeof saidAt>) => saidAt(...args).map(one => saidOf(one).replaceAll('\n', ' '))

describe('what is said at each moment', () => {
  it('has something to say at every one, with nothing written for it, but for a question back', () => {
    for (const moment of MOMENTS.filter(one => one !== 'help')) expect(heard(moment, asks()).join(' ')).toMatch(/\w/)
  })
  it('says the reply of the page to this very answer', () => {
    expect(heard('wrong', asks(), { reply: 'That is 3 times 9.' })).toEqual(['Not yet.', 'That is 3 times 9.'])
    expect(heard('right', asks(), { reply: 'Nine shared by three is three.' }).at(-1)).toBe('Nine shared by three is three.')
  })
  it.each(['Incorrect.', "That's incorrect. Try again.", 'That answer is wrong.', "That's not it. Read the question once more.", 'word '.repeat(21)])('never says "%s"', reply => {
    expect(heard('wrong', asks(), { reply })).toEqual(['Not yet.'])
  })
  it('still says a reply that only begins like an empty one', () => {
    expect(heard('wrong', asks(), { reply: 'Not quite, 27 is three nines.' })).toHaveLength(2)
  })
  it('asks somebody who is stuck the one question of the author, after the reply, and makes up none', () => {
    const page = asks({ help: { step: 'How many nines do you see?', point: '3x = 9' } })
    expect(saidAt('help', page).map(({ extra, point }) => [extra, point])).toEqual([[true, '3x = 9']])
    expect(heard('wrong', page, { reply: 'That is 3 times 9.', stuck: true })).toEqual(['Not yet.', 'That is 3 times 9.', 'How many nines do you see?'])
    expect(saidAt('wrong', page, { reply: 'That is 3 times 9.', stuck: true }).map(({ rest }) => rest > 200)).toEqual([true, true, false])
    expect(heard('wrong', page, { reply: 'That is 3 times 9.' })).toHaveLength(2)
    expect(heard('help', asks())).toEqual([])
    expect(heard('wrong', asks(), { stuck: true })).toEqual(['Not yet.'])
  })
  it('takes somebody for stuck from the second wrong answer to a question, unless they guess', () => {
    const so = { wrongHere: 1, missedInLesson: 0, wrongEver: 1 }, stuck = (right: boolean, more = {}) => isStuck(momentOfAnswer(right, { ...so, ...more }), { ...so, ...more })
    expect([stuck(false), stuck(false, { wrongHere: 0 }), stuck(false, { guesses: true }), stuck(true)]).toEqual([true, false, false, false])
  })
  it('does not say the same words twice in a row, and waits between two', () => {
    expect(heard('wrong', asks(), { turn: 0 })).not.toEqual(heard('wrong', asks(), { turn: 1 }))
    const [first, last] = saidAt('wrong', asks(), { reply: 'That is 3 times 9.' })
    expect(first!.rest).toBeGreaterThan(200)
    expect(last!.rest).toBe(0)
  })
  it('names the moment of an answer', () => {
    const none = { wrongHere: 0, missedInLesson: 0, wrongEver: 5 }
    expect(momentOfAnswer(true, none)).toBe('right')
    expect(momentOfAnswer(true, { ...none, last: true })).toBe('all-right')
    expect(momentOfAnswer(true, { ...none, last: true, missedInLesson: 1 })).toBe('right')
    expect(momentOfAnswer(true, { ...none, wrongHere: 1, missedInLesson: 1, last: true })).toBe('right-at-last')
    expect([0, 1, 2].map(wrongEver => momentOfAnswer(false, { ...none, wrongEver }))).toEqual(['first-wrong', 'second-wrong', 'wrong'])
    expect(momentOfAnswer(false, { ...none, wrongHere: 1, guesses: true })).toBe('guessing')
  })
  it('all of it is known before, so that it can be made ahead', () => {
    const page = asks({ help: { step: 'How many bags are there?' } })
    const all = new Set(allAloud(page, types))
    for (const moment of MOMENTS) for (const turn of [0, 1, 2]) for (const reply of ['That is 3 times 9.', 'Nine shared by three is three.'])
      for (const one of saidAt(moment, page, { reply, turn, stuck: true })) expect(all).toContain(saidOf(one))
  })
  it('makes what a program is told ready in the language of that program', () => {
    const tests = [{ types: ['hi'], prints: 'hi' }]
    for (const [kind, language, print] of [['write-code', 'python', 'Use print to print.'], ['write-code', 'javascript', 'Use console dot log to print.'], ['workspace', 'python', 'Use print to print.']] as const) {
      const all = allAloud(asks({ kind, input: { prompt: 'Show it.', language, tests } }), types).map(one => one.replaceAll('\n', ' '))
      expect(all.filter(one => /to print\.$/.test(one))).toEqual([print])
    }
  })
})
