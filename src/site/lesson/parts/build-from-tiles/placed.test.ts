import { expect, it } from 'vitest'
import type { PageDoc } from '@syntax-platform/course'
import { sidesOf } from './placed'

const side = (label: string, color: string) => ({ shape: 'segment', of: [[0, 0], [3, 4]], label, color })
const before = [{ plot: { x: { min: 0, max: 9 }, y: { min: 0, max: 9 }, shapes: [side('h', 'orange'), side('6 m', 'blue'), side('4', 'gray')] } }] as unknown as PageDoc['before']

it('a gap in a fraction, and the one for what is worked out, colours whatever lies in it', () => {
  const ramp = sidesOf({ line: '? \\times ? = ?', finds: 'h' }, before)
  expect(['3', '5.2', '6'].map(text => ramp(2, text))).toEqual(['orange', 'orange', 'orange'])
  const sine = sidesOf({ line: '\\sin 30^\\circ = \\frac{?}{?}' }, before)
  expect([sine(0, '6'), sine(1, '4')]).toEqual(['orange', 'blue'])
})
it('another tile has the colour of the side it names, or none', () => {
  const ramp = sidesOf({ line: '? \\times ? = ?', finds: 'h' }, before)
  expect(['6', '\\sin 30^\\circ', '30^\\circ', '4', '3', ''].map(text => ramp(0, text))).toEqual(['blue', undefined, undefined, undefined, undefined, undefined])
  expect(sidesOf({ line: '? + ? = 14' }, undefined)(0, '6')).toBeUndefined()
})
