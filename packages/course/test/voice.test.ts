import { describe, expect, it } from 'vitest'
import { stumbles } from '../src/voice.js'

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
    expect(stumbles('Yeast eats sugar. It makes gas. The gas is trapped. The dough rises.')).toEqual([expect.stringMatching(/^"Yeast eats sugar\. It makes gas\. The gas is trapped\." is chopped up/)])
    expect(stumbles('Yeast needs three things:\n- Sugar.\n- Water.\n- Warmth.')).toEqual([])
  })
  it('names an example that comes first, a page that is too full, and filler', () => {
    expect(stumbles('$17 - 12 = 5$\n\nSo it is 5 in the evening.')).toEqual([expect.stringMatching(/^It opens with the example/)])
    expect(stumbles('Yeast eats the sugar in the dough and gives off gas. '.repeat(7))).toEqual([expect.stringMatching(/^It has 77 words\. Say it in about 40/)])
    expect(stumbles('A loop has a counter, here $i = 0$.\n\n```java\nint i = 0;\n```')).toEqual([expect.stringMatching(/^Code stands between \$ signs/)])
    expect(stumbles("Let's see. Yeast is simply a powerful helper!")).toContain('Take out "let\'s", "simply", "powerful", "!".')
  })
})
