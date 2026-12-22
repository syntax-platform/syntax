import { renderHook } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { placeOf, useTravel, wayBetween } from '../shell/travel'

afterEach(() => {
  Reflect.deleteProperty(document, 'startViewTransition')
  Reflect.deleteProperty(document.documentElement, 'animate')
  vi.useRealTimers()
  window.history.replaceState(null, '', '/')
})

describe('which way a move goes', () => {
  it('rises from Home, pushes further in, and comes back the way it went', () => {
    expect(wayBetween('/', '/library')).toBe('into')
    expect(wayBetween('/library', '/')).toBe('home')
    expect(wayBetween('/library', '/settings/community')).toBe('ahead')
    expect(wayBetween('/settings/community/courses?q=a', '/library')).toBe('back')
    expect(wayBetween('/library', '/course/waves')).toBe('ahead')
    expect(wayBetween('/course/waves', '/library')).toBe('back')
  })

  it('leaves a move inside one place, and into anything with the window to itself, alone', () => {
    expect(wayBetween('/settings/community', '/settings/community/courses')).toBeNull()
    expect(wayBetween('/settings/courses', '/settings/labs')).toBeNull()
    expect(wayBetween('/library', '/course/waves/lesson/one')).toBeNull()
    expect(wayBetween('/create', '/create/edit/one')).toBeNull()
    expect(placeOf('/library/?course=waves')).toBe('library')
  })
})

describe('moving', () => {
  const travelWith = (on: boolean) => {
    const navigate = vi.fn()
    return { navigate, travel: renderHook(() => useTravel(on, navigate)).result.current }
  }

  it('goes straight there in a browser that cannot show the move', () => {
    const { navigate, travel } = travelWith(true)
    travel('/library')
    expect(navigate).toHaveBeenCalledWith('/library')
    expect(document.documentElement.dataset.travel).toBeUndefined()
  })

  it('names a move from Home while it plays, and never asks the browser to hold pictures of it', () => {
    vi.useFakeTimers()
    const startViewTransition = vi.fn()
    Object.assign(document, { startViewTransition })
    Object.assign(document.documentElement, { animate: vi.fn() })
    const { navigate, travel } = travelWith(true)
    travel('/library')
    expect(navigate).toHaveBeenCalledTimes(1)
    expect(startViewTransition).not.toHaveBeenCalled()
    expect(document.documentElement.dataset).toMatchObject({ travel: 'into', travelFrom: 'home' })
    vi.advanceTimersByTime(1000)
    return vi.waitFor(() => expect(document.documentElement.dataset.travel).toBeUndefined())
  })

  it('pushes one page along with the next where the browser can', async () => {
    window.history.replaceState(null, '', '/library')
    let end = () => {}
    const finished = new Promise<void>(resolve => { end = resolve })
    Object.assign(document, { startViewTransition: (change: () => void) => (change(), { finished }) })
    Object.assign(document.documentElement, { animate: vi.fn() })
    const { navigate, travel } = travelWith(true)
    travel('/settings/community')
    expect(navigate).toHaveBeenCalledTimes(1)
    expect(document.documentElement.dataset.travel).toBe('ahead')
    end()
    await vi.waitFor(() => expect(document.documentElement.dataset.travel).toBeUndefined())
  })
})
