import { expect, it } from 'vitest'
import type { PageDoc } from '../src/doc.js'
import { tidyPages } from '../src/plan.js'
import { plainReplies, repliesOn, replyMarks, withoutNextStep, withReplies } from '../src/replies.js'
import { answersNext, lookedNotes, namesFirst, opensCourse, splitPages, storyDropped, withAloud, withExplained } from '../src/second-look.js'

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
  const kept = 'You took ＄20 off. But the price is ＄120 now, and 20% of 120 is more than 20.'
  expect(said(better)).toBe(kept)
  expect(said(better, 'mistakes[0].say')).toBe(kept)
  for (const worse of ['It ends at 96 dollars.', 'What is 20% of 120?', 'Look again at the price.']) expect(said(worse)).toBe(old)
  expect(said(better, 'mistakes[4]')).toBe(old)
  // The answer is known when the question holds it as a sum.
  const sum = jacket(old)
  Object.assign(sum.input as object, { sameAs: '100 \\times 1.2 \\times 0.8' })
  expect(withReplies([sum], [{ at: 0, reply: 'mistakes[0]', say: 'You forgot the second change, which brings it to 96 dollars.' }])).toEqual([sum])
})

it('keeps the page that says what the course is about, and asks for it in words you would say', () => {
  const opening = 'Prices often change by a percent more than once, like stacked discounts or tax. Here, you will combine percent changes in a row and find the percent that undoes a drop.'
  expect(opensCourse(opening)).toMatch(/It stays[\s\S]*what the subject is/)
  expect(opensCourse('A game costs 50 dollars. It goes up 10%, so now it is 55 dollars.')).toBeNull()
  const pages = [text(opening, 'Percent Changes in a Row'), jacket(old)]
  const plain = 'A jacket costs 100 dollars. It goes up 20%, then down 20%. It sounds like it is back to 100 dollars. It is not.'
  for (const sent of [[], [{ at: 0, page: '' }], [{ at: 0, page: plain }]]) expect(splitPages(withExplained(pages, lookedNotes(pages, sent).texts)).map(({ kind }) => kind)).toEqual(['text', 'keypad'])
  expect(lookedNotes(pages, [{ at: 0, page: plain }]).notes.size).toBe(0)
})

it('puts what is only said beside its page, and never counts it as the page said again', () => {
  const pages = [text('A price goes up 20%.\n---\nNumbers like 1.20 are called **decimal multipliers**.'), jacket(old)]
  const aloud = [{ when: 'opened', say: 'Look at the price first.' }, { after: 'decimal multipliers', say: 'That is just 1 and a fifth.' }, { when: 'right', say: 'Yes.' }]
  const sent = [{ at: 0, aloud }, { at: 1, aloud: [{ when: 'wrong', say: 'Which price does the 20% come off?' }] }]
  expect(lookedNotes(pages, sent).texts.size).toBe(0)
  const split = splitPages(withAloud(pages, sent)) as (PageDoc & { aloud?: { say: string }[] })[]
  expect(split.map(({ aloud }) => aloud?.map(({ say }) => say))).toEqual([['Look at the price first.'], ['That is just 1 and a fifth.', 'Yes.'], ['Which price does the 20% come off?']])
})

it('keeps a title with the part of a split page that it is about', () => {
  const split = splitPages([text('The 20% comes off 120 dollars, not 100 dollars.\n---\nNumbers like 1.20 are called **decimal multipliers**.', 'Decimal Multipliers')])
  expect(split.map(({ input }) => (input as { title?: string }).title)).toEqual([undefined, 'Decimal Multipliers'])
})

it('marks an explanation that says the answer of the question after it', () => {
  const told = text('A price of 100 goes up by 20%. 20% of 100 is 20, so the new price is 120.', 'What a Percent Change Is')
  const asks = { id: 'ask', kind: 'keypad', input: { prompt: 'A price of 100 goes up by 20%. What is the new price?', sameAs: '120', form: 'number' } } as PageDoc
  expect(answersNext([told, asks], 0, (told.input as { body: string }).body)).toMatch(/already says 120/)
  const fair = 'A jacket costs 100 dollars. The shop puts its price up by 20%, then down by 20%.'
  expect(answersNext([text(fair), asks], 0, fair)).toBeNull()
})

it('marks a first page that names something with nothing to see', () => {
  expect(namesFirst('A quadratic is an equation in which the letter x is squared. Its graph is a U-shaped curve called a parabola.')).toMatch(/Show the thing first/)
  expect(namesFirst('Take $y = x^2$. $x = 2$ gives 4, and $x = -2$ gives 4 too. That U is called a **parabola**.')).toBeNull()
  expect(namesFirst('A jacket costs 100 dollars. The shop puts its price up by 20%.')).toBeNull()
})


it('marks a reply where the number they typed does it, and not them', () => {
  expect(replyMarks('144 raises $120 by another 20%. The second step cuts 20% off $120.', 'mistakes[1]', '144')).toHaveLength(1)
  expect(replyMarks('1.00 leaves $50 unchanged.', 'choices[0]', '1.00')).toHaveLength(1)
  expect(replyMarks('You raised the price again. The second change is a cut.', 'mistakes[1]', '144')).toEqual([])
  expect(replyMarks('120 is the price after the rise.', 'mistakes[1]', '120')).toEqual([])
  expect(replyMarks('20% of 120 takes $24 off.', 'mistakes[1]', '20')).toEqual([])
})

it('keeps what stands in front of the answer there, and puts words above the question into it', () => {
  const asked = { kind: 'keypad', input: { prompt: 'A $100 jacket rises 20%. What is the price?', sameAs: '120', form: 'number' } }
  const tidied = (page: object) => (tidyPages([page]) as PageDoc[])[0]!
  const slot = (page: object) => { const { input, before } = tidied(page); return [(input as { before?: string }).before, (input as { prompt: string }).prompt, before] }
  const prompt = 'A ＄100 jacket rises 20%. What is the price?'
  for (const before of ['$', '\\$', '$$$', [{ text: '$' }]]) expect(slot({ ...asked, before })).toEqual(['\\$', prompt, undefined])
  // Gemini writes a page flat, with its fields beside "kind".
  expect(slot({ kind: 'keypad', before: '$', ...asked.input })).toEqual(['\\$', prompt, undefined])
  expect(slot({ ...asked, input: { ...asked.input, before: '$' } })).toEqual(['\\$', prompt, undefined])
  expect(slot({ ...asked, input: { ...asked.input, before: 'c =' } })).toEqual(['c =', prompt, undefined])
  expect(slot({ ...asked, before: [{ text: 'A shop puts up its prices.' }] })).toEqual([undefined, `A shop puts up its prices. ${prompt}`, undefined])
})

const worked = (say: string) => ({ id: 's', kind: 'solution', input: { prompt: 'Find $x$ when $x + (2x + 1) = 7$.', find: ['x'], solution: ['3x + 1 = 7', '3x = 6', 'x = 2'], mistakes: [{ line: '3x + 1 = 6', say }] } }) as PageDoc
const clear = 'You took 1 from the right side only. Take 1 from the left side too, and the two sides stay equal.'

it('keeps what to do with a wrong line, and asks for it where a reply has none', () => {
  const sayOf = (page: PageDoc) => (page.input as { mistakes: { say: string }[] }).mistakes[0]!.say
  const advice = 'You added 1 to both sides. Take 1 from both sides, and only $3x$ is left.'
  expect(sayOf((tidyPages([worked(advice)]) as PageDoc[])[0]!)).toBe(advice)
  for (const weak of ['Only the right side changed by 1.', 'Taking 6 from 8 moves the $-6$ the wrong way.', 'The $x$ terms add up to $2x$, and the 2 stayed behind.']) {
    expect(replyMarks(weak, 'mistakes[0]', '3x + 1 = 6', true)).toHaveLength(2)
    expect(sayOf(withReplies([worked(weak)], [{ at: 0, reply: 'mistakes[0]', say: clear }])[0]!)).toBe(clear)
  }
  expect(replyMarks('You lost the minus sign of the 2.', 'mistakes[0]', 'x = 2', true)).toHaveLength(1)
  expect(replyMarks(clear, 'mistakes[0]', '3x + 1 = 6', true)).toEqual([])
  expect(replyMarks('Restaste 1 solo a la derecha.', 'mistakes[0]', '3x + 1 = 6', true)).toEqual([])
})

it('lets Syntax speak of a line where the reply still never does', () => {
  const sum = 'Dividing 10 by 5 gives a smaller whole number. Re-check 5x = 10.'
  expect(plainReplies([worked(sum)])[0]!.input).not.toHaveProperty('mistakes')
  const both = worked(clear)
  ;(both.input as { mistakes: object[] }).mistakes.push({ line: 'x = 3', say: sum })
  expect(plainReplies([both])).toEqual([worked(clear)])
  expect(plainReplies([worked(clear), jacket(old)])).toEqual([worked(clear), jacket(old)])
})

it('marks a first page whose story has no numbers and is not in its maths', () => {
  expect(storyDropped('Suppose two phone plans charge different monthly fees and per-gigabyte rates. At the **point of intersection**, both equations are true at once.\n\n$y = 3x + 2$\n$y = x + 6$')).toMatch(/Give the story its numbers/)
  expect(storyDropped('You want to know when two phone plans cost the same. Let $x$ be gigabytes used and $y$ be total cost in dollars.\n\n$y = 2x + 10$')).toBeNull()
  expect(storyDropped('Say a plan costs 10 dollars, and 2 dollars a gigabyte.\n\n$y = 2x + 10$')).toBeNull()
  expect(storyDropped('Two lines cross here.\n\n$y = 2x + 10$')).toBeNull()
})
