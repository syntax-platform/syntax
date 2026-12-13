import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { CapsuleControl } from '../components/capsule/CapsuleControl'

const choices = ['One', 'Two', 'Three', 'Four', 'Five', 'Six'].map(label => ({ value: label.toLowerCase(), label }))

function stubScroller(el: HTMLElement, { client, scroll }: { client: number; scroll: number }) {
  Object.defineProperty(el, 'clientWidth', { configurable: true, get: () => client })
  Object.defineProperty(el, 'scrollWidth', { configurable: true, get: () => scroll })
  el.scrollTo = vi.fn(({ left }: ScrollToOptions) => {
    el.scrollLeft = left ?? 0
    el.dispatchEvent(new Event('scroll'))
  }) as unknown as typeof el.scrollTo
}

describe('capsule overflow arrows', () => {
  afterEach(() => cleanup())

  it('shows a glass arrow only at an end that has more, and steps the row', async () => {
    const { rerender } = render(
      <CapsuleControl choices={choices} value="one" onChange={() => {}} ariaLabel="Count" testId="count" />,
    )
    const shell = screen.getByTestId('count')
    const scroller = shell.querySelector('.sx-capsule-scroll') as HTMLElement
    stubScroller(scroller, { client: 200, scroll: 600 })
    rerender(<CapsuleControl choices={choices} value="one" onChange={() => {}} ariaLabel="Count" testId="count" size="large" />)
    // In a browser the ResizeObserver reports the new size; here a scroll event asks for a reading.
    scroller.dispatchEvent(new Event('scroll'))
    await act(() => new Promise(resolve => requestAnimationFrame(() => resolve(null))))

    expect(shell.getAttribute('data-size')).toBe('large')
    expect(screen.getByTestId('count-prev').getAttribute('data-visible')).toBe('false')
    expect(screen.getByTestId('count-next').getAttribute('data-visible')).toBe('true')
    expect(shell.getAttribute('data-right')).toBe('true')

    fireEvent.click(screen.getByTestId('count-next'))
    await act(() => new Promise(resolve => requestAnimationFrame(() => resolve(null))))
    expect(scroller.scrollLeft).toBe(112)
    expect(screen.getByTestId('count-prev').getAttribute('data-visible')).toBe('true')
  })

  it('shows no arrows when the words fit', () => {
    render(<CapsuleControl choices={choices.slice(0, 2)} value="one" onChange={() => {}} ariaLabel="Two" testId="two" />)
    expect(screen.getByTestId('two-prev').getAttribute('data-visible')).toBe('false')
    expect(screen.getByTestId('two-next').getAttribute('data-visible')).toBe('false')
  })

  it('reveals keyboard focus clear of the arrows without changing the choice', () => {
    const change = vi.fn()
    render(<CapsuleControl choices={choices} value="one" onChange={change} ariaLabel="Count" testId="count" />)
    const scroller = screen.getByTestId('count').querySelector('.sx-capsule-scroll') as HTMLElement
    stubScroller(scroller, { client: 200, scroll: 600 })
    const item = screen.getByText('Four')
    vi.spyOn(item, 'getBoundingClientRect').mockReturnValue(new DOMRect(175, 0, 60, 40))
    Object.defineProperty(item, 'offsetWidth', { value: 60 })
    fireEvent.focus(item)
    expect(scroller.scrollLeft).toBe(79)
    expect(change).not.toHaveBeenCalled()
  })
})
