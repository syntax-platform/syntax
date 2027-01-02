import { describe, expect, it } from 'vitest'
import { runCodeType } from '../src/index.js'
import { workPage } from '../src/work/index.js'
import { errorSaid, sameLines, sameValue } from '../src/work/code.js'

const page = (more: object) => ({
  prompt: 'Make the screen say only Thank you.', language: 'python',
  code: 'total = ___\nif total > 20:\n    print("Free delivery")\nprint("Thank you")',
  holes: [{ answer: '12', others: [{ put: '25', say: 'Free delivery came too.' }] }], ...more,
})
const codes = (input: unknown) => { const worked = workPage('run-code', input); return worked.ok ? [] : worked.problems.map(({ at, code }) => `${at} ${code}`) }

describe('a program with holes is run before it is kept', () => {
  it('refuses a reply that names a line the program does not print with that mistake, and keeps one that names what it does', () => {
    expect(codes(page({ holes: [{ answer: '12', others: [{ put: '25', say: 'With 25 it prints Thank you only.' }] }] }))).toEqual([])
    expect(codes(page({ holes: [{ answer: '12', others: [{ put: '25', say: 'It prints Free delivery, then Thank you.' }] }] }))).toEqual([])
    expect(codes(page({ code: 'total = ___\nif total > 20:\n    print("Free delivery")\nelse:\n    print("Thank you")', holes: [{ answer: '12', others: [{ put: '25', say: 'The test is false, so it prints Thank you.' }] }] }))).toEqual(['holes[0].others[0].say reply-prints-wrong'])
    // What it does not print may be named.
    expect(codes(page({ code: 'total = ___\nif total > 20:\n    print("Free delivery")\nelse:\n    print("Thank you")', holes: [{ answer: '12', others: [{ put: '25', say: 'It never prints Thank you now.' }] }] }))).toEqual([])
  })

  it('takes one whose every mistake shows something else', () => {
    expect(codes(page({}))).toEqual([])
    expect(codes(runCodeType.authoring!.example)).toEqual([])
  })
  it('refuses a mistake that shows the same as the right answer', () => {
    expect(codes(page({ holes: [{ answer: '12', others: [{ put: '15', say: 'Free delivery came too.' }] }] }))).toEqual(['holes[0].others[0].put mistake-does-the-same'])
  })
  it('leaves out a mistake that shows the same, when the hole keeps another, and changes nothing else', () => {
    const sent = page({ holes: [{ answer: '12', others: [{ put: '15', say: 'Same.' }, { put: '25', say: 'Free delivery came too.' }] }] })
    const worked = workPage('run-code', sent)
    expect(worked.ok).toBe(true)
    const input = (worked as { input: typeof sent }).input
    expect(input.holes).toEqual([{ answer: '12', others: [{ put: '25', say: 'Free delivery came too.' }] }])
    expect([input.code, input.prompt]).toEqual([sent.code, sent.prompt])
  })

  it('refuses an answer the program stops on, and a program that prints nothing', () => {
    expect(codes(page({ holes: [{ answer: '12', others: [{ put: 'age', say: 'Free delivery came too.' }] }] }))).toEqual(['holes[0].others[0].put program-does-not-run'])
    expect(codes(page({ code: 'total = ___' }))).toEqual(['code program-does-not-run'])
  })
})

describe('a program that is read is run before it is kept', () => {
  const read = (more: object = {}) => ({ prompt: 'What does it print?', language: 'python', code: 'total = 18\ndelivery = 4\nprint(total + delivery)', ...more })
  const question = runCodeType.question!
  const say = (code: string, typed: string, mistakes: object[] = []) => {
    const made = workPage('run-code', read({ code, mistakes }))
    if (!made.ok) throw new Error(made.fixes.join(' '))
    return question.judge(made.input as never, { put: [], typed })
  }
  it('keeps what it printed as the answer', () => {
    const made = workPage('run-code', read({ worked: { prints: '99', ran: 'x' } }))
    expect(made.ok && (made.input as { worked: { prints: string } }).worked.prints).toBe('22')
  })
  it('refuses one that asks, that prints two lines, and a mistake that is what it prints', () => {
    expect(codes(read({ code: 'print(input())' }))).toEqual(['code program-asks'])
    expect(codes(read({ code: 'print(1)\nprint(2)' }))).toEqual(['code program-prints-more'])
    expect(codes(read({ mistakes: [{ entry: ' 22 ', say: 'No.' }] }))).toEqual(['mistakes[0].entry mistake-is-right'])
  })
  it('takes the same line however it is typed, and tells a slip of writing from a wrong answer', () => {
    const words = 'print("Free delivery")'
    expect(say(words, ' free  Delivery ')).toEqual({ outcome: 'right' })
    expect(say(words, '“Free delivery”')?.outcome).toBe('undecided')
    expect(say('print(3 - 7)', '\u22124')).toEqual({ outcome: 'right' })
    expect(say('print(44 / 2)', '22')).toMatchObject({ outcome: 'undecided', note: expect.stringContaining('decimal point') })
    expect(say('print(22)', '22.0')?.outcome).toBe('undecided')
    expect(say('print(22)', '18', [{ entry: '18', say: 'Delivery is missing.' }])).toEqual({ outcome: 'wrong', note: 'Delivery is missing.' })
    expect(say('print(22)', '2')?.outcome).toBe('wrong')
  })
  it('counts the same wrong answer once', () => {
    const made = workPage('run-code', read()) as { input: never }
    const again = question.retry!(made.input, { put: [], typed: '18' })
    expect(question.judge(made.input, again)?.outcome).toBe('undecided')
    expect(question.judge(made.input, question.reveal!(made.input, again))).toEqual({ outcome: 'right' })
  })
})

describe('a test that writes the solution\'s own value another way', () => {
  const write = (gives: unknown, solution = 'def score():\n    return 79') => ({ prompt: 'Make `score()` give 79.', language: 'python', code: 'def score():\n    return 0', solution, tests: [{ run: 'score()', gives }] })
  const worked = (gives: unknown, solution?: string) => workPage('write-code', write(gives, solution))
  it('takes the solution\'s own value and type, and changes nothing else', () => {
    const one = worked('79')
    expect(one.ok).toBe(true)
    const input = (one as { input: ReturnType<typeof write> }).input
    expect(input.tests).toEqual([{ run: 'score()', gives: 79 }])
    expect([input.code, input.solution, input.prompt]).toEqual([write(0).code, write(0).solution, write(0).prompt])
    expect((worked('"\\"3\\""', 'def score():\n    return "3"') as { input: { tests: unknown } }).input.tests).toEqual([{ run: 'score()', gives: '3' }])
    expect((worked('True', 'def score():\n    return True') as { input: { tests: unknown } }).input.tests).toEqual([{ run: 'score()', gives: true }])
  })
  it('never mends a value that is not the same: 3.0 for 3, or another space', () => {
    expect(worked(79.5).ok).toBe(false)
    expect(worked('79 ').ok).toBe(false)
    expect(sameValue(3, '3.0', 'number')).toBeUndefined()
    expect(sameValue('Hi', 'hi', 'string')).toBeUndefined()
    const refused = worked(80)
    expect(refused.ok ? '' : refused.problems[0]!.message).toMatch(/^In tests\[0\], `score\(\)` gives `79` \(number\) with the solution, and the test expects 80\./)
  })
})

describe('printed lines written with a typed \\n', () => {
  const write = (prints: string) => ({ prompt: 'Print both lines.', language: 'python', code: 'print("Lost")', solution: 'print("Lost")\nprint("Desk 2")', tests: [{ prints }] })
  it('become the lines the solution prints, and nothing else changes', () => {
    const sent = write('Lost\\nDesk 2')
    const worked = workPage('write-code', sent)
    expect(worked.ok).toBe(true)
    const input = (worked as { input: typeof sent }).input
    expect(input.tests).toEqual([{ prints: 'Lost\nDesk 2' }])
    expect([input.code, input.solution, input.prompt]).toEqual([sent.code, sent.solution, sent.prompt])
  })
  it('are never mended when the lines differ once \\n is a new line', () => {
    expect(workPage('write-code', write('Lost\\nDesk 3')).ok).toBe(false)
    expect(sameLines('Lost\\nDesk 2', 'Lost Desk 2')).toBeUndefined()
    expect(sameLines('Lost\nDesk 2', 'Lost\nDesk 2')).toBeUndefined()
  })
})

describe('what a refused program says', () => {
  const message = (worked: ReturnType<typeof workPage>) => (worked.ok ? '' : worked.problems[0]!.message)
  it('names an error in full, never by its key alone', () => {
    expect(errorSaid({ name: 'KeyError', message: "'dan'" })).toBe("KeyError: 'dan'")
    expect(errorSaid({ name: 'TimeLimit', message: 'The program ran too long.' })).toBe('The program ran too long.')
    const sent = page({ code: 'scores = {"Maya": 88}\nprint(scores[___])', holes: [{ answer: '"Maya"', others: [{ put: '"Dan"', say: 'Dan is not in it.' }] }] })
    expect(message(workPage('run-code', sent))).toMatch(/^With `"Dan"` the program stops with KeyError: '?Dan'?\.$/)
  })
  it('shows what the solution printed and what the test expects, line by line', () => {
    const sent = { prompt: 'Print both lines.', language: 'python', code: 'print("Lost")', solution: 'print("Lost")\nprint("Desk 2")', tests: [{ prints: 'Lost\nDesk 3' }] }
    expect(message(workPage('write-code', sent))).toBe('In tests[0], the solution prints:\n    Lost\n    Desk 2\nand the test expects:\n    Lost\n    Desk 3')
  })
  it('keeps the mend of one test when another still fails, and names only the one that fails', () => {
    const sent = { prompt: 'Make `score()` give 79.', language: 'python', code: 'def score():\n    return 0', solution: 'def score():\n    return 79', tests: [{ run: 'score()', gives: '79' }, { run: 'score()', gives: 80 }] }
    const said = message(workPage('write-code', sent))
    expect(said).toMatch(/^In tests\[1\], `score\(\)` gives `79` \(number\) with the solution, and the test expects 80\./)
    expect(said).not.toContain('tests[0]')
  })
})
