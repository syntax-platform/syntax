import { describe, expect, it } from 'vitest'
import type { LogicGatesInput } from '@syntax-platform/course'
import { wiringOf, type Box } from './wiring'

const gate = (name: string, is: 'AND' | 'OR' | 'NOT' | 'XOR', ...of: string[]) => ({ name, is, of })
const inputs = (n: number) => [...'ABCDE'.slice(0, n)].map(name => ({ name, is: 1 as const }))
const CIRCUITS: Record<string, Omit<LogicGatesInput, 'prompt'>> = {
  'one gate': { inputs: inputs(2), gates: [gate('a', 'AND', 'A', 'B')], outputs: [{ from: 'a', is: '?' }] },
  'an input that goes past a gate': { inputs: inputs(3), gates: [gate('a', 'AND', 'A', 'B'), gate('b', 'OR', 'a', 'C')], outputs: [{ from: 'b', is: '?' }] },
  'one adder': { inputs: inputs(3), gates: [gate('a', 'XOR', 'A', 'B'), gate('b', 'AND', 'A', 'B'), gate('c', 'XOR', 'a', 'C'), gate('d', 'AND', 'a', 'C'), gate('e', 'OR', 'b', 'd')], outputs: [{ from: 'c', is: '?' }, { from: 'e', is: '?' }] },
  'five inputs, four outputs': { inputs: inputs(5), gates: [gate('a', 'AND', 'A', 'B'), gate('b', 'OR', 'C', 'D'), gate('c', 'NOT', 'E'), gate('d', 'AND', 'a', 'b'), gate('e', 'OR', 'b', 'c'), gate('f', 'XOR', 'd', 'e')], outputs: [{ from: 'a', is: '?' }, { from: 'f', is: '?' }, { from: 'e', is: '?' }, { from: 'c', is: '?' }] },
}
const phone = { width: 311, bit: 36, asked: 45, gate: [78, 51], between: 19.5, apart: 19.5 } as const
const apart = (a: Box, b: Box) => Math.abs(a.x - b.x) >= (a.w + b.w) / 2 || Math.abs(a.y - b.y) >= (a.h + b.h) / 2

describe('where a circuit stands', () => {
  it.each(Object.entries(CIRCUITS))('%s: nothing lies on anything, and all of it is on the card', (_, q) => {
    const { width, height, inputs, gates, outputs } = wiringOf({ prompt: '', ...q }, phone)
    const all: Box[] = [...inputs, ...gates, ...outputs]
    all.forEach((a, i) => all.slice(i + 1).forEach(b => expect(apart(a, b), JSON.stringify([a, b])).toBe(true)))
    for (const { x, y, w, h } of all) {
      expect(x - w / 2).toBeGreaterThanOrEqual(-0.5)
      expect(x + w / 2).toBeLessThanOrEqual(width + 0.5)
      expect(y - h / 2).toBeGreaterThanOrEqual(-0.5)
      expect(y + h / 2).toBeLessThanOrEqual(height + 0.5)
    }
  })

  it('keeps every gate wide enough to draw on a sheet with no room', () => {
    for (const q of Object.values(CIRCUITS)) for (const { w } of wiringOf({ prompt: '', ...q }, { ...phone, width: 90 }).gates) expect(w).toBeGreaterThanOrEqual(24)
  })

  it('draws no wire with a kink too small to be a turn', () => {
    for (const q of Object.values(CIRCUITS)) for (const { paths } of wiringOf({ prompt: '', ...q }, phone).wires) for (const path of paths) {
      const [, from] = /^M\S+ (\S+?)H/.exec(path)!
      const turn = /V\S+Q\S+ (\S+?) /.exec(path)
      if (turn) expect(Math.abs(Number(turn[1]) - Number(from)), path).toBeGreaterThan(3)
    }
  })
})
