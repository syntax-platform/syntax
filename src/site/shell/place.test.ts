import { act, renderHook, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { goBack, openHome, parentOf, useHomeOpen, useSitePlace } from './place'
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
