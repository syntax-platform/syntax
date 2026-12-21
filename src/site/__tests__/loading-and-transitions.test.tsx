import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  preloadRoute,
  registerRoutePreloaders,
  resetRoutePreloaders,
  routeKeyForPath,
  routePreloadProps,
} from '../frame/routePreload'
import {
  DEFAULT_SKELETON_DELAY_MS,
  LoadingBlock,
  PAGE_SHAPES,
  PageSkeleton,
} from '../ui/loading'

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
    expect(routeKeyForPath('/settings/community')).toBe('community')
    expect(routeKeyForPath('/settings/community/discover')).toBe('community')
    expect(routeKeyForPath('/community')).toBe('community')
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
    registerRoutePreloaders({ settings: settingsPreload })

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

describe('PageSkeleton and LoadingBlock', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
  })

  it('waits 150ms before becoming visible to avoid sub-150ms flashes, and supports delayMs=0', () => {
    const { rerender } = render(<PageSkeleton shape="library" />)
    const skel = screen.getByTestId('page-loading')
    expect(skel.dataset.visible).toBe('false')

    act(() => {
      vi.advanceTimersByTime(DEFAULT_SKELETON_DELAY_MS - 1)
    })
    expect(skel.dataset.visible).toBe('false')

    act(() => {
      vi.advanceTimersByTime(1)
    })
    expect(skel.dataset.visible).toBe('true')

    rerender(<PageSkeleton shape="library" exiting />)
    expect(screen.getByTestId('page-loading').dataset.exiting).toBe('true')

    rerender(<LoadingBlock height={64} delayMs={0} testId="instant-block" />)
    expect(screen.getByTestId('instant-block').dataset.visible).toBe('true')
  })

  it('renders all 11 screen shapes with accessible status roles', () => {
    expect(PAGE_SHAPES).toEqual([
      'home',
      'library',
      'course',
      'lesson',
      'community',
      'create',
      'settings',
      'profile',
      'search',
      'whats-new',
      'page',
    ])

    for (const shape of PAGE_SHAPES) {
      const { unmount } = render(
        <PageSkeleton shape={shape} delayMs={0} label={`Loading ${shape}`} testId={`skel-${shape}`} />,
      )
      const el = screen.getByTestId(`skel-${shape}`)
      expect(el.getAttribute('role')).toBe('status')
      expect(el.getAttribute('aria-busy')).toBe('true')
      expect(el.dataset.shape).toBe(shape)
      expect(el.dataset.visible).toBe('true')
      unmount()
    }
  })

  it('pauses animation via IntersectionObserver when scrolled off screen', () => {
    let observerCallback: IntersectionObserverCallback | null = null
    class MockIntersectionObserver {
      constructor(cb: IntersectionObserverCallback) {
        observerCallback = cb
      }
      observe = vi.fn()
      disconnect = vi.fn()
      unobserve = vi.fn()
      takeRecords = vi.fn(() => [])
      root = null
      rootMargin = ''
      thresholds = []
    }
    vi.stubGlobal('IntersectionObserver', MockIntersectionObserver)

    render(<PageSkeleton shape="home" delayMs={0} />)
    const skel = screen.getByTestId('page-loading')
    expect(skel.dataset.offscreen).toBeUndefined()

    act(() => {
      observerCallback?.([{ isIntersecting: false } as IntersectionObserverEntry], {} as IntersectionObserver)
    })
    expect(skel.dataset.offscreen).toBe('true')

    act(() => {
      observerCallback?.([{ isIntersecting: true } as IntersectionObserverEntry], {} as IntersectionObserver)
    })
    expect(skel.dataset.offscreen).toBeUndefined()
  })
})
