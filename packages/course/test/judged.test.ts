import { expect, it } from 'vitest'
import { craftProblems, type PageDoc } from '../src/index.js'
import { judgedIn } from '../src/judged.js'
import { courseLessonTypes } from '../src/parts/index.js'

it('hears a guess about the learner, and lets the same words through in a plain sense', () => {
  for (const said of ['You know this already. Add them up.', 'You already know how a loop runs.', 'As you know, it turns.', 'This one is easy.', 'You can easily see it.', 'Simply add 2.', 'Just add the next number.', 'You just need the slope.', "It's simple.", 'Now it is a simple sum.', 'Remember, the sign flips.', 'Of course it goes round again.', 'As always, start at the top.', 'Add 2. Just add it.']) expect(judgedIn(said), said).toBeTruthy()
  for (const said of ['Look at the line you just drew.', 'The point sits just above 3.', 'Find the simple interest for a year.', 'How do you know it stops?', 'The name will remember this number.', 'You know two sides and one angle.', 'You already added the 3.', 'Copper is easy to bend.', 'Current passes easily through copper.', 'Remember to close the bracket.', 'Remember that distance counts twice.', 'An easy crop to grow fed the army.', 'In a simple circuit the lamp glows.', 'By the end you can do that on a graph.', 'It prints `of course`.', 'Just one line crosses it.']) expect(judgedIn(said), said).toBeUndefined()
})

it('is a fault of the page wherever it speaks: in its words, its question, its help and its replies', () => {
  const page: PageDoc = { id: 'q', kind: 'choose-one', before: [{ text: 'This is easy.' }], help: { step: 'Simply count.' },
    input: { prompt: 'As you know, it grows. By how much?', choices: [{ id: 'a', label: '2' }, { id: 'b', label: '3', hint: 'Just count again.' }], answer: 'a', why: 'Of course it is 2.' } }
  const found = craftProblems({ lessons: [{ id: 'l', name: 'L', pages: [page] }] }, courseLessonTypes()).filter(({ code }) => code === 'judges-learner')
  expect(found.map(({ at }) => at.replace('lessons[0].pages[0].', ''))).toEqual(['before[0].text', 'input.prompt', 'input.why', 'input.choices[1].hint', 'help.step'])
})
