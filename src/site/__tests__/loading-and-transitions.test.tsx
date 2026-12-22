import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  preloadRoute,
  registerPageFiles,
  resetRoutePreloaders,
  routeKeyForPath,
  routePreloadProps,
} from '../frame/routePreload'
import { Arrive } from '../ui/loading'

describe('route preloading', () => {
  beforeEach(() => {
    resetRoutePreloaders()
  })

  afterEach(() => {
    resetRoutePreloaders()
    vi.restoreAllMocks()
  })

  it('maps every app path to its route preload key', () => {
    expect(routeKeyForPath('/')).toBe('home')
    expect(routeKeyForPath('/library')).toBe('library')
    expect(routeKeyForPath('/profile')).toBe('profile')
    expect(routeKeyForPath('/profile/statistics')).toBe('profile')
    expect(routeKeyForPath('/settings')).toBe('settings')
    expect(routeKeyForPath('/settings/general')).toBe('settings')
    expect(routeKeyForPath('/community')).toBe('community')
    expect(routeKeyForPath('/community/course/curves')).toBe('community')
    expect(routeKeyForPath('/create')).toBe('create')
    expect(routeKeyForPath('/create/edit/abc')).toBe('create-edit')
    expect(routeKeyForPath('/course/curves')).toBe('course')
    expect(routeKeyForPath('/course/curves/lesson/intro')).toBe('course')
    expect(routeKeyForPath('/add')).toBe('add')
    expect(routeKeyForPath('/whats-new')).toBe('whats-new')
    expect(routeKeyForPath('/search')).toBe('search')
  })

  it('triggers preloading on non-touch pointer hover and keyboard focus, and skips while offline', () => {
    const settingsPreload = vi.fn(() => Promise.resolve())
    registerPageFiles({ settings: [{ preload: settingsPreload, isReady: () => false }] })

    function TestNavLink() {
      return (
        <a href="/settings" {...routePreloadProps('/settings')}>
          Settings
        </a>
      )
    }

    render(<TestNavLink />)
    const link = screen.getByRole('link', { name: 'Settings' })

    // Touch pointerenter is ignored so mobile taps do not fire extra work.
    fireEvent.pointerEnter(link, { pointerType: 'touch' })
    expect(settingsPreload).not.toHaveBeenCalled()

    fireEvent.pointerEnter(link, { pointerType: 'mouse' })
    expect(settingsPreload).toHaveBeenCalledTimes(1)

    fireEvent.focus(link)
    expect(settingsPreload).toHaveBeenCalledTimes(2)

    const onlineSpy = vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false)
    preloadRoute('/settings')
    expect(settingsPreload).toHaveBeenCalledTimes(2)
    onlineSpy.mockRestore()
  })
})

describe('Arrive', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  const pass = (ms: number) => act(() => void vi.advanceTimersByTime(ms))
  const show = (state: 'here' | 'coming' | 'failed', onTryAgain?: () => void) => (
    <Arrive state={state} testId="wait" onTryAgain={onTryAgain}>{() => <p>The course</p>}</Arrive>
  )

  it('shows what is here at once, and swaps a wait too short to be seen without a pause', () => {
    const { rerender } = render(show('here'))
    expect(screen.getByText('The course')).toBeTruthy()
    rerender(show('coming'))
    expect(screen.queryByText('The course')).toBeNull()
    pass(100)
    rerender(show('here'))
    expect(screen.getByText('The course')).toBeTruthy()
    expect(screen.queryByTestId('wait')).toBeNull()
  })

  it('keeps a wait that was seen long enough not to blink', () => {
    const { rerender } = render(show('coming'))
    pass(200)
    rerender(show('here'))
    expect(screen.getByTestId('wait')).toBeTruthy()
    pass(420)
    expect(screen.getByTestId('wait').hasAttribute('data-leaving')).toBe(true)
    pass(200)
    expect(screen.queryByTestId('wait')).toBeNull()
    expect(screen.getByText('The course')).toBeTruthy()
  })

  it('says so when it is slow, then offers a way out, and says on the spot when it failed', () => {
    const again = vi.fn()
    const { rerender } = render(show('coming', again))
    pass(3900)
    expect(screen.getByTestId('wait').textContent).toBe('')
    pass(200)
    expect(screen.getByText('This is taking longer than usual.')).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Try Again' })).toBeNull()
    pass(8000)
    fireEvent.click(screen.getByRole('button', { name: 'Try Again' }))
    expect(again).toHaveBeenCalledTimes(1)
    rerender(show('failed', again))
    pass(10)
    pass(200)
    expect(screen.getByRole('alert').textContent).toContain('Could Not Be Loaded')
    fireEvent.click(screen.getByRole('button', { name: 'Try Again' }))
    expect(again).toHaveBeenCalledTimes(2)
  })
})
