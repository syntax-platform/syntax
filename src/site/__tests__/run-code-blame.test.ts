import { expect, it } from 'vitest'
import { runCodeType, type RunCodeInput } from '@syntax-platform/course'

const input: RunCodeInput = {
  prompt: 'Count down.', language: 'python', code: 'steps = 20\nwhile steps > ___:\n    steps = steps - ___\n    print(steps)',
  mistakes: [],
  holes: [{ answer: '0', others: [{ put: '4', say: 'It stops at 4.' }] }, { answer: '4', others: [{ put: '2', say: 'It took 2 away.' }] }],
}
const { judge, retry } = runCodeType.question!

it('speaks of the mistake that is seen first, where more than one hole is wrong', () => {
  expect(judge(input, { put: ['4', '2'], first: 1 })).toEqual({ outcome: 'wrong', note: 'It took 2 away.' })
  expect(judge(input, { put: ['4', '2'] })).toEqual({ outcome: 'wrong', note: 'It stops at 4.' })
})

it('never speaks of a hole that is right, and keeps it for the next try', () => {
  expect(judge(input, { put: ['4', '4'], first: 1 })).toEqual({ outcome: 'wrong', note: 'It stops at 4.' })
  expect(retry!(input, { put: ['4', '4'], first: 1 })).toEqual({ put: [null, '4'] })
  expect(judge(input, { put: ['0', '4'] })).toEqual({ outcome: 'right' })
})
