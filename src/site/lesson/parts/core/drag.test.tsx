import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { useDrag } from './drag'

const pressed = vi.fn()
const ended = vi.fn()
function Thing() {
  const drag = useDrag()
  return <button type="button" onClick={pressed} onPointerDown={e => drag(e, { lift() {}, move() {}, end: ended })}>Thing</button>
}
/** jsdom has no pointer events of its own with a place and a kind. */
const point = (on: Element | Window, type: string, x: number) => {
  const event = new MouseEvent(type, { bubbles: true, cancelable: true, clientX: x, clientY: 0, button: 0 })
  Object.assign(event, { pointerId: 1, isPrimary: true, pointerType: 'mouse' })
  act(() => { on.dispatchEvent(event) })
}

afterEach(() => { cleanup(); vi.useRealTimers(); vi.clearAllMocks() })

it('a drag called off with Escape presses nothing when the button is let go later, and the next press counts', () => {
  vi.useFakeTimers()
  render(<Thing />)
  const thing = screen.getByText('Thing')
  point(thing, 'pointerdown', 0)
  point(window, 'pointermove', 30)
  fireEvent.keyDown(document.body, { key: 'Escape' })
  expect(ended).toHaveBeenCalledWith(false)
  vi.advanceTimersByTime(2000)
  point(window, 'pointerup', 30)
  fireEvent.click(thing)
  expect(pressed).not.toHaveBeenCalled()
  vi.advanceTimersByTime(100)
  point(thing, 'pointerdown', 0)
  point(window, 'pointerup', 0)
  fireEvent.click(thing)
  expect(pressed).toHaveBeenCalledTimes(1)
})
