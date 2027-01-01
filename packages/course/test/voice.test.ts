import { describe, expect, it } from 'vitest'
import { stumbles } from '../src/voice.js'
import { textType } from '../src/lesson-types.js'

describe('what a reader trips on', () => {
  it('finds nothing in a short, joined explanation', () => {
    expect(stumbles('Yeast eats the sugar in the dough and gives off gas. The gas cannot get out, so the dough rises.')).toEqual([])
    expect(stumbles('A 24-hour clock counts all the hours of the day, from 0 to 23. To read 17:45:\n- Take 12 away from the hours.\n- Keep the minutes, and add "pm".\n\n$17 - 12 = 5$\n\nSo it is 5:45 pm.')).toEqual([])
    expect(stumbles('A **loop** runs the same lines again.\n\n```java\nfor (int i = 0; i < 3; i++) { System.out.println("Hi!"); }\n```')).toEqual([])
  })
  it('quotes the sentence that is too long, and counts it', () => {
    const [found, ...others] = stumbles('Yeast, which is a tiny living thing that bakers have used for many years, eats the sugar in the dough and then gives off a gas that cannot get out.')
    expect(found).toMatch(/^"Yeast, which is a tiny.*\.\.\." has 30 words\. Cut it in two/)
    expect(others).toEqual([])
  })
  it('hears chopped lines, and leaves short bullets alone', () => {
    expect(stumbles('Yeast eats sugar. It makes gas. The gas is trapped. The dough rises.')).toEqual([expect.stringMatching(/^"Yeast eats sugar\. It makes gas\." is chopped up/)])
    expect(stumbles('Yeast needs three things:\n- Sugar.\n- Water.\n- Warmth.')).toEqual([])
    expect(stumbles('One coin toss is a guess. Two are a pattern.')).toEqual([expect.stringMatching(/is chopped up\. Say it in one sentence that gives the reason/)])
    expect(stumbles('For $a = 2$ and $b = 3$: So $a + b = 5$.')).toEqual([])
  })
  it('asks for an example where a method has to be seen', () => {
    const told = 'To expand $(x + 1)(x + 2)$, multiply each term in one bracket by each in the other.'
    expect(stumbles(told, 'maths')).toEqual([expect.stringMatching(/^It shows no example\. Add one small sum/)])
    expect(stumbles(told)).toEqual([])
    expect(stumbles(`${told}\n\n$(x + 1)(x + 2) = x^2 + 3x + 2$`, 'maths')).toEqual([])
    expect(stumbles('By the end you can read a graph and say where it turns.', 'maths')).toEqual([])
  })
  it('lets the case come first, and quotes a sentence in maths that has nothing to picture', () => {
    expect(stumbles('$17 - 12 = 5$\n\nSo it is 5 in the evening.', 'maths')).toEqual([])
    const claim = 'One equation with two unknowns has many solutions, where a solution makes it true.'
    expect(stumbles(`${claim}\n\n$3 + 7 = 10$`, 'maths')).toEqual([expect.stringMatching(/^"One equation with two unknowns.*" has nothing to picture/)])
    expect(stumbles(`${claim}\n\n$3 + 7 = 10$`)).toEqual([])
    expect(stumbles('A ramp rises 2 m for every 10 m along it. That steepness is its **slope**.\n\n$2 \\div 10 = 0.2$', 'maths')).toEqual([])
    expect(stumbles('Two unknowns need two equations.\n\n$3 + 7 = 10$', 'maths')).toEqual([expect.stringMatching(/has nothing to picture/)])
    expect(stumbles('$x + y = 10$ could be 3 and 7, or 6 and 4. Add $x - y = 4$, and only one pair fits both.\n\n$7 - 3 = 4$', 'maths')).toEqual([])
  })
  it('names a page that is too full, and filler', () => {
    expect(stumbles('Yeast eats the sugar in the dough and gives off gas. '.repeat(7))).toEqual([expect.stringMatching(/^It has 77 words\. Say it in about 40/)])
    expect(stumbles('A loop has a counter, here $i = 0$.\n\n```java\nint i = 0;\n```')).toEqual([expect.stringMatching(/^Code stands between \$ signs/)])
    expect(stumbles('A for loop has three parts. The start sets the counter, and the test says when to stop.')).toEqual([expect.stringMatching(/^It tells of three parts in sentences/)])
    expect(stumbles('A loop repeats.\n\n```\na\n```\n\n```\nb\n```')).toEqual(['It shows 2 examples. Keep the smallest one.'])
    expect(stumbles("Let's see. Yeast is simply a powerful helper!")).toContain('Take out "let\'s", "simply", "powerful", "!".')
  })
  it('finds nothing in the text page the AIs are shown as an example', () => {
    expect(stumbles((textType.example as { body: string }).body, 'maths')).toEqual([])
  })
})
