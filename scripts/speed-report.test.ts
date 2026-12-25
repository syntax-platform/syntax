import { describe, expect, it } from 'vitest'
// @ts-expect-error a plain script without types
import { alone, judge, report } from './speed-report.mjs'

const part = (name: string, before: number[], now: number[]) => ({ runs: { before: before.map(n => ({ [name]: n })), now: now.map(n => ({ [name]: n })) } })
const verdict = (name: string, before: number[], now: number[]) => judge([part(name, before, now)])[0].verdict

describe('The speed of a pull request against main', () => {
  it('is slower only when every run was, and by enough to notice', () => {
    expect(verdict('Home to Library: there', [90, 100, 110, 95], [210, 190, 220, 200])).toBe('slower')
    expect(verdict('Home to Library: there', [90, 100, 300, 95], [210, 190, 220, 200])).toBe('same')
    expect(verdict('Home to Library: there', [90, 100, 110, 95], [130, 125, 140, 128])).toBe('same')
    expect(verdict('Home to Library: there', [210, 190, 220, 200], [90, 100, 110, 95])).toBe('faster')
  })

  it('counts a larger download, which never varies by chance', () => {
    expect(verdict('first visit: KB in all', [498.5, 498.6], [499.9, 500])).toBe('same')
    expect(verdict('first visit: KB in all', [498.5, 498.6], [540, 540.1])).toBe('slower')
  })

  it('names what got slower first, and names what only one of the two can do', () => {
    const slow = part('graph drags: busy', [900, 910], [1900, 1800])
    const added = { runs: { before: [{}, {}], now: [{ 'new page: busy': 5000 }, { 'new page: busy': 5000 }] } }
    const text = report(judge([slow, added]), 2, alone([slow, added]))
    expect(text).toContain('Clearly slower than main in 1 place.')
    expect(text).toContain('| graph drags | Work done | 910 ms | 1900 ms | **slower** |')
    expect(text).toContain('could not do it every time: new page.')
    expect(text).not.toContain('| new page')
  })
})
