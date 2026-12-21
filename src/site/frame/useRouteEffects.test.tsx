import { renderHook } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { parseSiteRoute } from './routeState'
import { useRouteEffects } from './useRouteEffects'

describe('useRouteEffects', () => {
  beforeEach(() => {
    localStorage.clear()
    document.title = ''
  })

  it('syncs document title with screen title and channel badge', () => {
    const onClearSearch = vi.fn()
    const { rerender } = renderHook(
      ({ path, channel }: { path: string; channel: 'stable' | 'beta' | 'dev' }) =>
        useRouteEffects({
          route: parseSiteRoute(path),
          searchString: '',
          channel,
          installedCourses: [],
          searchLessons: [],
          matchedRouteCourse: null,
          onClearSearch,
        }),
      { initialProps: { path: '/', channel: 'stable' as 'stable' | 'beta' | 'dev' } },
    )
    expect(document.title).toBe('Syntax')

    rerender({ path: '/library', channel: 'beta' })
    expect(document.title).toBe('Library · Syntax (Beta)')
  })

  it('preserves search text between Library and a course, and clears it when leaving elsewhere', () => {
    const onClearSearch = vi.fn()
    const { rerender } = renderHook(
      ({ path }: { path: string }) =>
        useRouteEffects({
          route: parseSiteRoute(path),
          searchString: '',
          channel: 'stable',
          installedCourses: [],
          searchLessons: [],
          matchedRouteCourse: null,
          onClearSearch,
        }),
      { initialProps: { path: '/library' } },
    )

    rerender({ path: '/course/algebra-1' })
    expect(onClearSearch).not.toHaveBeenCalled()

    rerender({ path: '/library' })
    expect(onClearSearch).not.toHaveBeenCalled()

    rerender({ path: '/settings' })
    expect(onClearSearch).toHaveBeenCalledTimes(1)
  })
})
