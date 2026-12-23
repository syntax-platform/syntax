import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { memoryLocation } from 'wouter/memory-location'
import {
  getSiteCourses,
  resetSiteExtensionsForTest,
} from '../courses'
import { SiteApp } from './site-app-warm'
import { SiteWithCourses } from './testCourses'
import { resetPartsRegistry } from '../slots/registry'
import { resetHasEverHadCourseForTest } from '../welcome/hadCourse'
import { resetAccountStoreForTest, syncClerkUser } from '../account'

const SITE_SOURCE_FILES = import.meta.glob('../**/*.{ts,tsx,js,jsx,css}', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>

function resolveRelativePosix(fromFile: string, specifier: string): string {
  const baseParts = fromFile.split('/')
  baseParts.pop()
  for (const part of specifier.split('/')) {
    if (!part || part === '.') continue
    if (part === '..') {
      baseParts.pop()
    } else {
      baseParts.push(part)
    }
  }
  return baseParts.join('/')
}

function mockMatchMedia() {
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
}

beforeEach(() => {
  mockMatchMedia()
  localStorage.clear()
  sessionStorage.clear()
  resetHasEverHadCourseForTest()
  resetSiteExtensionsForTest()
  window.scrollTo = vi.fn()
  resetPartsRegistry()
})

afterEach(() => {
  cleanup()
  resetPartsRegistry()
  vi.restoreAllMocks()
})

/** Types alone, which a build leaves out, from the one file that says what an admin can ask the server. */
const ADMIN_TYPES = "export type * from '../../../server/src/admin/contract'"

describe('Clean slate isolation: no import in src/site/ reaches outside it', () => {
  it('ensures every relative import inside src/site/ stays within src/site/', () => {
    const entries = Object.entries(SITE_SOURCE_FILES)
    expect(entries.length).toBeGreaterThan(20)

    const importPattern = /(?:from\s+|import\s*\(|import\s+)['"]([^'"]+)['"]/g
    const escaping: string[] = []

    for (const [globKey, source] of entries) {
      // globKey starts with "../" relative to src/site/__tests__/ -> strip leading "../" to get path inside src/site/
      const siteRelPath = `src/site/${globKey.replace(/^\.\.\//, '')}`
      const own = globKey === '../admin/contract.ts' ? source.replace(ADMIN_TYPES, '') : source
      let match: RegExpExecArray | null
      while ((match = importPattern.exec(own)) !== null) {
        const specifier = match[1]
        if (!specifier || !specifier.startsWith('.')) continue
        const resolved = resolveRelativePosix(siteRelPath, specifier)
        if (!resolved.startsWith('src/site/')) {
          escaping.push(`${siteRelPath} -> ${specifier} (${resolved})`)
        }
      }
    }

    expect(escaping).toEqual([])
  })
})

describe("A new account shows each screen's empty state", () => {
  it("starts with no courses, and Syntax's own waiting to be added", () => {
    const snapshot = getSiteCourses()
    expect(snapshot.courses).toEqual([])
    // Syntax's own courses are there to add for everyone.
    expect(snapshot.available.length).toBeGreaterThan(0)
    expect(snapshot.available.every(course => course.isSample)).toBe(true)
    expect(snapshot.extensions).toEqual([])
  })

  it("points Add to Community for lessons, and shows designed empty states on Home, Library and Extensions", () => {
    syncClerkUser({ uid: 'clean-slate-user', displayName: 'Ada', firstName: 'Ada', provider: 'clerk' })
    const homeLoc = memoryLocation({ path: '/' })
    render(<SiteApp channelOverride="stable" routerHook={homeLoc.hook} />)
    expect(screen.getByTestId('page-home')).toBeTruthy()
    expect(screen.getByTestId('home-stage').dataset.status).toBe('empty')
    expect(screen.getByTestId('home-lead').textContent).toContain('Start Here')
    cleanup()

    // Library
    const libLoc = memoryLocation({ path: '/library' })
    render(<SiteApp channelOverride="stable" routerHook={libLoc.hook} />)
    expect(screen.getByTestId('page-library')).toBeTruthy()
    // Syntax's own courses stand here to start with, and nothing says they are yours.
    expect(within(screen.getByTestId('library-group-offered')).getAllByTestId('library-course-row').length).toBeGreaterThan(3)
    expect(screen.queryByTestId('library-group-shown')).toBeNull()
    cleanup()

    // Add
    const addLoc = memoryLocation({ path: '/add' })
    render(<SiteApp channelOverride="stable" routerHook={addLoc.hook} />)
    expect(screen.getByTestId('page-add')).toBeTruthy()
    // Lessons are found on Community; Add says where.
    expect(screen.getByTestId('add-browse-community')).toBeTruthy()
    cleanup()

    // Extensions
    const extLoc = memoryLocation({ path: '/settings/courses' })
    render(<SiteApp channelOverride="stable" routerHook={extLoc.hook} />)
    expect(screen.getByTestId('extensions-state-empty')).toBeTruthy()
    resetAccountStoreForTest()
  })
})
