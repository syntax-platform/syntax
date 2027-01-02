import { describe, expect, it } from 'vitest'
import { runCodeType } from '../src/index.js'
import { workPage } from '../src/work/index.js'

const page = (more: object) => ({
  prompt: 'Make the screen say only Thank you.', language: 'python',
  code: 'total = ___\nif total > 20:\n    print("Free delivery")\nprint("Thank you")',
  holes: [{ answer: '12', others: [{ put: '25', say: 'Free delivery came too.' }] }], ...more,
})
const codes = (input: unknown) => { const worked = workPage('run-code', input); return worked.ok ? [] : worked.problems.map(({ at, code }) => `${at} ${code}`) }

describe('a program with holes is run before it is kept', () => {
  it('takes one whose every mistake shows something else', () => {
    expect(codes(page({}))).toEqual([])
    expect(codes(runCodeType.authoring!.example)).toEqual([])
  })
  it('refuses a mistake that shows the same as the right answer', () => {
    expect(codes(page({ holes: [{ answer: '12', others: [{ put: '15', say: 'Free delivery came too.' }] }] }))).toEqual(['holes[0].others[0].put mistake-does-the-same'])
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
