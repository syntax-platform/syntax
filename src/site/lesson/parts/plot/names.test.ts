import { describe, expect, it } from 'vitest'
import { blotsOf, byHand, handleName } from './curves'
import { placeLabels, plateOf, type Blot } from './labels'

const edge = { x1: 4, x2: 386, y1: 6, y2: 226 }
const slider = { label: 'Second note in shakes a second', min: 8, max: 12 }
const name = (hand: { x: number; y: number }, value = 9.5) => handleName('h', 16, slider, value, hand, edge)
/** A line that swings the whole height of the sheet, everywhere but at its right. */
const waves: Blot[] = blotsOf([Array.from({ length: 121 }, (_, i): [number, number] => [i * 2, i % 8 < 4 ? 20 : 210])])

describe('the name of a handle', () => {
  it('stands where it always did while one of those places is clear', () => {
    const hand = { x: 200, y: 120 }
    const { h } = placeLabels([name(hand)], [], edge, new Map())
    expect(h!.label.lines).toBeUndefined()
    expect(byHand('h', 16, '', hand).spots).toContainEqual({ x: h!.x, y: h!.y, anchor: h!.anchor, cost: h!.cost })
  })

  it('goes on two lines inside the sheet, off the line and off the hand, where none is clear', () => {
    const hand = { x: 236, y: 120 }
    const { h } = placeLabels([name(hand)], waves, edge, new Map())
    expect(h!.label.lines).toEqual(['Second note in', 'shakes a second = 9.5'])
    const plate = plateOf(h!)
    expect(plate.x).toBeGreaterThanOrEqual(0)
    expect(plate.x + plate.width).toBeLessThanOrEqual(390)
    expect(plate.y > hand.y || plate.y + plate.height < hand.y || plate.x > hand.x || plate.x + plate.width < hand.x).toBe(true)
  })

  it('has a place on a sheet too low to hold it clear of the hand', () => {
    const low = { x1: 4, x2: 280, y1: 6, y2: 40 }
    const { h } = placeLabels([handleName('h', 16, slider, 9.5, { x: 140, y: 20 }, low)], waves, low, new Map())
    expect(h!.x).toBeGreaterThan(0)
  })

  it('says when a line still runs behind it, and stays in two lines once it is', () => {
    const kept = new Map<string, number>()
    expect(placeLabels([name({ x: 90, y: 120 })], waves, edge, kept).h!.over).toBe(true)
    const later = placeLabels([name({ x: 90, y: 120 }, 10)], [], edge, kept).h!
    expect(later.over).toBe(false)
    expect(later.label.lines).toEqual(['Second note in', 'shakes a second = 10'])
  })
})
