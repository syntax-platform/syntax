import { describe, expect, it } from 'vitest'
import { saidOf } from '../src/aloud.js'
import { checkCourse } from '../src/check.js'
import type { ExtraDoc, PageDoc } from '../src/doc.js'
import { extraFaults, extrasMended } from '../src/extra-checks.js'
import { allAloud, isStuck, MOMENTS, momentOfAnswer, OWN_WORDS, saidAt } from '../src/moments.js'
import { courseLessonTypes } from '../src/parts/index.js'

const types = courseLessonTypes()
const asks = (...aloud: ExtraDoc[]): PageDoc => ({ id: 'q', kind: 'choose-one', input: { prompt: 'What is $x$ when $3x = 9$?', choices: [{ id: 'a', label: '3' }, { id: 'b', label: '27', hint: 'That is 3 times 9.' }], answer: 'a', why: 'Nine shared by three is three.' }, ...(aloud.length ? { aloud } : {}) })
const heard = (...args: Parameters<typeof saidAt>) => saidAt(...args).map(one => saidOf(one).replaceAll('\n', ' '))

describe('what is said at each moment', () => {
  it('has something to say at every one, with nothing written for it, but for a question back', () => {
    for (const moment of MOMENTS.filter(one => one !== 'help')) expect(heard(moment, asks()).join(' ')).toMatch(/\w/)
    expect(heard('opened', asks())).toEqual(['What is x when 3 x equals 9?'])
  })
  it('says the script of a page in place of its words, each line with what it points at', () => {
    const page = asks({ when: 'opened', say: 'Three of something make nine.', point: '3x = 9' }, { when: 'opened', say: 'So how big is one?' }, { when: 'right', say: 'Three threes.' })
    expect(heard('opened', page)).toEqual(['Three of something make nine.', 'So how big is one?'])
    expect(saidAt('opened', page).map(({ extra, point }) => [extra, point])).toEqual([[true, '3x = 9'], [true, undefined]])
  })
  it('says the reply to this very answer before a line for any wrong one', () => {
    const page = asks({ when: 'wrong', say: 'Share the nine out.' })
    expect(heard('wrong', page, { reply: 'That is 3 times 9.' })).toEqual(['Not yet.', 'That is 3 times 9.'])
    expect(heard('wrong', page)).toEqual(['Not yet.', 'Share the nine out.'])
  })
  it.each(['Incorrect.', "That's incorrect. Try again.", 'That answer is wrong.', "That's not it. Read the question once more.", 'x'.repeat(201)])('never says "%s"', reply => {
    expect(heard('wrong', asks(), { reply })).toEqual(['Not yet.'])
  })
  it('still says a reply that only begins like an empty one', () => {
    expect(heard('wrong', asks(), { reply: 'Not quite, 27 is three nines.' })).toHaveLength(2)
  })
  it('says why after a right answer, and the line of the author when there is one', () => {
    expect(heard('right', asks(), { reply: 'Nine shared by three is three.' }).at(-1)).toBe('Nine shared by three is three.')
    expect(heard('right-at-last', asks({ when: 'right', say: 'Three threes.' }), { reply: 'Nine shared by three is three.' })).toEqual([OWN_WORDS['right-at-last'][0], 'Three threes.'])
  })
  it('asks somebody who is stuck the one question of the author, after the reply, and makes up none', () => {
    const page = asks({ when: 'help', say: 'How many nines do you see?', point: '3x = 9' })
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
    const page = asks({ when: 'hello', say: 'Hi, today we share things out.' }, { when: 'wrong', say: 'Share the nine out.' }, { when: 'right', say: 'Three threes.' }, { when: 'help', say: 'How many bags are there?' })
    const all = new Set(allAloud(page, types))
    for (const moment of MOMENTS) for (const turn of [0, 1, 2]) for (const reply of ['That is 3 times 9.', 'Nine shared by three is three.'])
      for (const one of saidAt(moment, page, { reply, turn, stuck: true })) expect(all).toContain(saidOf(one))
  })
})

describe('the lines an author writes for a moment', () => {
  const faults = (page: PageDoc) => extraFaults(page).map(({ code }) => code)
  it('may say the answer only after a right one', () => {
    expect(faults(asks({ when: 'right', say: 'Yes, 3 it is.' }))).toEqual([])
    expect(faults({ ...asks({ when: 'wrong', say: 'It was 27 apples.' }), input: { ...(asks().input as object), answer: 'b' } })).toEqual(['aloud-answer'])
  })
  it('never come on a page that asks nothing', () => {
    expect(faults({ id: 't', kind: 'text', input: { body: 'A line.' }, aloud: [{ when: 'right', say: 'Good.' }] })).toEqual(['aloud-when'])
  })
  it('ask one question back, once a page, and never with its answer', () => {
    expect(faults(asks({ when: 'help', say: 'Look at the nine. How many bags is it shared into?' }))).toEqual([])
    expect(faults(asks({ when: 'help', say: 'Share the nine out.' }))).toEqual(['aloud-help'])
    expect(faults(asks({ when: 'help', say: 'How many bags? How many apples?' }))).toEqual(['aloud-help'])
    expect(faults(asks({ when: 'help', say: 'How many bags?' }, { when: 'help', say: 'How many apples?' }))).toEqual(['aloud-help'])
    expect(faults({ ...asks({ when: 'help', say: 'Is it 27 apples?' }), input: { ...(asks().input as object), answer: 'b' } })).toEqual(['aloud-answer'])
    expect(faults({ id: 't', kind: 'text', input: { body: 'A line.' }, aloud: [{ when: 'help', say: 'What is it?' }] })).toEqual(['aloud-when'])
  })
  it('are read as an AI meant them', () => {
    const { page, notes } = extrasMended({ ...asks(), aloud: [{ when: 'Greeting', say: 'Hi there.', after: 'gone' }, { when: 'correct', say: 'Good.' }, { when: 'later', say: 'What?' }] } as never)
    expect((page as PageDoc).aloud).toEqual([{ when: 'hello', say: 'Hi there.' }, { when: 'right', say: 'Good.' }])
    expect(notes).toHaveLength(1)
  })
  it('greet on the first page of a lesson only', () => {
    const hello = asks({ when: 'hello', say: 'Hi there.' })
    const course = (pages: PageDoc[]) => checkCourse({ schemaVersion: 1, kind: 'course', id: 'c', name: 'C', lessons: [{ id: 'l', name: 'L', pages }] }, types).warnings.filter(({ code }) => code === 'aloud-when')
    expect(course([hello, { ...asks(), id: 'r' }])).toEqual([])
    expect(course([asks(), { ...hello, id: 'r' }])).toHaveLength(1)
  })
})
