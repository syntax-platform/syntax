import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { useRef } from 'react'
import { Plate, Tab, Tabs, usePassingTab } from '../ui/tabs'

// jsdom has no layout and no animations, so this file gives every tab a place and records the moves. How it looks in
// a browser, frame by frame, is scripts/check-tabs.mjs.
interface Move {
  el: Element
  frames: Keyframe[]
  onfinish: (() => void) | null
  cancel(): void
}
let moves: Move[] = []
let reduced = false
const X: Record<string, [number, number]> = { one: [0, 60], two: [60, 140], lesson: [140, 300] }

beforeEach(() => {
  moves = []
  reduced = false
  window.matchMedia = ((query: string) => ({ matches: reduced && query.includes('reduced-motion') })) as unknown as typeof window.matchMedia
  Element.prototype.animate = function (this: Element, frames: Keyframe[]) {
    const move: Move = {
      el: this,
      frames,
      onfinish: null,
      cancel() {
        moves = moves.filter(other => other !== move)
      },
    }
    moves.push(move)
    return move as unknown as Animation
  } as typeof Element.prototype.animate
  Element.prototype.getAnimations = function (this: Element) {
    return moves.filter(move => this.contains(move.el)) as unknown as Animation[]
  }
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
    const tab = this.closest<HTMLElement>('[data-tab]')
    const [left, right] = tab ? X[tab.dataset.tab!]! : [0, document.querySelector('[data-tab="lesson"]:not([data-leaving])') ? 300 : 140]
    return new DOMRect(left, 0, right - left, 36)
  })
  vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(160)
})

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  delete (Element.prototype as Partial<Element>).animate
  delete (Element.prototype as Partial<Element>).getAnimations
})

function Row({ active, onPick = () => {} }: { active: string | null; onPick?: (tab: string) => void }) {
  return (
    <Tabs active={active} pillTestId="pill">
      <Tab value="one" href="#/one" onPick={() => onPick('one')}>
        One
      </Tab>
      <Tab value="two" onPick={() => onPick('two')}>
        Two
      </Tab>
    </Tabs>
  )
}
const pillTab = () => screen.getByTestId('pill').closest('[data-tab]')!.getAttribute('data-tab')

describe('Tabs', () => {
  it('has the pill under the active tab from the first paint, with no move', () => {
    render(<Row active="two" />)
    expect(pillTab()).toBe('two')
    expect(screen.getByRole('button', { name: 'Two' }).getAttribute('aria-pressed')).toBe('true')
    expect(moves).toHaveLength(0)
  })

  it('glides the pill in from where the old one was seen', () => {
    const { rerender } = render(<Row active="one" />)
    rerender(<Row active="two" />)
    expect(pillTab()).toBe('two')
    expect(moves.map(move => move.frames[0]!.transform)).toEqual(['translateX(-60px)', 'translateX(-60px) scaleX(0.75)', 'translateX(-80px)'])
    expect(moves.every(move => move.frames[1]!.transform === 'none')).toBe(true)
  })

  it('never has two moves on one pill, however fast the tabs change', () => {
    const { rerender } = render(<Row active="one" />)
    for (const active of ['two', 'one', 'two', 'one']) rerender(<Row active={active} />)
    expect(moves).toHaveLength(3)
    expect(moves.every(move => move.el.closest('[data-tab="one"]'))).toBe(true)
  })

  it('fades where it is when there was no tab before, or is none after', () => {
    const { rerender } = render(<Row active={null} />)
    expect(screen.queryByTestId('pill')).toBeNull()
    rerender(<Row active="two" />)
    expect(moves.map(move => move.frames[0])).toEqual([{ opacity: 0 }])
    rerender(<Row active={null} />)
    expect(moves.map(move => move.frames[0])).toEqual([{ opacity: 1 }])
  })

  it('changes at once with reduced motion', () => {
    reduced = true
    const { rerender } = render(<Row active="one" />)
    rerender(<Row active="two" />)
    expect(pillTab()).toBe('two')
    expect(moves).toHaveLength(0)
  })

  it('leaves a press with a modifier key to the browser', () => {
    const onPick = vi.fn()
    render(<Row active="two" onPick={onPick} />)
    const link = screen.getByRole('link', { name: 'One' })
    expect(link.getAttribute('href')).toBe('#/one')
    expect(fireEvent.click(link, { metaKey: true })).toBe(true)
    expect(onPick).not.toHaveBeenCalled()
    expect(fireEvent.click(link)).toBe(false)
    expect(onPick).toHaveBeenCalledWith('one')
  })

  it('moves the focus with the arrows, Home and End, and picks nothing', () => {
    const onPick = vi.fn()
    render(<Row active="one" onPick={onPick} />)
    const [one, two] = [screen.getByRole('link', { name: 'One' }), screen.getByRole('button', { name: 'Two' })]
    one.focus()
    for (const [key, to] of [['ArrowRight', two], ['ArrowRight', one], ['ArrowLeft', two], ['Home', one], ['End', two]] as const) {
      fireEvent.keyDown(document.activeElement!, { key })
      expect(document.activeElement).toBe(to)
    }
    expect(onPick).not.toHaveBeenCalled()
  })
})

const LESSON = { name: 'Lesson' }
function Bar({ open }: { open: boolean }) {
  const outline = useRef<HTMLSpanElement>(null)
  const { tab, leaving, windowRef } = usePassingTab(open ? LESSON : null, outline)
  return (
    <>
      <Plate ref={outline} data-testid="outline" />
      {tab && (
        <a data-tab="lesson" data-leaving={leaving || undefined} data-testid="lesson">
          <span ref={windowRef}>
            <span>{tab.name}</span>
          </span>
        </a>
      )}
    </>
  )
}

describe('usePassingTab', () => {
  it('is simply there when the page opens on it', () => {
    render(<Bar open />)
    expect(screen.getByTestId('lesson')).toBeTruthy()
    expect(moves).toHaveLength(0)
  })

  it('slides open, then shut, and is gone only when the slide ends', () => {
    const { rerender } = render(<Bar open={false} />)
    rerender(<Bar open />)
    expect(moves).toHaveLength(5)
    rerender(<Bar open={false} />)
    expect(screen.getByTestId('lesson').getAttribute('data-leaving')).toBe('true')
    expect(moves).toHaveLength(5)
    act(() => moves.find(move => move.onfinish)!.onfinish!())
    expect(screen.queryByTestId('lesson')).toBeNull()
  })

  it('opens again when you come back before it has shut', () => {
    const { rerender } = render(<Bar open />)
    rerender(<Bar open={false} />)
    const closing = moves.find(move => move.onfinish)!
    rerender(<Bar open />)
    expect(moves).not.toContain(closing)
    expect(screen.getByTestId('lesson').getAttribute('data-leaving')).toBeNull()
  })

  it('goes at once with reduced motion', () => {
    reduced = true
    const { rerender } = render(<Bar open />)
    rerender(<Bar open={false} />)
    expect(screen.queryByTestId('lesson')).toBeNull()
  })
})
