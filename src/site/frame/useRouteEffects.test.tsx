import { renderHook } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import { parseSiteRoute } from './routeState'
import { useRouteEffects } from './useRouteEffects'

describe('useRouteEffects', () => {
  beforeEach(() => {
    localStorage.clear()
    document.title = ''
  })

  it('syncs document title with screen title and channel badge', () => {
    const { rerender } = renderHook(
      ({ path, channel }: { path: string; channel: 'stable' | 'beta' | 'dev' }) =>
        useRouteEffects({
          route: parseSiteRoute(path),
          channel,
          installedCourses: [],
          matchedRouteCourse: null,
        }),
      { initialProps: { path: '/', channel: 'stable' as 'stable' | 'beta' | 'dev' } },
    )
    expect(document.title).toBe('Syntax')

    rerender({ path: '/library', channel: 'beta' })
    expect(document.title).toBe('Library · Syntax (Beta)')
  })
})
