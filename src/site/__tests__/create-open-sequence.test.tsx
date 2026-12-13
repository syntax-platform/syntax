import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { CreateOpenButton } from '../create/CreateBar'
import { poseAt, type SequencePose } from '../create/openSequence'

/**
 * The largest change anyone could see in any part between two poses: its opacity, or how far it moved while it showed.
 * A letter that has faded out may be put somewhere else before it comes back, as nobody sees it move.
 */
function change(a: SequencePose, b: SequencePose) {
  const parts = (pose: SequencePose) => [...pose.letters, ...pose.ais]
  const before = parts(a)
  return Math.max(
    ...parts(b).map((part, index) =>
      Math.max(
        Math.abs(part.opacity - before[index].opacity),
        Math.hypot(part.x - before[index].x, part.y - before[index].y) * Math.min(part.opacity, before[index].opacity),
      ),
    ),
  )
}

describe('the Create button\'s one movement', () => {
  it.each([false, true])('never jumps from start to end (reduced motion: %s)', still => {
    const step = 1 / 2000
    let widest = 0
    for (let s = step; s <= 2; s += step) widest = Math.max(widest, change(poseAt(s - step, still), poseAt(s, still)))
    // Over one two-thousandth of it, nothing moves more than half a pixel or a twentieth of its opacity.
    expect(widest).toBeLessThan(0.5)
  })

  it('starts on "Create", shows the AIs at the middle, and ends back on "Create"', () => {
    const rest = poseAt(0, false)
    expect(rest.letters.every(part => part.opacity === 1 && part.x === 0 && part.y === 0)).toBe(true)
    expect(rest.ais.every(part => part.opacity === 0)).toBe(true)
    const on = poseAt(1, false)
    expect(on.letters.every(part => part.opacity === 0)).toBe(true)
    expect(on.ais.every(part => part.opacity === 1 && part.x === 0 && part.scale === 1)).toBe(true)
    // Its last frame hands over to the button at rest with no visible step.
    expect(change(poseAt(2, false), rest)).toBeLessThan(0.02)
    expect(change(poseAt(2, true), poseAt(0, true))).toBe(0)
  })
})

/** Each movement animates the six letters, the three AIs and the streak. */
const PARTS = 10

describe('the Create button plays its movement once per hover', () => {
  // jsdom has no Element.animate. This one counts each animation and leaves it running until the test ends it.
  let started = 0
  let ends: (() => void)[] = []
  beforeEach(() => {
    started = 0
    ends = []
    Object.defineProperty(HTMLElement.prototype, 'animate', {
      configurable: true,
      value: () => {
        started += 1
        return { finished: new Promise<void>(resolve => ends.push(resolve)) }
      },
    })
  })
  afterEach(() => {
    cleanup()
    delete (HTMLElement.prototype as { animate?: unknown }).animate
  })

  const played = () => started / PARTS
  const end = () => act(async () => ends.splice(0).forEach(resolve => resolve()))
  const enter = () => fireEvent.pointerEnter(screen.getByTestId('create-open'), { pointerType: 'mouse' })
  const leave = () => fireEvent.pointerLeave(screen.getByTestId('create-open'), { pointerType: 'mouse' })

  it('plays once for a hover and then is over, with nothing left for a pointer that stays', async () => {
    render(<CreateOpenButton />)
    expect(played()).toBe(0)
    enter()
    expect(played()).toBe(1)
    await end()
    expect(played()).toBe(1)
  })

  it('starts nothing while it plays, however often the pointer goes on and off, and plays again for a later hover', async () => {
    render(<CreateOpenButton />)
    for (let i = 0; i < 10; i += 1) {
      enter()
      leave()
    }
    expect(played()).toBe(1)
    await end()
    leave()
    expect(played()).toBe(1)
    enter()
    expect(played()).toBe(2)
  })

  it('does not play for a touch, which a tap handles', () => {
    render(<CreateOpenButton />)
    fireEvent.pointerEnter(screen.getByTestId('create-open'), { pointerType: 'touch' })
    expect(played()).toBe(0)
  })
})
