import { describe, expect, it } from 'vitest'
import { runCodeKind } from '../src/index.js'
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
    expect(codes(runCodeKind.example)).toEqual([])
  })
  it('refuses a mistake that shows the same as the right answer', () => {
    expect(codes(page({ holes: [{ answer: '12', others: [{ put: '15', say: 'Free delivery came too.' }] }] }))).toEqual(['holes[0].others[0].put mistake-does-the-same'])
  })
  it('refuses an answer the program stops on, and a program that prints nothing', () => {
    expect(codes(page({ holes: [{ answer: '12', others: [{ put: 'age', say: 'Free delivery came too.' }] }] }))).toEqual(['holes[0].others[0].put program-does-not-run'])
    expect(codes(page({ code: 'total = ___' }))).toEqual(['code program-does-not-run'])
  })
})
