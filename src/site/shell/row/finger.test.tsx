import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { HAND } from '../hand'
import { Row } from './Row'

const go = vi.fn()
const row = () => screen.getByRole('navigation', { name: 'Places' })
const lit = () => row().querySelector<HTMLElement>('[data-place][data-lit]')?.dataset.place
const settle = () => act(() => new Promise(resolve => setTimeout(resolve, 60)))
const PLACES = ['home', 'library', 'community', 'create']

beforeEach(() => {
  go.mockClear()
  vi.stubGlobal('matchMedia', (query: string) => ({ matches: query === HAND, addEventListener: () => {}, removeEventListener: () => {} }))
  render(<Row path="/library" open={false} onOpen={() => {}} onNavigate={go} />)
  row().getBoundingClientRect = () => ({ top: 700 }) as DOMRect
  // A hundred wide each, one after another.
  PLACES.forEach((id, i) => { screen.getByTestId(`place-${id}`).getBoundingClientRect = () => ({ left: i * 100, right: i * 100 + 100 }) as DOMRect })
})
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

it('lights a place as it is touched, before its page is asked for', () => {
  expect(lit()).toBe('library')
  fireEvent.pointerDown(row(), { button: 0, clientX: 250, clientY: 740 })
  expect(lit()).toBe('community')
  expect(go).not.toHaveBeenCalled()
})

it('follows a finger along the row and opens the place it lets go on', async () => {
  fireEvent.pointerDown(row(), { button: 0, clientX: 150, clientY: 740 })
  fireEvent.pointerMove(row(), { clientX: 350, clientY: 740 })
  expect(lit()).toBe('create')
  fireEvent.pointerUp(row(), { clientX: 350, clientY: 740 })
  await settle()
  expect(go).toHaveBeenCalledExactlyOnceWith('/create', { open: true })
})

it('chooses nothing when the finger leaves the row', async () => {
  fireEvent.pointerDown(row(), { button: 0, clientX: 150, clientY: 740 })
  fireEvent.pointerMove(row(), { clientX: 350, clientY: 300 })
  fireEvent.pointerUp(row(), { clientX: 350, clientY: 300 })
  await settle()
  expect(go).not.toHaveBeenCalled()
  expect(lit()).toBe('library')
})
