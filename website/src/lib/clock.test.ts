import { describe, expect, it } from 'vitest'
import { check, FROM, STEPS } from './clock'

describe('the clock', () => {
  it('stops where the hours really end', () => {
    for (const step of STEPS) expect((((FROM + step.wait - 1) % 12) + 1)).toBe(step.stops)
  })

  it('says why for every wrong hour, and never tells the answer', () => {
    STEPS.forEach((step, i) => {
      for (let hour = 1; hour <= 12; hour++) {
        const { right, why } = check(i, hour)
        expect(right).toBe(hour === step.stops)
        expect(why).not.toBe('')
        if (!right) expect(why).not.toMatch(new RegExp(`\\b${step.stops}\\b(?! hours)`))
      }
    })
  })
})
