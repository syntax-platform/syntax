import { describe, expect, it } from 'vitest'
import { askedTwice, certainFaults, onlyAsks, onlyPoints, toldAbove } from '../src/certain.js'
import type { CourseDoc, PageDoc } from '../src/index.js'
import { falseSum } from '../src/sums.js'
import { shownCodeProblems } from '../src/work/index.js'

const page = (kind: string, input: object, before?: object[]) => ({ id: 'p', kind, input, ...(before ? { before } : {}) }) as unknown as PageDoc
const codes = (one: PageDoc) => certainFaults(one).map(({ code, field }) => `${field} ${code}`)

describe('sums on a page', () => {
  it('works each one out again', () => {
    expect(falseSum('9 x 1.5 = 12.5')).toEqual({ sum: '9 × 1.5 = 12.5', is: '13.5' })
    expect(falseSum('First $18 + 4 = 22$, then 10% of 200 is 30.')).toMatchObject({ is: '20' })
    // A sign written against its number is still read: 3 times 4 is not lost.
    expect(falseSum('$3\\cdot4+5\\cdot(-1)=7$')).toBeNull()
    expect(falseSum('$12\\div4\\times2=6$')).toBeNull()
    expect(falseSum('$3\\cdot4+5\\cdot(-1)=8$')).toMatchObject({ is: '7' })
    for (const wrong of ['3 + 4 × 2 = 14', '1/2 + 1/3 = 2/5', '£1,200 ÷ 4 = £400', '(2 + 3) × 4 = 24', '$\\frac{1}{2} \\times \\frac{1}{6} = \\frac{1}{8}$', '40 + 5 = 46.']) expect(falseSum(wrong), wrong).not.toBeNull()
  })

  it('reads numbers written with a decimal comma', () => {
    for (const fine of ['970 / 100 = 9,7 y 9,7 × 2 = 19,4.', '1.020 + 20 = 1.040', '1.000 ÷ 100 = 10', '0,125 × 8 = 1', '$9{,}7 \\times 2 = 19{,}4$', '1.500 × 2 = 3.000']) expect(falseSum(fine), fine).toBeNull()
    expect(falseSum('9,7 × 2 = 18,4')).toEqual({ sum: '9.7 × 2 = 18.4', is: '19.4' })
    for (const wrong of ['1.000 + 20 = 1.200', '£1,200 ÷ 4 = £400', '1,000 + 20 = 1,200']) expect(falseSum(wrong), wrong).not.toBeNull()
  })

  it('leaves alone what is true, rounded, said to be wrong, or not only a sum', () => {
    for (const fine of [
      '9 x 1.5 = 13.5', '10% of 200 = 20', '2 ÷ 3 = 0.67', '1/3 = 33%', '7 ÷ 2 = 3 remainder 1', '2x + 3 = 7', 'x = 4 + 1', '10 + 4 = 2 on a clock', '10 o\'clock + 4 hours = 2 o\'clock',
      'Leo says 3 + 4 = 8.', '3 + 4 is not 8', '`x == 3 + 4`', 'A chance of 4 is 1/6', '5 − 3 = 2, and 2 × 4 = 8', '2^3 = 8', '1 + 1 = 10 in binary', 'Six 10%s: 6 × 20 = 120', '1.5V + 1.5V = 3V', 'total = 3 + 4', '3 + 4 = 7 + 1 more',
    ]) expect(falseSum(fine), fine).toBeNull()
  })
})

describe('onlyAsks', () => {
  it('finds a reply that leaves the learner not knowing what went wrong', () => {
    for (const asks of ['Can both happen?', 'Is no the same as yes? Then what happens to the indented line?', 'If Dan is 1st, is there room for Fay?', '¿Pueden pasar las dos?', 'Is it 1.5 A?', 'Do quotes show on the `screen`?']) expect(onlyAsks(asks), asks).toBe(true)
  })
  it('lets one through that says something first, in any words', () => {
    for (const says of ['You counted the 5 too. Is 5 less than 5?', 'This asks, but where does the typed word go?', 'It can, but how far is 40 from that?', 'The wire reaches the bulb — but where does the path go?', 'Contaste también el 5. ¿Es 5 menor que 5?', 'Ese es el precio, ¿y la propina?', 'Look at the last line.', '']) expect(onlyAsks(says), says).toBe(false)
  })
})

it('knows a reply that only points from one that says what went wrong', () => {
  for (const points of ['Compare its grams with its cm³.', 'Read the first clue again. Can it be 1st?', 'Can both happen?']) expect(onlyPoints(points), points).toBe(true)
  for (const says of ['You halved it. Look at the 60.', 'Count the first seat too.', 'It can, but how far is 40 from that?', 'Look at the sign: it said 20.']) expect(onlyPoints(says), says).toBe(false)
})

describe('certainFaults', () => {
  it('knows that a percentage is not divided by 100 twice, and that bold letters are no code', () => {
    const says = (why: string) => certainFaults({ id: 'p', kind: 'keypad', input: { prompt: 'What is it?', why } } as unknown as PageDoc).map(({ code }) => code)
    expect(says('$60\\% \\div 100 = 0.6$')).toEqual(['false-sum'])
    expect(says('35% ÷ 100 = 0.35.')).toEqual(['false-sum'])
    expect(says('35 ÷ 100 = 0.35, so 35% = 0.35.')).toEqual([])
    const shows = (code: string) => certainFaults({ id: 'c', kind: 'choose-one', before: [{ figure: { type: 'code', language: 'python', code } }], input: { prompt: 'Which works?' } } as unknown as PageDoc).map(({ code }) => code)
    expect(shows('**Way 1**\nprint("a")')).toEqual(['not-code'])
    expect(shows('print(2 ** 3)')).toEqual([])
    expect(codes(page('match-pairs', { prompt: 'Match them.', pairs: [{ id: 'a', left: 'P = 0.8, tries = 25', right: 'P = 0.8, tries = 25 = 20... no wait' }] }))).toEqual(['prompt thinking-aloud'])
  })

  it('finds a false sum in what the page says, never in the scene or the question', () => {
    expect(codes(page('choose-one', { prompt: 'Mia writes 9 + 1 = 11. Is she right?', why: '9 + 1 = 11.', choices: [] }, [{ text: '2 + 2 = 5' }]))).toEqual(['why false-sum'])
  })

  it('finds a reply that names a mistake which gives another answer', () => {
    const pad = (prompt: string, entry: string, say: string) => codes(page('keypad', { prompt, sameAs: '1', mistakes: [{ entry, say }] }))
    expect(pad('A battery gives 9 volts. There are 1.5 of them.', '13.5', 'That adds. Which is it?')).toEqual(['mistakes[0].say wrong-reply'])
    // A rounded entry is that sum.
    expect(pad('4 V across 12 ohms.', '0.33', 'That is 4 ÷ 12. Which goes on top?')).toEqual([])
    // The 8 is worked out, 108 - 100, and that 108 - 50 is 58 too is only chance.
    expect(pad("Your basket's price index was 100 last year and is 108 this year. It cost 50 dollars last year.", '58', 'You added 8 dollars. The rise is 8 percent of 50.')).toEqual([])
    // Three numbers together, and a percentage taken as added to 100, are things people do.
    expect(pad('Costs are 60% steel, 25% labour and 15% other. Steel is up 4%, labour up 6% and other up 2%.', '12', 'You added the rises. Each one applies only to its own share.')).toEqual([])
    expect(pad('A clamp costs £100: materials £60, labour £40. Materials are up 10% and labour up 5%. It sells for £125.', '115', 'You added the two percentages to 100. Each applies only to its own line.')).toEqual([])
    expect(pad('How many 10%s are in 35%?', '3', 'That looks like 3% + 5%. Look again.')).toEqual(['mistakes[0].say wrong-reply'])
    expect(pad('12 boxes with 18 pencils in each. How many?', '30', 'That adds the boxes and the pencils.')).toEqual([])
    expect(pad('12 boxes with 18 pencils in each. How many?', '31', 'That adds, with a slip.')).toEqual([])
    const till = (entry: string, say: string) => pad('A TV costs £120. The shop takes 25% off. What do you pay?', entry, say)
    expect(till('95', 'That takes 5 off. 25% of 120 is more than that.')).toEqual(['mistakes[0].say wrong-reply'])
    for (const [entry, say] of [['95', 'You took 25 off, not 25% of 120.'], ['115', 'That takes 5 off.'], ['60', 'That takes 50% off.'], ['30', 'That takes 90 away.']] as const) expect(till(entry, say), say).toEqual([])
  })

  it('finds an answer that stands above its question, and nothing that only looks like one', () => {
    const above = (text: string, prompt = 'What is one tenth of 250?') => toldAbove(page('keypad', { prompt, sameAs: '25' }, [{ text }]))
    expect(above('Divide by 10: $250 \\div 10 = 25$')).toBe(true)
    for (const [text, prompt] of [['A TV costs £250.'], ['`price = 25`'], ['250 ÷ 10 = 25.5'], ['250 ÷ 10 = 25', "Alex's answer is 25. What is the right one?"]] as const) expect(above(text, prompt), text).toBe(false)
    const pick = (text: string) => toldAbove(page('choose-one', { prompt: 'Which water?', answer: 'a', choices: [{ id: 'a', label: 'Warm on your wrist' }, { id: 'b', label: 'Too hot to touch' }] }, [{ text }]))
    expect(pick('Water that is warm on your wrist is safe.')).toBe(true)
    expect(pick('Some is warm on your wrist, some too hot to touch.')).toBe(false)
    expect(above('', 'Divide by 10: $250 \\div 10 = 25$. What is one tenth of 250?')).toBe(true)
  })

  it('finds a program that cannot start, unless that is what the page is about', () => {
    const shows = (code: string, answer = 'Hi, once') => codes(page('choose-one', { prompt: 'What does the screen show?', answer: 'a', choices: [{ id: 'a', label: answer }] }, [{ figure: { type: 'code', language: 'python', code } }]))
    expect(shows('for i in range(3):\nprint("Hi")')).toEqual(['before python-error'])
    expect(shows('for i in range(3):\nprint("Hi")', 'An IndentationError')).toEqual([])
    for (const code of ['for i in range(3):\n    # say it\n    print("Hi")\nprint("Done")', 'if x > 3: print("Hi")\nprint("Done")', 'for i in range(3):', 'if a:\n  b = 1\nelse:\n  b = 2']) expect(shows(code), code).toEqual([])
    // An order is read as it stands when it is right, and gaps with their answers in them.
    const order = (...labels: string[]) => codes(page('put-in-order', { prompt: 'Build it.', items: labels.map((label, n) => ({ id: `${n}`, label })) }))
    expect(order('`for i in range(2):`', '`print("Hi")`')).toEqual(['items python-error'])
    expect(order('`for i in range(2):`', '`    print("Hi")`', '`print("Done")`')).toEqual([])
    expect(order('Wait for this:', 'Then go.')).toEqual([])
    const gaps = (text: string) => codes(page('fill-gaps', { prompt: 'Finish it.', language: 'python', text, answers: ['for', 'in'] }))
    expect(gaps('___ i ___ range(4):\nprint(i)')).toEqual(['text python-error'])
    expect(gaps('___ i ___ range(4):\n    print(i)')).toEqual([])
  })

  it('finds the writer thinking aloud, not the ordinary words', () => {
    const why = (said: string) => codes(page('choose-one', { prompt: 'Who?', why: said, choices: [] }))
    expect(why('D is earliest 4th. Wait, A is 1st.')).toEqual(['why thinking-aloud'])
    expect(why('The options are 2 and 3. Actually both fit.')).toEqual(['why thinking-aloud'])
    expect(why('Bo can be any of 1 to 5 except 1... actually both cover all five.')).toEqual(['why thinking-aloud'])
    expect(why('Wait for the light. It actually turns green after a wait of 12 seconds.')).toEqual([])
  })

  it('knows which line Python cannot read at all', () => {
    const says = (code: string, why = 'Python looks for a name and stops with a NameError.') => codes(page('choose-one', { prompt: 'What happens?', why, choices: [] }, [{ figure: { type: 'code', language: 'python', code } }]))
    expect(says('print(Hello!)')).toEqual(['why python-error'])
    expect(says('print(good morning)')).toEqual(['why python-error'])
    for (const code of ['print(hello)', 'print(not ready)', 'print("good morning")', 'print(a, b)']) expect(says(code), code).toEqual([])
    expect(says('print(Hello!)', 'A SyntaxError. With `print(Hello)` it would be a NameError.')).toEqual([])
  })
})

it('knows a question that was just asked', () => {
  const pad = (prompt: string, sameAs: string, text: string) => page('keypad', { prompt, sameAs }, [{ text }])
  const first = pad('Find 47% of £200.', '94', '10% of £200 = £20\n1% of £200 = £2')
  // One thing changed each time is how an idea is found out. The fourth in a row is a drill (offered.test.ts).
  expect(askedTwice(first, pad('Find 63% of £500.', '315', '10% of £500 = £50\n1% of £500 = £5'))).toBe(false)
  expect(askedTwice(first, pad('94 is 47% of what number?', '200', '10% of £200 = £20\n1% of £200 = £2'))).toBe(false)
  expect(askedTwice(page('keypad', { prompt: 'What is 7 - 4?', sameAs: '3' }), page('keypad', { prompt: 'What is 4 - 7?', sameAs: '-3' }))).toBe(false)
  const bag = (coins: string, prompt: string) => pad(prompt, '8', `A bag has ${coins} coins.`)
  expect(askedTwice(bag('2 gold and 6 silver', 'How many coins are in the bag?'), bag('2 gold coins and 6 silver', 'How many coins are in the bag altogether?'))).toBe(true)
  // One sign changed in a program is the whole question.
  const code = (line: string) => page('choose-one', { prompt: 'What does the screen show now?', answer: 'a', choices: [{ id: 'a', label: 'Free' }] }, [{ figure: { type: 'code', language: 'python', code: line } }])
  expect(askedTwice(code('if total > 20: print("Free")'), code('if total >= 20: print("Free")'))).toBe(false)
})

it('runs the program a question shows, and compares the answer with what it prints', () => {
  const course = (one: PageDoc) => ({ lessons: [{ id: 'l', name: 'L', pages: [one] }] }) as unknown as CourseDoc
  const shown = (code: string, input: object, kind = 'choose-one', language = 'javascript') => shownCodeProblems(course(page(kind, { prompt: 'What does this print?', ...input }, [{ figure: { type: 'code', language, code } }]))).map(({ code, message }) => `${code} ${message}`)
  const choices = [{ id: 'a', label: '`3`' }, { id: 'b', label: '`12`' }]
  expect(shown('console.log("1" + 2)', { answer: 'a', choices })).toEqual(['code-prints-other The answer here is "`3`". Syntax ran the code, and it prints "12".'])
  expect(shown('console.log("1" + 2)', { answer: 'b', choices })).toEqual([])
  expect(shown('let n = 0\nfor (let i = 0; i < 3; i++) n += i\nconsole.log(n)', { sameAs: '6' }, 'keypad', 'typescript')).toHaveLength(1)
  expect(shown('console.log(1)\nconsole.log(2)', { answer: 'a', choices: [{ id: 'a', label: '1, then 2' }, { id: 'b', label: '2' }] })).toEqual([])
  // No choice says what it prints, it stops, it never ends, or Syntax cannot run it: not certain, so nothing is said.
  expect(shown('console.log("5")', { answer: 'a', choices })).toEqual([])
  expect(shown('console.log(x)', { answer: 'a', choices })).toEqual([])
  expect(shown('while (true) {}', { answer: 'a', choices })).toEqual([])
  expect(shown('System.out.println("12");', { answer: 'a', choices }, 'choose-one', 'java')).toEqual([])
  expect(shown('print("1" + "2")', { answer: 'a', choices }, 'choose-one', 'python')).toHaveLength(1)
})

it('runs the program a learner builds, and holds the page to what it says about it', () => {
  const found = (kind: string, input: object, text: string) => shownCodeProblems({ lessons: [{ id: 'l', name: 'L', pages: [page(kind, input, [{ text }])] }] } as unknown as CourseDoc).map(({ at, code, message }) => `${at.split('.').at(-1)} ${code} ${message}`)
  const order = (text: string, ...lines: string[]) => found('put-in-order', { prompt: 'Show it, change it, show it again.', items: lines.map((label, n) => ({ id: `${n}`, label: `\`${label}\`` })) }, text)
  const price = ['let price = 8', 'console.log(price)', 'price = 10', 'console.log(price)']
  expect(order('The screen should show 8, then 10.', ...price)).toEqual([])
  expect(order('The screen should show 8, then 10.', ...price.slice(0, 3), 'console.log("Price changed")')).toEqual(['items code-prints-other The page says it shows "10". Syntax ran the right answer, and it prints "8\\nPrice changed".'])
  expect(order('It should not show 12.', ...price)).toEqual([])
  expect(order('The screen should show 9.', 'print(9)', 'x = 1')).toEqual([])

  const gaps = (input: object, text: string) => found('fill-gaps', { prompt: 'Choose the two values.', text: 'console.log(___ + ___)', answers: ['"6"', '3'], extra: ['6', '60'], language: 'javascript', ...input }, text)
  expect(gaps({}, 'The screen should show 63.')).toEqual(['extra refuses-what-works With `3` and `60` the code shows "63" too, and the learner is told it is wrong.'])
  expect(gaps({ extra: ['6', '30'] }, 'The screen should show 63.')).toEqual([])
  expect(gaps({ also: [['60', '3'], ['3', '60']] }, 'The screen should show 63.')).toEqual([])
  // The page does not say what comes out, so the question may ask for more than that.
  expect(gaps({}, 'Join the text and the number.')).toEqual([])
  expect(gaps({ language: 'java' }, 'The screen should show 63.')).toEqual([])
  // Its own reply says why it is not taken.
  expect(gaps({ mistakes: [{ put: '60', say: 'That adds two numbers.' }] }, 'The screen should show 63.')).toEqual([])
  expect(gaps({ language: 'python', text: 'print(___ + ___)', answers: ['6', '3'], extra: ['4', '5'] }, 'It should show 9.')).toHaveLength(1)
})

it('types the value a loop waits for first, and sees whether the right order still says the other thing', () => {
  const order = (...lines: string[]) => shownCodeProblems({ lessons: [{ id: 'l', name: 'L', pages: [page('put-in-order', { prompt: 'Put them in order.', items: lines.map((label, n) => ({ id: `${n}`, label })) })] }] } as unknown as CourseDoc).map(({ code, message }) => `${code} ${message}`)
  expect(order('code = 42', 'typed = 0', 'while typed != code:', '    typed = int(input("Code: "))', '    print("Wrong code")', 'print("Open")')).toEqual([
    'code-prints-other Syntax ran the right order and typed 42 first, the value `while typed != code:` waits for. It prints:\n    Wrong code\n    Open\nSo whoever types it at once still sees "Wrong code".',
  ])
  expect(order('code = 42', 'typed = int(input("Code: "))', 'while typed != code:', '    print("Wrong code")', '    typed = int(input("Code: "))', 'print("Open")')).toEqual([])
})

it('makes the change a page says gives an error, runs it, and holds the page to the error Python gives', () => {
  const told = (body: string) => shownCodeProblems({ lessons: [{ id: 'l', name: 'L', pages: [page('text', { body })] }] } as unknown as CourseDoc).map(({ code, message }) => `${code} ${message}`)
  const shown = '```python\nsize = 3\nprint(size == 3)\n```'
  expect(told(`${shown}\n\nUsing \`=\` instead of \`==\` in a check stops the program with a \`SyntaxError\`.`)).toEqual([
    'python-error This says SyntaxError. Syntax ran the code on this page with `=` in place of `==`, and `print(size = 3)` stops with a TypeError.',
  ])
  expect(told('```python\nsize = 3\nif size == 3:\n    print("yes")\n```\n\nUsing `=` instead of `==` in a check stops the program with a `SyntaxError`.')).toEqual([])
  expect(told(`${shown}\n\nUsing \`=\` instead of \`==\` stops it with a \`TypeError\`.`)).toEqual([])
})
