import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import { SyntaxMark } from '../components/SyntaxMark'

// jsdom lays nothing out, so the mark's sizes are given here: "Syntax" 68 wide, a 5px gap, "Dev" 42, no padding.
const WORD = 68
const GAP = 5
const DEV = 42
let room = 0
let resize: () => void = () => {}

function size(element: Element, key: 'offsetWidth' | 'offsetLeft' | 'clientWidth'): number {
  if (element.classList.contains('sx-mark-word')) return key === 'offsetWidth' ? WORD : 0
  if (element.classList.contains('sx-mark-channel')) return key === 'offsetWidth' ? DEV : WORD + GAP
  return key === 'clientWidth' ? room : 0
}

function setUp() {
  vi.stubGlobal(
    'ResizeObserver',
    class {
      constructor(callback: () => void) {
        resize = callback
      }
      observe() {
        resize()
      }
      disconnect() {}
    },
  )
  for (const key of ['offsetWidth', 'offsetLeft', 'clientWidth'] as const) {
    vi.spyOn(HTMLElement.prototype, key, 'get').mockImplementation(function (this: HTMLElement) {
      return size(this, key)
    })
  }
}

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

describe('the mark with too little room', () => {
  it('shows both words, then only the rainbow word, then nothing, and grows back', () => {
    setUp()
    room = WORD + GAP + DEV
    render(<SyntaxMark channel="dev" onNavigate={() => {}} />)
    const mark = screen.getByTestId('syntax-mark')
    expect(mark.dataset.room).toBe('all')
    expect(mark.style.flexBasis).toBe(`${WORD + GAP + DEV}px`)

    room = WORD + GAP + DEV - 1
    resize()
    expect(mark.dataset.room).toBe('second')
    expect(mark.dataset.from).toBe('all')
    expect(mark.style.getPropertyValue('--mark-shift')).toBe(`${WORD + GAP}px`)

    room = DEV - 1
    resize()
    expect(mark.dataset.room).toBe('none')

    room = 400
    resize()
    expect(mark.dataset.room).toBe('all')
    expect(mark.dataset.from).toBe('none')
  })

  it('on Stable goes from "Syntax" straight to nothing', () => {
    setUp()
    room = WORD - 1
    render(<SyntaxMark channel="stable" onNavigate={() => {}} />)
    expect(screen.getByTestId('syntax-mark').dataset.room).toBe('none')
  })
})
