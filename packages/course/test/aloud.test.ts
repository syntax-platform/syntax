import { describe, expect, it } from 'vitest'
import { aloud, pageAloud, pageInWords, saidOf } from '../src/aloud.js'
import { allAloud } from '../src/moments.js'
import { courseLessonTypes } from '../src/parts/index.js'

const said = (text: string) => aloud(text).map(one => saidOf(one).replace(/\n/g, ' '))

describe('what a voice says of a lesson', () => {
  it('says sums and code as a person would', () => {
    expect(said('Add $3x + 2$, then stop.')).toEqual(['Add 3 x plus 2, then stop.'])
    expect(said('The test `guess == secret` is true.')).toEqual(['The test guess is equal to secret is true.'])
    expect(said('You get $-4$.')[0]).toMatch(/^You get (minus|negative) 4\.$/)
  })
  it.each([
    ['20 + 20 + 80 = 120, and 120 ÷ 3 = 40.', '20 plus 20 plus 80 equals 120, and 120 divided by 3 equals 40.'],
    ['Half of 1/4 is 1/8, and 7/32 is less.', 'Half of one quarter is one eighth, and 7 over 32 is less.'],
    ['It pulls back 2 N for every cm.', 'It pulls back 2 newtons for every centimetre.'],
    ['It is 30° at 35% over 16 cm².', 'It is 30 degrees at 35 percent over 16 square centimetres.'],
    ['Put -3 under 5*3 in a class of N.', 'Put minus 3 under 5 times 3 in a class of N.'],
    ['Five cm (2,000 m) - and no more.', 'Five centimetres, 2,000 metres, \u2014 and no more.'],
    ['The cable is shut (1).', 'The cable is shut, 1.'],
    ['Half a turn round (0, 0) keeps the (x, y) point.', 'Half a turn round 0, 0 keeps the x, y point.'],
    ['Cover 4 square cm with a whole number of 7s.', 'Cover 4 square centimetres with a whole number of 7s.'],
    ['What is sin 30°? It is no sin.', 'What is sine of 30 degrees?', 'It is no sin.'],
    ['180° − 30° = 150°', '180 degrees minus 30 degrees equals 150 degrees'],
    ['cos²θ is √2/2, or ½.', 'cosine squared of theta is the square root of 2 over 2, or one half.'],
    ['Use `if`/`elif`/`else` and `a`+`b`.', 'Use if, el if, else and a plus b.'],
    ['sin(30°) is 0.5.', 'sine of 30 degrees is 0.5.'],
    ['At 2m + b it is 3m long.', 'At 2 m plus b it is 3 metres long.'],
    ['$y = 2(\\mark{2}) + 1$', 'y equals 2 times 2 plus 1'],
    ['`sum([2, 3, 4])` in `ores.`', 'sum of 2, 3, 4 in ores dot'],
    ['`int(input("Your guess: "))` or `print(...)`', 'int of input Your guess or print'],
    ['$\\sin(30°) = 0.5$', 'sine of 30 degrees, equals 0.5'],
    ['$1 + 5 + 6 + 8 = 20$', '1 plus 5 plus 6 plus 8, equals 20'],
    ['$3(x + 4) = 27$', '3 times, x plus 4, equals 27'],
    ['$\\frac{1}{3}x \\geq 5$', 'one third x is at least 5'],
    ['$f(2) = -4$', 'f of 2 equals minus 4'],
    ['`double(4)` adds to `total += n`.', 'double of 4 adds to total plus equals n.'],
    ['`print("a = b")` ends in `;`.', 'print a = b ends in semicolon.'],
    ['`n % 2 == 0` or `names[-1]`', 'n mod 2 is equal to 0 or names at minus 1'],
    ['Somebody typed 1234, or `0071`, for 1250 dollars.', 'Somebody typed 1 2 3 4, or 0 0 7 1, for 1250 dollars.'],
  ])('says %s', (seen, ...heard) => { expect(said(seen)).toEqual(heard) })
  it('gives weight to a bold word, and to none in a whole bold sentence', () => {
    expect(said('It is **the slope** of it.')).toEqual(['It is the *slope* of it.'])
    expect(said('**All of this sentence is bold.**')).toEqual(['All of this sentence is bold.'])
  })
  it('keeps each word as it is seen beside how it is said', () => {
    const [one] = aloud('So $x = 3$.')
    expect(one!.words.map(({ seen }) => seen)).toEqual(['So', '$x = 3$.'])
    expect(one!.words[1]!.said).toBe('x equals 3.')
  })
  it('ends a sentence where one ends', () => {
    expect(said('One is 3.5 long. Two is e.g. a number. Three!')).toHaveLength(3)
  })
  it('waits longer before a question and between ideas, and not after the last', () => {
    const rests = aloud('One is here. Two is there.\n\nIt goes on. Which is more?').map(({ rest }) => rest)
    expect(rests[0]!).toBeLessThan(rests[1]!)
    expect(rests[1]!).toBeLessThan(rests[2]!)
    expect(rests[3]).toBe(0)
  })
  it('does not read programs or tables', () => {
    expect(aloud('```python\nprint(1)\n```')).toEqual([])
    expect(said('Look:\n\n| a | b |\n| - | - |\n| 1 | 2 |')).toEqual(['Look:'])
  })
  it('records what a page can say: nothing as a question opens, and its reply to each answer', () => {
    const page = { id: 'q', kind: 'choose-one', input: { prompt: 'Which is even?', choices: [{ id: 'a', label: '2' }, { id: 'b', label: '3', hint: 'Three leaves one over.' }], answer: 'a', why: 'Two splits into two ones.' } }
    expect(pageInWords(page).map(saidOf)).toEqual(['Which\nis\neven?'])
    expect(pageAloud(page).map(saidOf)).toEqual([])
    const all = allAloud(page, courseLessonTypes())
    for (const text of ['Three\nleaves\none\nover.', 'Two\nsplits\ninto\ntwo\nones.', "That's\ncorrect.", 'Not\nyet.']) expect(all).toContain(text)
    expect(new Set(all).size).toBe(all.length)
  })
})
