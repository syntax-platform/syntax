import { act, renderHook, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cameByHand, goBack, openHome, parentOf, setMover, useHomeOpen, useSitePlace } from './place'
import { wayBetween } from './travel'

const here = () => renderHook(() => ({ path: useSitePlace()[0], go: useSitePlace()[1] as (to: string, options?: object) => void, open: useHomeOpen() })).result

describe('The way back', () => {
  beforeEach(() => act(() => window.history.replaceState({ steps: 0 }, '', '/library')))

  it('leads to the page you were on before, and nowhere else', async () => {
    const place = here()
    act(() => place.current.go('/community'))
    act(() => place.current.go('/settings'))
    const otherwise = vi.fn()
    act(() => goBack(otherwise))
    await waitFor(() => expect(place.current.path).toBe('/community'))
    act(() => goBack(otherwise))
    await waitFor(() => expect(place.current.path).toBe('/library'))
    expect(otherwise).not.toHaveBeenCalled()
    // Someone who came straight here has no page behind them.
    act(() => goBack(otherwise))
    expect(otherwise).toHaveBeenCalledOnce()
  })

  it('takes one lesson after another as one stay in the course', async () => {
    const place = here()
    act(() => place.current.go('/course/a/lesson/1'))
    act(() => place.current.go('/course/a/lesson/2'))
    act(() => goBack(vi.fn()))
    await waitFor(() => expect(place.current.path).toBe('/library'))
  })

  it('opens Home and closes it in the same frame, leaving one step in the history however often', async () => {
    const place = here()
    act(() => place.current.go('/', { open: false }))
    expect(place.current).toMatchObject({ path: '/', open: false })
    const steps = window.history.length
    for (let i = 0; i < 3; i += 1) {
      act(() => openHome(true))
      expect(place.current.open).toBe(true)
      act(() => openHome(false))
      expect(place.current.open).toBe(false)
      await waitFor(() => expect((window.history.state as { open?: boolean }).open).toBeUndefined())
    }
    expect(window.history.length).toBe(steps + 1)
    act(() => goBack(vi.fn()))
    await waitFor(() => expect(place.current.path).toBe('/library'))
  })

  it('from an open Home to a page and back finds Home open', async () => {
    const place = here()
    act(() => place.current.go('/'))
    act(() => place.current.go('/community'))
    expect(place.current.open).toBe(false)
    act(() => goBack(vi.fn()))
    await waitFor(() => expect(place.current).toMatchObject({ path: '/', open: true }))
  })

  it('for someone who came straight to a page is the page above it', () => {
    expect(parentOf('/course/a')).toBe('/library')
    expect(parentOf('/course/a/lesson/1')).toBe('/library?course=a')
    expect(parentOf('/community/course/a')).toBe('/community')
    expect(parentOf('/community')).toBe('/')
    expect(parentOf('/library')).toBe('/')
  })
})

describe('A step the browser has drawn itself', () => {
  const mover = vi.fn((_to: string, show: () => void) => show())
  /** A step back to the Library, as the browser tells of it. */
  const step = (drawn?: boolean) => act(() => {
    // Not the page's own one, which tells of itself.
    History.prototype.replaceState.call(window.history, { steps: 0 }, '', '/library')
    const event = new PopStateEvent('popstate')
    if (drawn !== undefined) Object.defineProperty(event, 'hasUAVisualTransition', { value: drawn })
    window.dispatchEvent(event)
  })
  beforeEach(() => {
    act(() => window.history.replaceState({ steps: 0 }, '', '/library'))
    setMover(mover)
  })
  afterEach(() => {
    setMover(null)
    vi.unstubAllGlobals()
  })

  it('is shown at once, and any other one moves', () => {
    const place = here()
    act(() => place.current.go('/community'))
    mover.mockClear()
    step(true)
    expect(place.current.path).toBe('/library')
    expect(mover).not.toHaveBeenCalled()
    expect(cameByHand()).toBe(true)
    act(() => place.current.go('/community'))
    expect(cameByHand()).toBe(false)
    step(false)
    expect(mover).toHaveBeenCalledOnce()
  })

  it('in a Safari that does not say so is every step but the ones Syntax asked for', async () => {
    vi.stubGlobal('GestureEvent', class {})
    const place = here()
    act(() => place.current.go('/community'))
    mover.mockClear()
    step()
    expect(place.current.path).toBe('/library')
    expect(mover).not.toHaveBeenCalled()
    act(() => place.current.go('/community'))
    act(() => goBack(vi.fn()))
    await waitFor(() => expect(place.current.path).toBe('/library'))
    expect(mover).toHaveBeenCalledOnce()
  })
})

describe('Which way a move goes', () => {
  it('rises out of Home, sinks into it and turns between pages', () => {
    expect(wayBetween('/', '/library')).toBe('sheet')
    expect(wayBetween('/library?course=a', '/')).toBe('sheet')
    expect(wayBetween('/library', '/community')).toBe('across')
  })

  it('stands still on the same page and beside a page that has the window to itself', () => {
    expect(wayBetween('/library', '/library?course=a')).toBeNull()
    expect(wayBetween('/library', '/course/a/lesson/1')).toBeNull()
    expect(wayBetween('/create/edit/a', '/create')).toBeNull()
  })
})
