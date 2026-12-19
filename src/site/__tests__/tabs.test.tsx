import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { useRef } from 'react'
import { Plate, Tab, Tabs, usePassingTabs } from '../ui/tabs'

// jsdom has no layout and no animations, so this file gives every tab a place and records the moves. How it looks in
// a browser, frame by frame, is scripts/check-tabs.mjs.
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
const X: Record<string, [number, number]> = { one: [0, 60], two: [60, 140], a: [140, 300], b: [140, 220] }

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
    const tab = this.closest<HTMLElement>('[data-tab], [data-passing]')
    const id = tab?.dataset.tab ?? tab?.dataset.passing
    if (id) {
      const [left, right] = X[id]!
      return new DOMRect(left, 0, right - left, 36)
    }
    if (this.classList.contains('slot')) return new DOMRect(140, 0, 0, 36)
    const open = document.querySelector<HTMLElement>('[data-passing]:not([data-leaving])')?.dataset.passing
    return new DOMRect(0, 0, open ? X[open]![1] : 140, 36)
  })
  vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockImplementation(function (this: HTMLElement) {
    const id = this.closest<HTMLElement>('[data-passing]')?.dataset.passing
    return id ? X[id]![1] - X[id]![0] : 160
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
      <Tab value="one" href="#/one" disabled={oneOff} onPick={() => onPick('one')}>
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
    expect(moves.map(move => move.frames.at(-1)!.transform)).toEqual(['translateX(0px)', 'translateX(0px)', 'translateX(0px) scaleX(1)'])
  })

  it('stretches on the way: the edge in front leads, and the middle always reaches both ends', () => {
    const { rerender } = render(<Row active="one" />)
    rerender(<Row active="two" />)
    const [start, end, middle] = moves.map(move => move.frames.map(frame => (String(frame.transform).match(/-?[\d.]+/g) ?? []).map(Number)))
    const half = Math.floor(start!.length / 2)
    // To the right, so the right end has less left to go, as a share of its way, than the left end.
    expect(end![half]![0]! / -80).toBeLessThan(start![half]![0]! / -60)
    const width = 80
    middle!.forEach(([left, scale], i) => expect(left! + width * scale! - width).toBeCloseTo(end![i]![0]!, 3))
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
    expect(moves.some(move => move.frames[0]!.transform === 'translateX(0px)')).toBe(true)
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

  it('leaves a press with a modifier key to the browser', () => {
    const onPick = vi.fn()
    render(<Row active="two" onPick={onPick} />)
    const link = screen.getByRole('link', { name: 'One' })
    expect(link.getAttribute('href')).toBe('#/one')
    expect(fireEvent.click(link, { metaKey: true })).toBe(true)
    expect(onPick).not.toHaveBeenCalled()
    expect(fireEvent.click(link, { button: 1 })).toBe(true)
    expect(onPick).not.toHaveBeenCalled()
    expect(fireEvent.click(link)).toBe(false)
    expect(onPick).toHaveBeenCalledWith('one')
  })

  it('a link that is turned off goes nowhere and is skipped by the arrows', () => {
    const onPick = vi.fn()
    render(<Row active="two" onPick={onPick} oneOff />)
    const link = screen.getByRole('link', { name: 'One' })
    expect(link.getAttribute('aria-disabled')).toBe('true')
    expect(fireEvent.click(link)).toBe(false)
    expect(onPick).not.toHaveBeenCalled()
    const two = screen.getByRole('button', { name: 'Two' })
    two.focus()
    fireEvent.keyDown(two, { key: 'ArrowRight' })
    expect(document.activeElement).toBe(two)
  })

  it('in a right-to-left page Left goes on', () => {
    rtl = true
    render(<Row active="one" />)
    screen.getByRole('link', { name: 'One' }).focus()
    fireEvent.keyDown(document.activeElement!, { key: 'ArrowLeft' })
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Two' }))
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

const LESSONS = { a: { id: 'a', name: 'Long Course' }, b: { id: 'b', name: 'Short' } }
function Bar({ open }: { open: 'a' | 'b' | null }) {
  const outline = useRef<HTMLSpanElement>(null)
  const { tabs, slotRef } = usePassingTabs(open ? LESSONS[open] : null, outline)
  return (
    <div>
      <Plate ref={outline} data-testid="outline" />
      <a data-tab="home" href="#/">
        Home
      </a>
      <span ref={slotRef} className="slot">
        {tabs.map(({ tab, leaving }) => (
          <a key={tab.id} href="#/lesson" data-passing={tab.id} data-leaving={leaving || undefined} inert={leaving || undefined} data-testid={tab.id}>
            <span className="sx-tab-window">
              <span>{tab.name}</span>
            </span>
          </a>
        ))}
      </span>
    </div>
  )
}
const windowMoves = (id: string) => moves.filter(move => move.el.closest(`[data-passing="${id}"]`) && move.el.classList.contains('sx-tab-window'))
const outlineEnd = () => moves.find(move => move.el === screen.getByTestId('outline').children[2])!.frames[0]!.transform

describe('usePassingTabs', () => {
  it('is simply there when the page opens on it', () => {
    render(<Bar open="a" />)
    expect(screen.getByTestId('a')).toBeTruthy()
    expect(moves).toHaveLength(0)
  })

  it('slides open, then shut, and is gone only when the slide ends', async () => {
    const { rerender } = render(<Bar open={null} />)
    rerender(<Bar open="a" />)
    expect(windowMoves('a')[0]!.frames).toEqual([{ transform: 'translateX(-100%)' }, { transform: 'translateX(0%)' }])
    expect(outlineEnd()).toBe('translateX(-160px)')
    rerender(<Bar open={null} />)
    expect(screen.getByTestId('a').getAttribute('data-leaving')).toBe('true')
    await act(async () => windowMoves('a')[0]!.done())
    expect(screen.queryByTestId('a')).toBeNull()
  })

  it('is taken away even when its slide is cut short', async () => {
    const { rerender } = render(<Bar open="a" />)
    rerender(<Bar open={null} />)
    await act(async () => windowMoves('a')[0]!.cancel())
    expect(screen.queryByTestId('a')).toBeNull()
  })

  it('opens again when you come back before it has shut, and an old slide ending takes nothing away', async () => {
    const { rerender } = render(<Bar open="a" />)
    rerender(<Bar open={null} />)
    const closing = windowMoves('a')[0]!
    rerender(<Bar open="a" />)
    await act(async () => closing.cancel())
    expect(screen.getByTestId('a').getAttribute('data-leaving')).toBeNull()
  })

  it('going straight from one to another closes the first to the end of the second, and the outline moves once', async () => {
    const { rerender } = render(<Bar open="a" />)
    rerender(<Bar open="b" />)
    expect(screen.getByTestId('a').getAttribute('data-leaving')).toBe('true')
    expect(screen.getByTestId('b').getAttribute('data-leaving')).toBeNull()
    // A is 160 wide and B 80: A closes to half, and B starts fully open under it while its words fade in.
    expect(windowMoves('a')[0]!.frames[1]).toEqual({ transform: 'translateX(-50%)' })
    expect(windowMoves('b')[0]!.frames[0]).toEqual({ transform: 'translateX(0%)' })
    expect(outlineEnd()).toBe('translateX(80px)')
    await act(async () => windowMoves('a')[0]!.done())
    expect(screen.queryByTestId('a')).toBeNull()
  })

  it('keeps keyboard focus in the bar when the focused tab goes', () => {
    const { rerender } = render(<Bar open="a" />)
    screen.getByTestId('a').focus()
    rerender(<Bar open={null} />)
    expect(document.activeElement?.getAttribute('data-tab')).toBe('home')
  })

  it('goes at once with reduced motion', () => {
    reduced = true
    const { rerender } = render(<Bar open="a" />)
    rerender(<Bar open={null} />)
    expect(screen.queryByTestId('a')).toBeNull()
  })
})
