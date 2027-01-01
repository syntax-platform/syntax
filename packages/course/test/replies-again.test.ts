import { expect, it } from 'vitest'
import type { PageDoc } from '../src/doc.js'
import { tidyPages } from '../src/plan.js'
import { repliesOn, replyMarks, withoutNextStep, withReplies } from '../src/replies.js'
import { lookedNotes, splitPages, unclear, withExplained } from '../src/second-look.js'

const jacket = (say: string) => ({ id: 'k', kind: 'keypad', input: { pad: 'numbers', form: 'number', prompt: 'A 100-dollar jacket goes up 20%, then that new price drops 20%. What is the final price in dollars?', sameAs: '96', worked: { pad: 'numbers', shown: ['9', '6'], target: ['9', '6'], letters: [] }, mistakes: [{ entry: '100', say }], whyRight: 'The price goes up to 120 dollars first, so the 20% taken off is 24 dollars.' } }) as PageDoc
const old = 'That treats both 20% changes as 20% of 100 dollars. The second 20% is taken from 120 dollars, which is larger.'
const text = (body: string, title?: string) => ({ id: title ?? body.slice(0, 5), kind: 'text', input: { body, ...(title ? { title } : {}) } }) as PageDoc

it('takes the next step off a reply to a mistake, and leaves one that says nothing else', () => {
  expect(withoutNextStep('That is the price after the 20% increase. Now take 20% off 120 dollars.')).toBe('That is the price after the 20% increase.')
  expect(withoutNextStep('You stopped after the first two changes. Apply the final 10% drop to 198 dollars.')).toBe('You stopped after the first two changes.')
  expect(withoutNextStep('250% is the whole new price. Subtract 100% to find the increase.')).toBe('250% is the whole new price.')
  for (const fine of ['Multiply 60 dollars by 1.20 for the rise.', 'You added 1 twice. Check which number makes each bracket 0.', 'This runs 3 times. Add 1 to `i` after it prints.']) expect(withoutNextStep(fine)).toBe(fine)
  const [page] = tidyPages([jacket('You stopped after the rise. Now take 20% off 120 dollars.')]) as PageDoc[]
  expect((page!.input as { mistakes: { say: string }[] }).mistakes[0]!.say).toBe('You stopped after the rise.')
})

it('reads every reply of a question, with the answer it is for, and marks one that speaks about the answer', () => {
  expect(repliesOn(jacket(old)).map(({ reply, to }) => [reply, to])).toEqual([['whyRight', undefined], ['mistakes[0]', '100']])
  expect(replyMarks(old, 'mistakes[0]')[0]).toMatch(/never says what they did/)
  expect(replyMarks('Adding -0.10 and +0.10 assumes both changes are taken from 50 dollars.')).toHaveLength(1)
  for (const fine of ['You took 20 dollars off. But the price is 120 dollars now.', 'That is the price after the rise.', 'Adding 20% of 80 dollars only brings it to 96 dollars.']) expect(replyMarks(fine)).toEqual([])
})

it('puts a reply in its new words, and keeps the old one when the new one is worse', () => {
  const said = (say: string, reply = 'mistakes[0]') => (withReplies([jacket(old)], [{ at: 0, reply, say }])[0]!.input as { mistakes: { say: string }[] }).mistakes[0]!.say
  const better = 'You took 20 dollars off. But the price is 120 dollars now, and 20% of 120 is more than 20.'
  expect(said(better)).toBe(better)
  expect(said(better, 'mistakes[0].say')).toBe(better)
  for (const worse of ['It ends at 96 dollars.', 'What is 20% of 120?', 'Look again at the price.']) expect(said(worse)).toBe(old)
  expect(said(better, 'mistakes[4]')).toBe(old)
  // The answer is known when the question holds it as a sum.
  const sum = jacket(old)
  Object.assign(sum.input as object, { sameAs: '100 \\times 1.2 \\times 0.8' })
  expect(withReplies([sum], [{ at: 0, reply: 'mistakes[0]', say: 'You forgot the second change, which brings it to 96 dollars.' }])).toEqual([sum])
})

it('marks a page that talks about the lesson and shows nothing, and takes it out when asked', () => {
  const opening = 'Prices often change by a percent more than once, like stacked discounts or tax. Here, you will combine percent changes in a row and find the percent that undoes a drop.'
  expect(unclear(opening)[0]!.why).toMatch(/talks about the lesson/)
  expect(unclear('A game costs 50 dollars. It goes up 10%, so now it is 55 dollars.')).toEqual([])
  const pages = [text(opening, 'Percent Changes in a Row'), jacket(old)]
  const { texts, notes } = lookedNotes(pages, [{ at: 0, page: '' }])
  expect(notes.size).toBe(0)
  expect(splitPages(withExplained(pages, texts)).map(({ kind }) => kind)).toEqual(['keypad'])
  // Nothing sent for it, or a page that fails again: it goes by itself, when there is something to try right after.
  const longer = [...pages, jacket(old), jacket(old)]
  for (const sent of [[], [{ at: 0, page: 'Here, you will see why, over four lessons.' }]]) expect(splitPages(withExplained(longer, lookedNotes(longer, sent).texts)).map(({ kind }) => kind)).toEqual(['keypad', 'keypad', 'keypad'])
  const needed = lookedNotes([text('Here, you will meet a **multiplier**.'), text('A multiplier of 2 doubles the price.')], [{ at: 0, page: '' }])
  expect(needed.notes.has(0)).toBe(true)
})

it('keeps a title with the part of a split page that it is about', () => {
  const split = splitPages([text('The 20% comes off 120 dollars, not 100 dollars.\n---\nNumbers like 1.20 are called **decimal multipliers**.', 'Decimal Multipliers')])
  expect(split.map(({ input }) => (input as { title?: string }).title)).toEqual([undefined, 'Decimal Multipliers'])
})
