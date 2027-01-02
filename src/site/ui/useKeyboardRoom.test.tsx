import { act, cleanup, render, screen } from '@testing-library/react'
import { useRef } from 'react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { useKeyboardRoom } from './useKeyboardRoom'

function Page() {
  const root = useRef<HTMLDivElement>(null)
  useKeyboardRoom(root, { alone: true })
  return <div ref={root} data-testid="page"><input /></div>
}

const seen = Object.assign(new EventTarget(), { height: 714, scale: 1, offsetTop: 0 })
const set = (name: string) => screen.getByTestId('page').style.getPropertyValue(name)

beforeEach(() => {
  vi.useFakeTimers()
  vi.stubGlobal('visualViewport', Object.assign(seen, { height: 714, offsetTop: 0 }))
  vi.stubGlobal('scrollTo', vi.fn())
  vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(714)
  render(<Page />)
})

afterEach(() => { cleanup(); vi.useRealTimers(); vi.restoreAllMocks(); vi.unstubAllGlobals() })

it('gives a page the room over the keyboard, and all of it again once the keyboard has gone', () => {
  screen.getByRole('textbox').focus()
  seen.height = 481
  seen.dispatchEvent(new Event('resize'))
  expect(set('--keyboard')).toBe('233px')
  seen.height = 714
  seen.dispatchEvent(new Event('resize'))
  expect(set('--keyboard')).toBe('0px')
})

it('follows a view that Safari slid up over the keyboard, with the same room', () => {
  screen.getByRole('textbox').focus()
  seen.height = 481
  seen.dispatchEvent(new Event('resize'))
  vi.stubGlobal('innerHeight', 693)
  seen.offsetTop = 22
  seen.dispatchEvent(new Event('scroll'))
  act(() => vi.advanceTimersByTime(100))
  expect(set('--slid')).toBe('22px')
  expect(set('--keyboard')).toBe('233px')
  seen.height = 714
  seen.offsetTop = 0
  seen.dispatchEvent(new Event('resize'))
  expect(set('--slid')).toBe('0px')
})
