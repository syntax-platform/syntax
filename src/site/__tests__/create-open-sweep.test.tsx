import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { CreateOpenButton } from '../create/CreateBar'

/** Stands in for the browser's Animation, which jsdom lacks: it keeps the rate, the time and each call to play. */
class FakeAnimation {
  playbackRate = 1
  currentTime = 0
  plays = 0
  constructor(private readonly duration: number) {}
  effect = { getTiming: () => ({ duration: this.duration }) }
  play() {
    this.plays += 1
  }
  cancel() {}
}

describe('the Create button shows its AIs while pointed at, and "Create" otherwise', () => {
  let made: FakeAnimation[] = []
  beforeEach(() => {
    made = []
    Object.defineProperty(HTMLElement.prototype, 'animate', {
      configurable: true,
      value: (_frames: Keyframe[], timing: KeyframeAnimationOptions) => {
        const animation = new FakeAnimation(Number(timing.duration))
        made.push(animation)
        return animation
      },
    })
  })
  afterEach(() => {
    cleanup()
    delete (HTMLElement.prototype as { animate?: unknown }).animate
  })

  const button = () => screen.getByTestId('create-open')
  const enter = () => fireEvent.pointerEnter(button(), { pointerType: 'mouse' })
  const leave = () => fireEvent.pointerLeave(button(), { pointerType: 'mouse' })
  const rates = () => [...new Set(made.map(animation => animation.playbackRate))]
  const at = (time: number) => made.forEach(animation => (animation.currentTime = time))

  it('plays one movement forwards on the way in and backwards on the way out, from where it is', () => {
    render(<CreateOpenButton />)
    expect(made).toHaveLength(0)
    enter()
    // The two panes, what each holds, and the streak.
    expect(made).toHaveLength(5)
    expect(rates()).toEqual([1])
    at(300)
    leave()
    expect(rates()).toEqual([-1])
    at(120)
    enter()
    expect(rates()).toEqual([1])
    expect(made).toHaveLength(5)
  })

  it('holds at either end, and never plays on from an end it is already at', () => {
    render(<CreateOpenButton />)
    enter()
    at(700)
    const plays = made.map(animation => animation.plays)
    leave()
    expect(made.every((animation, index) => animation.plays === plays[index] + 1)).toBe(true)
    at(0)
    const rested = made.map(animation => animation.plays)
    // At rest and pointed away again: nothing to play, so nothing starts from the far end.
    fireEvent.blur(button())
    expect(made.map(animation => animation.plays)).toEqual(rested)
  })

  it('does nothing for a touch, which a tap handles', () => {
    render(<CreateOpenButton />)
    fireEvent.pointerEnter(button(), { pointerType: 'touch' })
    expect(made).toHaveLength(0)
  })
})
