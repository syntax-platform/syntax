import { renderHook } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { placeOf, useTravel, wayBetween } from '../shell/travel'

afterEach(() => {
  Reflect.deleteProperty(document, 'startViewTransition')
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

  it('names the move while it plays and cleans up after it', async () => {
    let end = () => {}
    const finished = new Promise<void>(resolve => { end = resolve })
    Object.assign(document, {
      startViewTransition: (change: () => void) => {
        change()
        return { ready: Promise.resolve(), finished }
      },
    })
    const { navigate, travel } = travelWith(true)
    travel('/library')
    expect(navigate).toHaveBeenCalledTimes(1)
    expect(document.documentElement.dataset.travel).toBe('into')
    end()
    await vi.waitFor(() => expect(document.documentElement.dataset.travel).toBeUndefined())
  })
})
