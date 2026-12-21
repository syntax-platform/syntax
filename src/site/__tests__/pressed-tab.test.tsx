import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { Tab, Tabs } from '../ui/tabs'
import { usePressedTab } from '../frame/usePressedTab'

/** Two tabs, each 100 wide and 50 tall, side by side. */
const PLACES: Record<string, number> = { one: 0, two: 100 }

function Bar({ onPick }: { onPick: (tab: string) => void }) {
  const { held, bind } = usePressedTab(onPick)
  return (
    <Tabs as="nav" active={held ?? 'one'} data-testid="bar" {...bind}>
      <Tab value="one" href="#/one" onPick={() => onPick('one')}>One</Tab>
      <Tab value="two" href="#/two" onPick={() => onPick('two')}>Two</Tab>
    </Tabs>
  )
}

const lit = () => document.querySelector('[data-tab][data-active]')?.getAttribute('data-tab')
const at = (clientX: number, clientY = 25) => ({ pointerId: 1, isPrimary: true, button: 0, clientX, clientY })

describe('A tab bar that answers the finger (usePressedTab)', () => {
  const picked = vi.fn()

  beforeEach(() => {
    picked.mockClear()
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
      const tab = (this as HTMLElement).dataset.tab
      return tab ? new DOMRect(PLACES[tab], 0, 100, 50) : new DOMRect(0, 0, 200, 50)
    })
    render(<Bar onPick={picked} />)
  })

  afterEach(() => {
    cleanup()
    vi.restoreAllMocks()
  })

  it('lights the tab as the finger lands, and picks it once when it lifts', () => {
    const two = screen.getByText('Two')
    fireEvent.pointerDown(two, at(150))
    expect(lit()).toBe('two')
    expect(picked).not.toHaveBeenCalled()
    fireEvent.pointerUp(two, at(150))
    // A finger's click counts its taps, and on a slow phone it may come long after the finger lifted.
    fireEvent.click(two, { detail: 1 })
    expect(picked.mock.calls).toEqual([['two']])
    fireEvent.click(two, { detail: 1 })
    expect(picked).toHaveBeenCalledTimes(2)
  })

  it('follows a finger that slides along the bar, and picks the tab it lifts from', () => {
    const one = screen.getByText('One')
    fireEvent.pointerDown(one, at(50))
    fireEvent.pointerMove(one, at(140))
    expect(lit()).toBe('two')
    fireEvent.pointerUp(one, at(140))
    expect(picked.mock.calls).toEqual([['two']])
  })

  it('picks nothing when the finger leaves the bar, or the press is taken away', () => {
    const two = screen.getByText('Two')
    fireEvent.pointerDown(two, at(150))
    fireEvent.pointerMove(two, at(150, -80))
    expect(lit()).toBe('one')
    fireEvent.pointerUp(two, at(150, -80))
    fireEvent.pointerDown(two, at(150))
    fireEvent.pointerCancel(two, at(150))
    expect(lit()).toBe('one')
    fireEvent.pointerDown(two, at(150))
    fireEvent.blur(window)
    expect(lit()).toBe('one')
    expect(picked).not.toHaveBeenCalled()
  })

  it('hears a quick flick off the bar, whose first move Safari sends to the page under the finger', () => {
    fireEvent.pointerDown(screen.getByText('Two'), at(150))
    fireEvent.pointerMove(document.body, at(150, -250))
    fireEvent.pointerUp(document.body, at(150, -250))
    expect(lit()).toBe('one')
    expect(picked).not.toHaveBeenCalled()
  })

  it('leaves the keyboard alone after a press that slid and so sent no click', () => {
    const two = screen.getByText('Two')
    fireEvent.pointerDown(screen.getByText('One'), at(50))
    fireEvent.pointerMove(two, at(150))
    fireEvent.pointerUp(two, at(150))
    fireEvent.click(two)
    expect(picked).toHaveBeenCalledTimes(2)
  })

  it('takes one finger at a time', () => {
    const two = screen.getByText('Two')
    fireEvent.pointerDown(two, at(150))
    fireEvent.pointerDown(screen.getByText('One'), { ...at(50), pointerId: 2, isPrimary: false })
    expect(lit()).toBe('two')
    fireEvent.pointerUp(two, { ...at(50), pointerId: 2 })
    expect(picked).not.toHaveBeenCalled()
  })

  it('leaves a keyboard click and a press with a modifier key to the tab', () => {
    const two = screen.getByText('Two')
    fireEvent.click(two)
    expect(picked.mock.calls).toEqual([['two']])
    fireEvent.pointerDown(two, { ...at(150), metaKey: true })
    expect(lit()).toBe('one')
  })
})
