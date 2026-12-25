import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { tabInks } from './tabArt'
import { Tabs } from './Tabs'

const go = vi.fn()
const bar = () => screen.getByRole('navigation', { name: 'Places' })
const lit = () => bar().dataset.lit
const settle = () => act(() => new Promise(resolve => setTimeout(resolve, 60)))

beforeEach(() => {
  go.mockClear()
  render(<Tabs path="/library" open you={null} onNavigate={go} />)
  bar().getBoundingClientRect = () => ({ left: 0, width: 500, top: 700 }) as DOMRect
})
afterEach(cleanup)

it('lights a tab as it is touched, before its page is asked for', () => {
  fireEvent.pointerDown(bar(), { button: 0, clientX: 350, clientY: 740 })
  expect(lit()).toBe('create')
  expect(go).not.toHaveBeenCalled()
})

it('follows a finger along the bar and opens the tab it lets go on', async () => {
  fireEvent.pointerDown(bar(), { button: 0, clientX: 50, clientY: 740 })
  fireEvent.pointerMove(bar(), { clientX: 150, clientY: 740 })
  expect(lit()).toBe('community')
  fireEvent.pointerMove(bar(), { clientX: 450, clientY: 740 })
  fireEvent.pointerUp(bar(), { clientX: 450, clientY: 740 })
  await settle()
  expect(go).toHaveBeenCalledExactlyOnceWith('/profile', { open: true })
})

it('chooses nothing when the finger leaves the bar', async () => {
  fireEvent.pointerDown(bar(), { button: 0, clientX: 50, clientY: 740 })
  fireEvent.pointerMove(bar(), { clientX: 150, clientY: 300 })
  fireEvent.pointerUp(bar(), { clientX: 150, clientY: 300 })
  await settle()
  expect(go).not.toHaveBeenCalled()
  expect(lit()).toBe('library')
})

it('has the same pictures in the first frame, before any of this has loaded', () => {
  const html = readFileSync(resolve(process.cwd(), 'index.html'), 'utf8')
  for (const name of ['library', 'community', 'create', 'profile'] as const) {
    for (const { ink, d } of tabInks(name)) expect(html).toContain(`<path data-ink="${ink}" d="${d}" />`)
  }
})
