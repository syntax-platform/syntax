import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { Divider } from './Divider'

afterEach(cleanup)
const show = () => {
  const onMove = vi.fn()
  render(<><input aria-label="Answer" /><Divider way="across" label="Between" at={50} least={30} most={60} usual={42} onMove={onMove} /></>)
  const handle = screen.getByRole('separator')
  handle.setPointerCapture = () => {}
  return { onMove, handle }
}

it('leaves the keyboard where it was when it is pressed, so that it never shows a focus nobody asked for', () => {
  const { handle } = show(), answer = screen.getByLabelText('Answer')
  answer.focus()
  fireEvent.pointerDown(handle, { clientX: 10 })
  expect(document.activeElement).toBe(answer)
  expect(handle.hasAttribute('data-held')).toBe(true)
  fireEvent.pointerUp(handle)
  expect(handle.hasAttribute('data-held')).toBe(false)
})

it('moves with the arrow keys, no further than it may, and back to its usual place', () => {
  const { handle, onMove } = show()
  fireEvent.keyDown(handle, { key: 'ArrowRight' })
  expect(onMove).toHaveBeenLastCalledWith(52, true)
  fireEvent.keyDown(handle, { key: 'End' })
  expect(onMove).toHaveBeenLastCalledWith(60, true)
  fireEvent.doubleClick(handle)
  expect(onMove).toHaveBeenLastCalledWith(42, true)
})
