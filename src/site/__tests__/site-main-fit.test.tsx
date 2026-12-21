import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render } from '@testing-library/react'
import { memoryLocation } from 'wouter/memory-location'
import { SiteWithCourses } from './testCourses'

// The pages made to fit the window are named by the frame from the route, once (plan/blueprints/page-fit.md).

beforeEach(() => {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: vi.fn().mockImplementation((query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  })
  window.scrollTo = vi.fn()
})

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

function mainAt(path: string): string {
  const { hook } = memoryLocation({ path })
  const { container } = render(<SiteWithCourses channelOverride="dev" routerHook={hook} />)
  return container.ownerDocument.getElementById('site-main-content')?.className ?? ''
}

describe('pages that fit the window', () => {
  it('gives the Library the fitted margins', () => {
    expect(mainAt('/library')).toBe('sx-site-main sx-site-main-fit')
  })

  it('leaves Home its own Board and Profile as it was', () => {
    expect(mainAt('/')).toBe('sx-site-main sx-site-main-home')
    cleanup()
    expect(mainAt('/profile')).toBe('sx-site-main')
  })
})
