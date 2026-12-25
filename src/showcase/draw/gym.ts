// "Which Gym Is Cheaper?" whole, as the bench plays it: the lesson every AI is shown for maths, and three pages more.
import { withPicturesLike } from '@syntax-platform/course'
import { EXAMPLE_LESSONS } from '../../../packages/course/src/example-lessons'

type Page = { kind: string; input: Record<string, unknown>; before?: Record<string, unknown>[] }
const whole = (pages: object[]) => {
  const made = withPicturesLike(pages)
  if ('fix' in made) throw new Error(made.fix)
  return made.pages as Page[]
}
const drawing = (picture: object) => [{ type: 'drawing', ...picture }]

const [three, bill, price, one, scale, phone] = whole(EXAMPLE_LESSONS.maths.pages)
const MORE = {
  ten: { kind: 'keypad', before: drawing({ like: 0, says: 'The same gym, now with 10 tickets.', values: { n: 10 } }), input: {
      prompt: 'And for 10 visits?', sameAs: '10 \\times 5 + 20', form: 'number',
      mistakes: [
        { entry: '50', say: 'That pays for the 10 visits and leaves out joining.' },
        { entry: '250', say: 'That pays the 20 at every visit. The board says you join once.' },
      ],
      whyRight: 'Ten visits, and you still join once.\n5 × 10 + 20 = 70' } },
  same: { kind: 'take-hold', input: {
      prompt: 'Stop where both gyms cost the same.',
      picture: { like: 4, says: 'Two bars show what each gym costs. At 1 visit Hill Gym costs 25 and Lake Gym 10. The number of visits can be changed, from 0 to 8.',
        values: { n: { from: 0, to: 8, start: 1, name: 'Visits' } },
        draw: { 1: null, 2: null, 3: null, 4: { type: 'bars', bars: [{ name: 'Hill Gym', value: '20 + 5 * n', color: 'blue' }, { name: 'Lake Gym', value: '10 * n', color: 'pink' }] }, 5: { type: 'row', of: 'ticket', count: 'n', across: 8, hold: 'n', color: 'ink', name: 'Visits' } } },
      goal: '20 + 5 * n = 10 * n',
      wrong: [
        { if: 'n < 4', say: 'Hill Gym still costs more here. The visits have not made up for the 20 yet.' },
        { say: 'Lake Gym costs more here. The two bars were level before this.' },
      ],
      why: 'Each visit at Hill Gym wins back 5 of the 20 you paid to join.\n20 ÷ 5 = 4' } },
  again: { kind: 'keypad', before: drawing({ says: 'A scale in balance. On the left eight blocks of x. On the right three blocks of x, and one block of 30.', values: { x: 'if(checked, answer, 6)' }, draw: [
      { type: 'balance', left: [{ type: 'row', count: 8, across: 4, says: 'x', worth: 'x', color: 'pink' }], right: [{ type: 'row', count: 3, says: 'x', worth: 'x', color: 'blue' }, { type: 'row', count: 1, says: '30', worth: 30, color: 'blue' }] },
      { type: 'sum', says: '8x = 3x + 30', when: 'not checked' },
      { type: 'sum', says: "{8 * x} {if(level, '=', if(x > 6, '>', '<'))} {3 * x} + 30", when: 'checked' },
    ] }), input: {
      prompt: 'What is one x worth?', sameAs: '30 \\div (8 - 3)', form: 'number',
      mistakes: [
        { entry: '10', say: 'That shares the 30 among the 3 x beside it. There are 8 x on the left too.' },
        { entry: '30', say: 'That is what five x blocks are worth together.' },
        { entry: '30/11', say: 'You added the three x on the right to the eight. Take three from both sides instead.' },
        { entry: '30/8', say: 'You shared 30 among all eight x. Three of them stand against the three on the right.' },
      ],
      whyRight: '3x came off both sides, so 5x = 30.\n30 ÷ 5 = 6' } },
}
const PAGES = { three, ten: MORE.ten, bill, price, one, same: MORE.same, scale, again: MORE.again, phone }

export const GYM = {
  id: 'gym',
  name: EXAMPLE_LESSONS.maths.name,
  pages: whole(Object.values(PAGES) as Page[]).map(({ kind, input, before }, i) => ({ id: Object.keys(PAGES)[i]!, kind, input, ...(before ? { before: before.map(figure => ({ figure })) } : {}) })),
}
