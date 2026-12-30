import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it } from 'vitest'
import { askedOf } from '../lesson/parts/core/asked'
import { partedQuestion, Question } from '../lesson/parts/core/Question'

const parted = (text: string) => Object.values(askedOf(text))

it('parts what is asked from what is told', () => {
  const same: [string, string, string][] = [
    ['A sundae is one flavor, one size, and one topping. There are 3 flavors, 2 sizes, and 4 toppings, and every mix is allowed.', 'Put the right tile in the space.', ''],
    ['Start with 8 cards. Keep splitting the half that holds the red card.', "Put the size of the red card's pile in order, from the start until it is alone.", ''],
    ['', 'How many teams of 3 can you pick from 5 players, if the team has no order?', 'Lines of 3 give 5 × 4 × 3 = 60, and one team can be listed in 3 × 2 × 1 = 6 orders.'],
    ['You have 400 bags.', 'How many are blue?', ''],
    ['', 'What is the total resistance with 4 bulbs in series?', '(in ohms)'],
    ['', 'Drag the lamp to the box. Leave the switch open.', ''],
  ]
  for (const [setting, ask, after] of same) expect(parted([setting, ask, after].filter(Boolean).join(' '))).toEqual([setting, ask, after])
})

it('is not taken in by a decimal, a formula, code, a quote or a short form', () => {
  expect(parted('It weighs 3.5 kg, e.g. A bag. How far does it fall in 1.5 s?')).toEqual(['It weighs 3.5 kg, e.g. A bag.', 'How far does it fall in 1.5 s?', ''])
  expect(parted('Dr. Lee pulls the spring. The rod is 5 cm. What does $F = k . X$ give?')).toEqual(['Dr. Lee pulls the spring. The rod is 5 cm.', 'What does $F = k . X$ give?', ''])
  expect(parted('What does `ok ? "Yes. No" : 1` print?')).toEqual(['', 'What does `ok ? "Yes. No" : 1` print?', ''])
  expect(parted('Leo says: "My lamp has a wire from the battery. The power can reach it, so why is it dark?" Explain it to Leo.')[1]).toBe('Explain it to Leo.')
})

it('holds in other languages', () => {
  expect(parted('Ein Zug fährt 3,5 km weit, z.B. nach Köln. Ordne die Schritte, bis der Zug am Ziel ist und alle ausgestiegen sind.')[1]).toBe('Ordne die Schritte, bis der Zug am Ziel ist und alle ausgestiegen sind.')
  expect(parted('Hay 3 sabores. ¿Cuántos helados hay?')).toEqual(['Hay 3 sabores.', '¿Cuántos helados hay?', ''])
  expect(parted('箱に赤い玉が3個あります。青い玉はいくつですか？')).toEqual(['箱に赤い玉が3個あります。', '青い玉はいくつですか？', ''])
  expect(parted('الصندوق فيه ثلاث كرات. كم كرة زرقاء؟')).toEqual(['الصندوق فيه ثلاث كرات.', 'كم كرة زرقاء؟', ''])
})

it('keeps the paragraphs somebody wrote', () => {
  expect(parted('One.\nTwo.\nPut them in order.')).toEqual(['One.\nTwo.', 'Put them in order.', ''])
  expect(parted('')).toEqual(['', '', ''])
})

it('keeps the words in the order they were written', () => {
  const clock = 'It is 10 on a 12-hour clock. You wait 4 hours. What number does the clock show?'
  expect(partedQuestion(clock)).toEqual({ told: '', ask: clock, under: '' })
  expect(partedQuestion("Which day is Amir's now?", 'Amir is not on Monday.\n\nBea has Wednesday.')).toEqual({ told: '', ask: "Amir is not on Monday. Bea has Wednesday. Which day is Amir's now?", under: '' })
  const long = 'A sundae is one flavor, one size, and one topping. There are 3 flavors, 2 sizes, and 4 toppings. The shop is open every day, and nothing on its list has run out since Monday.'
  expect(partedQuestion(`${long} How many different sundaes can you order?`, 'Every mix is allowed.')).toEqual({ told: `Every mix is allowed.\n${long}`, ask: 'How many different sundaes can you order?', under: '' })
})

it('keeps lines somebody wrote apart, unless they are few words', () => {
  const clues = 'Ana came before Ben, and Ben came before Caro.\nDev came last, right after Caro.\nNobody shared a place.'
  expect(partedQuestion('Who came second?', clues)).toEqual({ told: clues, ask: 'Who came second?', under: '' })
})

it('keeps what names a figure right over it', () => {
  expect(partedQuestion('Which row is wrong?', 'The table `orders`:')).toEqual({ told: '', ask: 'Which row is wrong?', under: 'The table `orders`:' })
})

it('keeps multiline code before a question as a formatted block', () => {
  const html = renderToStaticMarkup(createElement(Question, {
    text: 'What does this statement print?',
    before: '```java\nSystem.out.println(8 <= 8);\n```',
  }))
  expect(html).toMatch(/System\.out\.println/)
  expect(html).toContain('What does this statement print?')
  expect(html).not.toContain('java System.out.println')
})
