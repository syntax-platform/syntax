import { describe, expect, it } from 'vitest'
import { GATES, gateGives, logicGatesInput, logicGatesType, signalsOf, type LogicGatesInput } from '../src/lesson-types/logic-gates.js'

const q = logicGatesType.question!
const page = (more: object = {}) => logicGatesInput.parse({ ...logicGatesType.example, ...more }) as LogicGatesInput
const note = (input: LogicGatesInput, answer: string[]) => { const verdict = q.judge(input, answer)!; return verdict.outcome === 'wrong' ? verdict.note : verdict.outcome }

describe('logic gates', () => {
  it('does what each gate does', () => {
    const table = Object.fromEntries(GATES.map(gate => [gate, ([[0, 0], [0, 1], [1, 0], [1, 1]] as const).map(into => gateGives(gate, gate === 'NOT' ? [into[0]] : into)).join('')]))
    expect(table).toEqual({ AND: '0001', OR: '0111', NOT: '1100', NAND: '1110', NOR: '1000', XOR: '0110' })
  })

  it('works out what comes out', () => {
    expect(signalsOf(page(), [null])).toEqual({ A: 1, B: 0, C: 1, first: 0, last: 1 })
    expect(q.reveal!(page(), [null])).toEqual(['1:1'])
    expect(note(page(), ['1:1'])).toBe('right')
    expect(note(page(), ['1:0'])).toBe('The last gate gets 1 and 0, and an OR gate gives 1 when at least one is 1.')
  })

  it('counts every answer that works', () => {
    const inputs = page({ inputs: [{ name: 'A', is: '?' }, { name: 'B', is: '?' }, { name: 'C', is: 0 }], outputs: [{ from: 'last', is: 1 }] })
    expect(note(inputs, ['1:1', '2:1'])).toBe('right')
    expect(note(inputs, ['1:1', '2:0'])).toBe('The last gate gets 0 twice, and an OR gate gives 1 when at least one is 1.')
    const gates = page({ gates: [{ name: 'first', is: 'AND', of: ['A', 'B'] }, { name: 'last', is: '?', of: ['first', 'C'] }], outputs: [{ from: 'last', is: 1 }] })
    expect([note(gates, ['1:OR']), note(gates, ['1:XOR'])]).toEqual(['right', 'right'])
    expect(note(gates, ['1:AND'])).toBe('The last gate gets 1 and 0, and an AND gate gives 1 only when both are 1.')
  })

  it('lets the same gate stand in two places', () => {
    const two = page({ inputs: [{ name: 'A', is: 1 }, { name: 'B', is: 1 }, { name: 'C', is: 1 }], gates: [{ name: 'first', is: '?', of: ['A', 'B'] }, { name: 'last', is: '?', of: ['first', 'C'] }], outputs: [{ from: 'last', is: 1 }] })
    expect(q.valid(two, ['1:AND', '2:AND'])).toBe(true)
    expect(q.valid(two, ['2:AND', null])).toBe(false)
  })
})
