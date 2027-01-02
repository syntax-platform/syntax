import { describe, expect, it } from 'vitest'
import { givenShown, storyOf } from './facts'

describe('a story of numbers', () => {
  it('is one fact at a time, with what each letter stands for', () => {
    expect(storyOf('A school play sold 120 tickets and took in 760 dollars. An adult ticket costs 9.50 dollars. Let $a$ be the number of adult tickets and $s$ the number of student tickets. Find $a$ and $s$.')).toEqual({
      facts: [{ say: 'A school play sold **120** tickets and took in **760** dollars.' }, { say: 'An adult ticket costs **9.50** dollars.' }, { letter: 'a', means: 'the number of adult tickets' }, { letter: 's', means: 'the number of student tickets' }],
      ask: 'Find $a$ and $s$.', after: '',
    })
  })
  it('keeps what is said after the question after it', () => {
    expect(storyOf('A ladder 5 metres long leans on a wall and makes an angle of 72° with the ground. How high up the wall, $h$, does it reach? Round to one decimal place.')).toEqual({
      facts: [{ say: 'A ladder **5** metres long leans on a wall and makes an angle of **72°** with the ground.' }], ask: 'How high up the wall, $h$, does it reach?', after: 'Round to one decimal place.',
    })
  })
  it('leaves maths and what the author made bold alone, and a sentence about a letter that says more', () => {
    expect(storyOf('The line $y = 2x + 1$ meets a **second line** at a point 3 to the right of the axis, which is where both are true at once. Let $n$ be a number so that $n > 2$. Find the point where they meet.')!.facts).toEqual([
      { say: 'The line $y = 2x + 1$ meets a **second line** at a point **3** to the right of the axis, which is where both are true at once.' }, { say: 'Let $n$ be a number so that $n > 2$.' },
    ])
  })
  it('leaves the comma after an amount to the sentence', () => {
    expect(storyOf('Of the \\$6000, some earns 4%, and \\$12,500, or more, earns 5%. How much is at each rate?')!.facts).toEqual([{ say: 'Of the **\\$6000**, some earns **4%**, and **\\$12,500**, or more, earns **5%**.' }])
  })
  it('leaves to the graph where its points are, and nothing else', () => {
    const corners = 'A triangle has corners $A(-4, 1)$, $B(2, 5)$ and $C(4, -2)$.'
    expect(storyOf(`${corners} What is the equation of the median from $C$?`, true)).toMatchObject({ facts: [], drawn: corners, ask: 'What is the equation of the median from $C$?' })
    expect(storyOf('A hospital stands at $H(3, 4)$. How far is it from $P(0, 0)$?', true)!.facts).toHaveLength(1)
    expect(storyOf(`${corners} What is it?`)!.facts).toHaveLength(1)
  })
  it('is nothing for a question by itself', () => { expect(storyOf('Solve the system by substitution.')).toBeNull() })
  it('takes two prices in a sentence for numbers, and not for the two ends of some maths', () => {
    expect(storyOf('At the pool, 4 children pay \\$25 and 2 children pay \\$16. What does one child pay?')!.facts).toEqual([{ say: 'At the pool, **4** children pay **\\$25** and **2** children pay **\\$16**.' }])
  })
})

it('shows equations the learner has to write only once the page is over', () => {
  const input = { prompt: 'Find $x$.', given: ['x + 2 = 5'], find: ['x'], solution: ['x = 5 - 2', 'x = 3'], why: 'It fits.' }
  expect([givenShown(input, false), givenShown({ ...input, hideGiven: true }, false), givenShown({ ...input, hideGiven: true }, true)].map(rows => rows.length)).toEqual([1, 0, 1])
})
