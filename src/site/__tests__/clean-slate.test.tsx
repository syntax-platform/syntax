import { realCourses } from '../courses/realCourses'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { memoryLocation } from 'wouter/memory-location'
import {
  areSamplesEnabled,
  getSiteCourses,
  resetSiteExtensionsForTest,
  setSamplesEnabledForTest,
} from '../courses'
import { SiteApp } from './site-app-warm'
import { resetPartsRegistry } from '../slots/registry'
import { resetHasEverHadCourseForTest } from '../welcome/welcomeRule'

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
  setSamplesEnabledForTest(null)
  window.scrollTo = vi.fn()
  resetPartsRegistry()
})

afterEach(() => {
  cleanup()
  resetPartsRegistry()
  setSamplesEnabledForTest(null)
  vi.restoreAllMocks()
})

describe('Clean slate isolation: no import in src/site/ reaches outside it', () => {
  it('ensures every relative import inside src/site/ stays within src/site/', () => {
    const entries = Object.entries(SITE_SOURCE_FILES)
    expect(entries.length).toBeGreaterThan(20)

    const importPattern = /(?:from\s+|import\s*\(|import\s+)['"]([^'"]+)['"]/g
    const escaping: string[] = []

    for (const [globKey, source] of entries) {
      // globKey starts with "../" relative to src/site/__tests__/ -> strip leading "../" to get path inside src/site/
      const siteRelPath = `src/site/${globKey.replace(/^\.\.\//, '')}`
      let match: RegExpExecArray | null
      while ((match = importPattern.exec(source)) !== null) {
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

describe('Real build without samples shows each screen empty state', () => {
  it('keeps samples off by default: only the demo account turns them on', () => {
    expect(areSamplesEnabled()).toBe(false)
    const snapshot = getSiteCourses()
    expect(snapshot.samplesEnabled).toBe(false)
    expect(snapshot.courses).toEqual([])
    // Syntax's own courses are there to add for everyone, demo or not.
    expect(snapshot.available.length).toBeGreaterThan(0)
    expect(snapshot.available.every(course => course.isSample)).toBe(true)
    expect(snapshot.extensions).toEqual([])
  })

  it("offers Syntax's courses on Home and Add, and shows designed empty states in Library and Extensions", () => {
    // First visit to / without samples shows onboarding; skipping leads to Home empty state
    const homeLoc = memoryLocation({ path: '/' })
    render(<SiteApp channelOverride="stable" routerHook={homeLoc.hook} />)
    expect(screen.getByTestId('page-welcome')).toBeTruthy()
    fireEvent.click(screen.getByTestId('onboarding-skip'))
    expect(screen.getByTestId('page-home')).toBeTruthy()
    // Signed out with nothing saved: the first lesson of one of Syntax's courses, no days tile and
    // no Your progress (owner, 2026-12-08).
    expect(screen.getByTestId('home-lead-verb').textContent).toBe('Start')
    expect(screen.queryByTestId('home-days')).toBeNull()
    expect(screen.queryByTestId('stats-island')).toBeNull()
    expect(document.body.textContent).not.toContain('Analytic Geometry')
    expect(document.body.textContent).not.toContain('Thinking in Code')
    cleanup()

    // Library
    const libLoc = memoryLocation({ path: '/library' })
    render(<SiteApp channelOverride="stable" routerHook={libLoc.hook} />)
    expect(screen.getByTestId('page-library')).toBeTruthy()
    expect(screen.getByTestId('library-empty')).toBeTruthy()
    expect(screen.getByTestId('library-add-class')).toBeTruthy()
    expect(screen.getByTestId('library-add-course')).toBeTruthy()
    expect(screen.queryByTestId('library-course-card')).toBeNull()
    cleanup()

    // Add
    const addLoc = memoryLocation({ path: '/add' })
    render(<SiteApp channelOverride="stable" routerHook={addLoc.hook} />)
    expect(screen.getByTestId('page-add')).toBeTruthy()
    // Every one of Syntax's courses can be found here, with no account and no demo.
    for (const id of realCourses().keys()) expect(screen.getByTestId(`add-card-${id}`)).toBeTruthy()
    cleanup()

    // Extensions
    const extLoc = memoryLocation({ path: '/settings/extensions' })
    render(<SiteApp channelOverride="stable" routerHook={extLoc.hook} />)
    expect(screen.getByTestId('page-extensions')).toBeTruthy()
    expect(screen.getByTestId('extensions-state-empty')).toBeTruthy()
    expect(screen.getByText('Nothing Added Yet')).toBeTruthy()
  })
})

describe('Samples appear only with the flag and every sample is marked', () => {
  it('puts courses in the Library only in the demo, and every course is a real one', () => {
    const withoutSamples = getSiteCourses({ samples: false })
    expect(withoutSamples.courses).toHaveLength(0)

    const withSamples = getSiteCourses({ samples: true })
    expect(withSamples.samplesEnabled).toBe(true)
    expect(withSamples.allKnown.map(course => course.id).sort()).toEqual([...realCourses().keys()].sort())

    const forbiddenOldNames = [
      'Analytic Geometry',
      'Thinking in Code',
      'MPM2D',
      'Scientific Thinking',
      'Winning with Probability',
    ]

    for (const course of withSamples.allKnown) {
      expect(course.isSample).toBe(true)
      expect(course.lessons.length).toBeGreaterThan(0)
      expect(course.quietLine.length).toBeGreaterThan(0)
      expect(course.cover.description.length).toBeGreaterThan(0)
      for (const oldName of forbiddenOldNames) {
        expect(course.name).not.toContain(oldName)
      }
    }

    // Extensions stays empty even when samples are enabled until something is added on this device
    expect(withSamples.extensions).toEqual([])
  })

  it('opens the quiet remake page for courses and lessons with working links back', () => {
    const loc = memoryLocation({ path: '/library', record: true })
    render(<SiteApp channelOverride="dev" routerHook={loc.hook} samplesOverride={true} />)

    const firstCard = screen.getAllByTestId('library-course-card')[0]!
    fireEvent.click(firstCard)

    expect(screen.getByTestId('page-course')).toBeTruthy()
    // F2: Sema no longer stands beside the course cover (UI-FINAL SM1, 2026-12-08)
    expect(screen.queryByTestId('remake-sema')).toBeNull()
    // The course page shows the course, not the remake notice
    expect(screen.queryByText(/lesson player is being remade/)).toBeNull()
    expect(screen.getByTestId('course-progress-line').textContent).toMatch(/lesson/)

    // Opening a lesson opens the quiet fullscreen lesson remake page with a single quiet back link
    fireEvent.click(screen.getByTestId('course-primary-action'))
    expect(screen.getByTestId('page-lesson-remake')).toBeTruthy()
    expect(screen.getByTestId('lesson-page')).toBeTruthy()
    expect(screen.queryByTestId('lesson-remake-notice')).toBeNull()
    expect(screen.queryByTestId('lesson-ask')).toBeNull()
    expect(screen.getByTestId('remake-back-course')).toBeTruthy()

    // Close returns to the course; the frame's Library tab returns to Library cleanly
    // (the page itself no longer repeats "Back to Library", F2)
    fireEvent.click(screen.getByTestId('remake-back-course'))
    expect(screen.getByTestId('page-course')).toBeTruthy()
    expect(screen.queryByTestId('remake-back-library')).toBeNull()
    fireEvent.click(within(screen.getByTestId('desktop-bar')).getByRole('link', { name: 'Library' }))
    expect(screen.getByTestId('page-library')).toBeTruthy()
  })
})
