import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { Tabs } from './Tabs'

const go = vi.fn()
const bar = () => screen.getByRole('navigation', { name: 'Places' })
const lit = () => bar().dataset.lit
const settle = () => act(() => new Promise(resolve => setTimeout(resolve, 60)))

beforeEach(() => {
  go.mockClear()
  render(<Tabs path="/library" open onNavigate={go} />)
  bar().getBoundingClientRect = () => ({ left: 0, width: 500, top: 700 }) as DOMRect
})
afterEach(cleanup)

it('lights a tab as it is touched, before its page is asked for', () => {
  fireEvent.pointerDown(bar(), { button: 0, clientX: 100, clientY: 740 })
  expect(lit()).toBe('home')
  expect(go).not.toHaveBeenCalled()
})

it('follows a finger along the bar and opens the tab it lets go on', async () => {
  fireEvent.pointerDown(bar(), { button: 0, clientX: 400, clientY: 740 })
  fireEvent.pointerMove(bar(), { clientX: 200, clientY: 740 })
  expect(lit()).toBe('home')
  fireEvent.pointerUp(bar(), { clientX: 200, clientY: 740 })
  await settle()
  expect(go).toHaveBeenCalledExactlyOnceWith('/', { open: true })
})

it('chooses nothing when the finger leaves the bar', async () => {
  fireEvent.pointerDown(bar(), { button: 0, clientX: 400, clientY: 740 })
  fireEvent.pointerMove(bar(), { clientX: 200, clientY: 300 })
  fireEvent.pointerUp(bar(), { clientX: 200, clientY: 300 })
  await settle()
  expect(go).not.toHaveBeenCalled()
  expect(lit()).toBe('library')
})

it('has the same picture in the first frame, before any of this has loaded', () => {
  const html = readFileSync(resolve(process.cwd(), 'index.html'), 'utf8')
  expect(html).toContain(`d="${screen.getByTestId('place-library').querySelector('.sx-tab-icon > svg > path')!.getAttribute('d')}"`)
})
