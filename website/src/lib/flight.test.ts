import { describe, expect, it } from 'vitest'
import { stops } from './flight'

describe('the paper plane flight', () => {
  it('starts and ends where the path does, in even steps', () => {
    const s = stops('M0 0C10 0 20 0 30 0', 4)
    expect(s.map(p => Math.round(p.x))).toEqual([0, 10, 20, 30])
    expect(s.every(p => Math.abs(p.heading) < 0.01)).toBe(true)
  })

  it('turns the short way through a loop', () => {
    const s = stops('M0 0C40 0 40 -40 0 -40C-40 -40 -40 0 0 0', 60)
    for (let i = 1; i < s.length; i++) expect(Math.abs(s[i]!.heading - s[i - 1]!.heading)).toBeLessThan(60)
  })
})
