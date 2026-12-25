import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { Tab, Tabs } from '../ui/tabs'

// jsdom has no layout and no animations, so this file gives every tab a place and records the moves.
interface Move {
  el: Element
  frames: Keyframe[]
  options: KeyframeAnimationOptions
  id: string
  done: () => void
  finished: Promise<void>
  cancel(): void
  finish(): void
}
let moves: Move[] = []
let reduced = false
let rtl = false
const X: Record<string, [number, number]> = { one: [0, 60], two: [60, 140], b: [140, 220] }

function animate(this: Element, frames: Keyframe[], options: KeyframeAnimationOptions) {
  let settle!: () => void
  let fail!: (reason: Error) => void
  const finished = new Promise<void>((yes, no) => ((settle = yes), (fail = no)))
  finished.catch(() => {})
  const move: Move = {
    el: this,
    frames,
    options,
    id: String(options.id ?? ''),
    done: settle,
    finished,
    cancel() {
      moves = moves.filter(other => other !== move)
      fail(new Error('cancelled'))
    },
    finish() {
      moves = moves.filter(other => other !== move)
      settle()
    },
  }
  moves.push(move)
  return move as unknown as Animation
}

beforeEach(() => {
  moves = []
  reduced = false
  rtl = false
  window.matchMedia = ((query: string) => ({ matches: reduced && query.includes('reduced-motion') })) as unknown as typeof window.matchMedia
  Element.prototype.animate = animate as unknown as typeof Element.prototype.animate
  Element.prototype.getAnimations = function (this: Element) {
    return moves.filter(move => this.contains(move.el)) as unknown as Animation[]
  }
  document.getAnimations = () => moves as unknown as Animation[]
  const style = window.getComputedStyle
  vi.spyOn(window, 'getComputedStyle').mockImplementation(el => {
    const real = style(el)
    const own: Record<string, string> = { direction: rtl ? 'rtl' : 'ltr', opacity: '1' }
    return new Proxy(real, {
      get: (target, key) => (typeof key === 'string' && key in own ? own[key] : Reflect.get(target, key, target)),
    })
  })
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
    const tab = this.closest<HTMLElement>('[data-tab]')
    const id = tab?.dataset.tab
    if (id) {
      const [left, right] = X[id]!
      return new DOMRect(left, 0, right - left, 36)
    }
    return new DOMRect(0, 0, 140, 36)
  })
})

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  delete (Element.prototype as Partial<Element>).animate
  delete (Element.prototype as Partial<Element>).getAnimations
  delete (document as Partial<Document>).getAnimations
})

function Row({ active, onPick = () => {}, oneOff }: { active: string | null; onPick?: (tab: string) => void; oneOff?: boolean }) {
  return (
    <Tabs active={active} pillTestId="pill">
      <Tab value="one" disabled={oneOff} onPick={() => onPick('one')}>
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
    expect(moves.map(move => move.frames[0]!.transform)).toEqual(['translateX(-60px)', 'translateX(-80px)', 'translateX(-60px) scaleX(0.75)'])
    expect(moves.every(move => move.id === 'sx-tab')).toBe(true)
    expect(moves.map(move => move.frames.at(-1)!.transform)).toEqual(['none', 'none', 'none'])
  })

  it('moves a pill that keeps nearly its width as one shape, so its parts never part', () => {
    const row = (active: string) => (
      <Tabs active={active} pillTestId="pill">
        <Tab value="two" onPick={() => {}}>
          Two
        </Tab>
        <Tab value="b" onPick={() => {}}>
          B
        </Tab>
      </Tabs>
    )
    const { rerender } = render(row('two'))
    rerender(row('b'))
    expect(moves).toHaveLength(1)
    expect(moves[0]!.el).toBe(screen.getByTestId('pill'))
    expect(moves[0]!.frames.map(frame => frame.transform)).toEqual(['translateX(-80px) scaleX(1)', 'none'])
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

  it('starts a pill that is still fading in from where it is seen', () => {
    const { rerender } = render(<Row active={null} />)
    rerender(<Row active="two" />)
    rerender(<Row active={null} />)
    rerender(<Row active="two" />)
    // The fade out was stopped and the pill fades in again; the glide starts where the pill is.
    expect(moves.filter(move => move.frames[0]!.opacity !== undefined)).toHaveLength(0)
    expect(moves.some(move => move.frames[0]!.transform === 'translateX(0px) scaleX(1)')).toBe(true)
  })

  it('stops only its own moves, never a word changing colour', () => {
    const { rerender } = render(<Row active="one" />)
    const word = animate.call(screen.getByText('Two'), [{ color: 'red' }], {}) as unknown as Move
    rerender(<Row active="two" />)
    rerender(<Row active="one" />)
    expect(moves).toContain(word)
  })

  it('ends every move at once when the window changes width, and not when only its height does', () => {
    const { rerender } = render(<Row active="one" />)
    rerender(<Row active="two" />)
    Object.defineProperty(window, 'innerWidth', { configurable: true, value: window.innerWidth })
    window.dispatchEvent(new Event('resize'))
    expect(moves).toHaveLength(3)
    Object.defineProperty(window, 'innerWidth', { configurable: true, value: window.innerWidth + 40 })
    window.dispatchEvent(new Event('resize'))
    expect(moves).toHaveLength(0)
  })

  it('changes at once with reduced motion', () => {
    reduced = true
    const { rerender } = render(<Row active="one" />)
    rerender(<Row active="two" />)
    expect(pillTab()).toBe('two')
    expect(moves).toHaveLength(0)
  })

  it('a tab that is turned off goes nowhere and is skipped by the arrows', () => {
    const onPick = vi.fn()
    render(<Row active="two" onPick={onPick} oneOff />)
    const off = screen.getByRole('button', { name: 'One' })
    fireEvent.click(off)
    expect(onPick).not.toHaveBeenCalled()
    const two = screen.getByRole('button', { name: 'Two' })
    two.focus()
    fireEvent.keyDown(two, { key: 'ArrowRight' })
    expect(document.activeElement).toBe(two)
  })

  it('in a right-to-left page Left goes on', () => {
    rtl = true
    render(<Row active="one" />)
    screen.getByRole('button', { name: 'One' }).focus()
    fireEvent.keyDown(document.activeElement!, { key: 'ArrowLeft' })
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Two' }))
  })

  it('moves the focus with the arrows, Home and End, and picks nothing', () => {
    const onPick = vi.fn()
    render(<Row active="one" onPick={onPick} />)
    const [one, two] = [screen.getByRole('button', { name: 'One' }), screen.getByRole('button', { name: 'Two' })]
    one.focus()
    for (const [key, to] of [['ArrowRight', two], ['ArrowRight', one], ['ArrowLeft', two], ['Home', one], ['End', two]] as const) {
      fireEvent.keyDown(document.activeElement!, { key })
      expect(document.activeElement).toBe(to)
    }
    expect(onPick).not.toHaveBeenCalled()
  })
})
