async function readSiteCss(relativePath: string): Promise<string> {
  const fsModule = 'node:fs'
  const fs = (await import(/* @vite-ignore */ fsModule)) as {
    readFileSync(fileUrl: URL, encoding: 'utf8'): string
  }
  return fs.readFileSync(new URL(relativePath, import.meta.url), 'utf8')
}
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { memoryLocation } from 'wouter/memory-location'
import {
  DONUT_GAP_PX,
  buildDonutSegments,
} from '../components/donutGeometry'
import { ProgressDonut } from '../components/ProgressDonut'
import {
  computeIntegerPercentages,
  computeLearningStats,
  getSampleLibraryCourses,
  installSiteExtension,
  markCourseLessonFinished,
  siteCoursesToStatInputs,
} from '../courses'
import { HomePage } from '../home/HomePage'
import {
  FIXED_PREVIEW_TODAY,
  SAMPLE_ACTIVITY_RECORDS,
  SAMPLE_COURSES_THREE_IN_PROGRESS,
  SAMPLE_TRY_NEXT_COURSES,
} from '../home/homeFixtures'
import { SiteApp } from '../SiteApp'

function mockMatchMedia(overrides?: { dark?: boolean; phone?: boolean; reducedMotion?: boolean }) {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: vi.fn().mockImplementation((query: string) => ({
      matches: query.includes('prefers-color-scheme: dark')
        ? Boolean(overrides?.dark)
        : query.includes('max-width: 639px')
          ? Boolean(overrides?.phone)
          : query.includes('prefers-reduced-motion: reduce')
            ? Boolean(overrides?.reducedMotion)
            : false,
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
  window.scrollTo = vi.fn()
})

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

describe('F2 donut geometry: angles and gaps sum cleanly to 2*PI', () => {
  const TWO_PI = Math.PI * 2

  it('draws a full continuous ring with zero gap for a single 100% slice', () => {
    const segments = buildDonutSegments([{ id: 'only', count: 12 }])
    expect(segments).toHaveLength(1)
    const seg = segments[0]!
    expect(seg.sweepAngle).toBeCloseTo(TWO_PI, 9)
    expect(seg.gapWidth).toBe(0)
    expect(seg.outerGapAngle).toBe(0)
    expect(seg.innerGapAngle).toBe(0)
    expect(seg.pathD).not.toContain('NaN')
    expect(seg.pathD.startsWith('M ')).toBe(true)
  })

  it.each([
    { name: '3 courses (3, 2, 2)', counts: [3, 2, 2] },
    { name: '5 categories (36, 26, 16, 13, 9)', counts: [36, 26, 16, 13, 9] },
    { name: '6 subjects (25, 17, 12, 11, 11, 20)', counts: [25, 17, 12, 11, 11, 20] },
    { name: 'dominant > 50% slice (75, 25)', counts: [75, 25] },
    { name: 'tiny sliver (99, 1)', counts: [99, 1] },
  ])('sums sweeps and parallel gaps to 2*PI for $name', ({ counts }) => {
    const segments = buildDonutSegments(counts.map((count, i) => ({ id: `s-${i}`, count })))
    expect(segments).toHaveLength(counts.length)

    const sweepSum = segments.reduce((sum, s) => sum + s.sweepAngle, 0)
    expect(sweepSum).toBeCloseTo(TWO_PI, 9)

    const outerSum = segments.reduce((sum, s) => sum + s.outerEdgeSweep + s.outerGapAngle, 0)
    expect(outerSum).toBeCloseTo(TWO_PI, 9)

    const innerSum = segments.reduce((sum, s) => sum + s.innerEdgeSweep + s.innerGapAngle, 0)
    expect(innerSum).toBeCloseTo(TWO_PI, 9)

    // Segments start at 12 o'clock (-PI/2) and chain contiguously clockwise.
    expect(segments[0]!.startAngle).toBeCloseTo(-Math.PI / 2, 9)
    for (let i = 1; i < segments.length; i += 1) {
      expect(segments[i]!.startAngle).toBeCloseTo(segments[i - 1]!.endAngle, 9)
    }
    expect(segments[segments.length - 1]!.endAngle).toBeCloseTo(Math.PI * 1.5, 9)

    for (const seg of segments) {
      expect(seg.pathD).not.toContain('NaN')
      expect(seg.gapWidth).toBeGreaterThan(0)
      expect(seg.gapWidth).toBeLessThanOrEqual(DONUT_GAP_PX + 1e-6)
    }
  })
})

describe('F2 legend percentages sum to 100 and grouping follows course/subject rule', () => {
  it.each([
    [1, 1, 1],
    [3, 2, 2],
    [36, 26, 16, 13, 9],
    [99, 1, 1],
    [7, 7, 7, 7, 7, 7, 7],
    [10],
  ])('returns integer percentages summing to 100 for %j', (...counts) => {
    const pcts = computeIntegerPercentages(counts)
    expect(pcts).toHaveLength(counts.length)
    expect(pcts.every(p => Number.isInteger(p) && p >= 1)).toBe(true)
    expect(pcts.reduce((sum, p) => sum + p, 0)).toBe(100)
  })

  it('groups by course when 5 or fewer courses have finishes and by subject when more than 5 do', () => {
    const threeStats = computeLearningStats({
      courses: SAMPLE_COURSES_THREE_IN_PROGRESS,
      activityRecords: SAMPLE_ACTIVITY_RECORDS,
      todayKey: FIXED_PREVIEW_TODAY,
    })
    expect(threeStats.donut.mode).toBe('course')
    expect(threeStats.donut.slices).toHaveLength(3)
    expect(threeStats.donut.slices.reduce((sum, s) => sum + s.percentage, 0)).toBe(100)

    const fortyCourses = siteCoursesToStatInputs(getSampleLibraryCourses())
    const fortyStats = computeLearningStats({
      courses: fortyCourses,
      activityRecords: SAMPLE_ACTIVITY_RECORDS,
      todayKey: FIXED_PREVIEW_TODAY,
    })
    expect(fortyStats.donut.mode).toBe('subject')
    expect(fortyStats.donut.slices.length).toBeLessThanOrEqual(6)
    expect(fortyStats.donut.slices.reduce((sum, s) => sum + s.percentage, 0)).toBe(100)
    expect(fortyStats.donut.slices.reduce((sum, s) => sum + s.count, 0)).toBe(
      fortyStats.lessonsFinished,
    )
  })

  it('renders legend percentages that sum to 100 and supports hover/tap highlight with centre readout', () => {
    const stats = computeLearningStats({
      courses: SAMPLE_COURSES_THREE_IN_PROGRESS,
      activityRecords: SAMPLE_ACTIVITY_RECORDS,
      todayKey: FIXED_PREVIEW_TODAY,
    })
    render(<ProgressDonut donut={stats.donut} />)

    const legend = screen.getByTestId('donut-legend')
    const pctNodes = Array.from(legend.querySelectorAll('.sx-donut-pct'))
    const pctSum = pctNodes.reduce((sum, el) => sum + Number.parseInt(el.textContent || '0', 10), 0)
    expect(pctSum).toBe(100)

    expect(screen.getByTestId('donut-center-count').textContent).toBe('7')
    expect(screen.getByTestId('donut-center-label').textContent).toBe('lessons')

    const firstRow = screen.getByTestId('donut-legend-row-sample-curves-and-motion')
    fireEvent.click(firstRow)
    expect(screen.getByTestId('donut-center-count').textContent).toBe('3')
    expect(screen.getByTestId('donut-center-label').textContent).toBe('Curves in Motion')
    expect(screen.getByTestId('donut-segment-sample-curves-and-motion').getAttribute('class')).toContain(
      'is-active',
    )
    expect(screen.getByTestId('donut-segment-sample-patterns-in-sound').getAttribute('class')).toContain(
      'is-dimmed',
    )

    // Clicking again unpins and restores total
    fireEvent.click(firstRow)
    expect(screen.getByTestId('donut-center-count').textContent).toBe('7')
    expect(screen.getByTestId('donut-center-label').textContent).toBe('lessons')
  })
})

describe('F2 donut states: empty, loading, and failed', () => {
  it('shows a quiet empty ring and one line when there are no finishes yet', () => {
    render(
      <HomePage
        firstName="Ada"
        signedIn={true}
        onNavigate={vi.fn()}
        fixture={{
          firstName: 'Ada',
          signedIn: true,
          courses: SAMPLE_COURSES_THREE_IN_PROGRESS.map(c => ({
            ...c,
            completedLessons: 0,
            hasOpenedLesson: true,
          })),
          tryNext: SAMPLE_TRY_NEXT_COURSES,
          todayKey: FIXED_PREVIEW_TODAY,
          activityRecords: [],
          activityState: 'empty',
        }}
      />,
    )

    expect(screen.getByTestId('donut-empty')).toBeTruthy()
    expect(screen.getByTestId('donut-center-count').textContent).toBe('0')
    expect(screen.getByTestId('donut-empty-message').textContent).toBe(
      'Finish a lesson to see your progress here.',
    )
  })

  it('shows still loading placeholders and failure recovery state', () => {
    const onRetry = vi.fn()
    const emptyDonut = { mode: 'course' as const, total: 0, slices: [] }
    const { rerender } = render(<ProgressDonut donut={emptyDonut} state="loading" />)

    expect(screen.getByTestId('donut-loading')).toBeTruthy()
    expect(screen.getByText('Loading your progress')).toBeTruthy()

    rerender(<ProgressDonut donut={emptyDonut} state="error" onRetry={onRetry} />)
    expect(screen.getByTestId('donut-error')).toBeTruthy()
    expect(screen.getByText("Progress couldn't be loaded.")).toBeTruthy()
    fireEvent.click(screen.getByTestId('donut-retry-button'))
    expect(onRetry).toHaveBeenCalledTimes(1)
  })
})

describe('F2 dashboard islands and responsive phone stacking', () => {
  it('renders Home sections inside island cards in blueprint order while keeping F1 features', () => {
    render(
      <HomePage
        firstName="Ada"
        signedIn={true}
        onNavigate={vi.fn()}
        fixture={{
          firstName: 'Ada',
          signedIn: true,
          courses: SAMPLE_COURSES_THREE_IN_PROGRESS,
          tryNext: SAMPLE_TRY_NEXT_COURSES,
          todayKey: FIXED_PREVIEW_TODAY,
          activityRecords: SAMPLE_ACTIVITY_RECORDS,
          activityState: 'ready',
        }}
      />,
    )

    const page = screen.getByTestId('page-home')
    const orderedTestIds = [
      'home-greeting',
      'home-streak',
      'home-continue-island',
      'home-also-in-progress',
      'home-stats-island',
      'home-try-next',
    ]
    const elements = orderedTestIds.map(id => screen.getByTestId(id))

    // Confirm DOM order matches blueprint order
    for (let i = 1; i < elements.length; i += 1) {
      const relation = elements[i - 1]!.compareDocumentPosition(elements[i]!)
      expect(Boolean(relation & Node.DOCUMENT_POSITION_FOLLOWING)).toBe(true)
    }

    // Confirm island class is applied to dashboard cards and F1 elements are kept
    for (const el of elements.slice(1)) {
      expect(el.className).toContain('sx-island')
    }
    expect(page.querySelector('.sx-home-welcome-tab')).toBeTruthy()
    expect(page.querySelector('[data-sema-renderer="pixel"]')).toBeTruthy()
    expect(screen.getAllByTestId('course-progress-plate').length).toBeGreaterThan(0)
  })

  it('stacks the islands and internal stats grid to one column at phone width', async () => {
    mockMatchMedia({ phone: true })
    render(
      <HomePage
        firstName="Ada"
        signedIn={true}
        onNavigate={vi.fn()}
        fixture={{
          firstName: 'Ada',
          signedIn: true,
          courses: SAMPLE_COURSES_THREE_IN_PROGRESS,
          tryNext: SAMPLE_TRY_NEXT_COURSES,
          todayKey: FIXED_PREVIEW_TODAY,
          activityRecords: SAMPLE_ACTIVITY_RECORDS,
          activityState: 'ready',
        }}
      />,
    )

    expect(screen.getByTestId('home-stats-island-grid')).toBeTruthy()
    expect(screen.getByTestId('progress-donut')).toBeTruthy()

    // Verify stylesheet responsive rules explicitly stack the 2-column stats grid and resize the donut on phones
    const donutCss = await readSiteCss('../components/progressDonut.css')
    const islandCss = await readSiteCss('../ui/island/island.css')
    const homeCss = await readSiteCss('../home/home.css')
    expect(donutCss).toMatch(/@media\s*\(max-width:\s*859px\)[\s\S]*?\.sx-stats-grid\s*\{[\s\S]*?grid-template-columns:\s*1fr/)
    expect(donutCss).not.toMatch(/\.sx-island\s*\{/)
    expect(islandCss).toMatch(/@media\s*\(max-width:\s*639px\)[\s\S]*?\.sx-island\s*\{[\s\S]*?padding:\s*18px/)
    expect(donutCss).toMatch(/@media\s*\(max-width:\s*639px\)[\s\S]*?\.sx-donut-stage\s*\{[\s\S]*?width:\s*152px;[\s\S]*?height:\s*152px/)
    expect(homeCss).toMatch(/@media\s*\(max-width:\s*639px\)[\s\S]*?\.sx-home-lead\s*\{[\s\S]*?flex-direction:\s*column/)
  })
})

describe('F2 single data source: Home and Profile totals agree', () => {
  function readDisplayedStats(container: HTMLElement) {
    const keys = [
      'lessonsFinished',
      'totalLessons',
      'coursesInLibrary',
      'coursesInProgress',
      'coursesNotStarted',
      'coursesFinished',
    ] as const
    const values: Record<string, string> = {}
    for (const key of keys) {
      values[key] =
        container.querySelector(`[data-testid="stat-value-${key}"]`)?.textContent?.trim() ?? ''
    }
    const slices = Array.from(container.querySelectorAll('.sx-donut-legend-row')).map(row => ({
      label: row.querySelector('.sx-donut-label')?.textContent?.trim() ?? '',
      pct: row.querySelector('.sx-donut-pct')?.textContent?.trim() ?? '',
    }))
    return { values, slices }
  }

  it('shows identical totals and donut breakdown on Home and Profile with 40 sample courses', () => {
    const homeLoc = memoryLocation({ path: '/' })
    const homeRender = render(
      <SiteApp channelOverride="dev" routerHook={homeLoc.hook} samplesOverride={true} />,
    )
    const homeStats = readDisplayedStats(homeRender.container)
    homeRender.unmount()

    const profileLoc = memoryLocation({ path: '/profile' })
    const profileRender = render(
      <SiteApp channelOverride="dev" routerHook={profileLoc.hook} samplesOverride={true} />,
    )
    const profileStats = readDisplayedStats(profileRender.container)

    expect({
      lessonsFinished: profileStats.values.lessonsFinished,
      totalLessons: profileStats.values.totalLessons,
      coursesInLibrary: profileStats.values.coursesInLibrary,
      coursesInProgress: profileStats.values.coursesInProgress,
    }).toEqual({
      lessonsFinished: homeStats.values.lessonsFinished,
      totalLessons: homeStats.values.totalLessons,
      coursesInLibrary: homeStats.values.coursesInLibrary,
      coursesInProgress: homeStats.values.coursesInProgress,
    })
    expect(homeStats.slices).toEqual(profileStats.slices)
    expect(Number(homeStats.values.lessonsFinished)).toBeGreaterThan(0)
    expect(homeStats.slices.length).toBeGreaterThan(0)
  })

  it('shows identical totals and donut breakdown on Home and Profile with real device-stored courses', () => {
    installSiteExtension({
      id: 'device-geometry',
      kind: 'course',
      name: 'Analytic Geometry',
      subject: 'Math',
      author: 'Syntax',
      quietLine: 'Slopes and straight lines.',
      cover: { hue: 'blue', art: 'slope', description: 'Blue grid with line' },
      lessons: [
        { id: 'g-1', name: 'Slope' },
        { id: 'g-2', name: 'Midpoint' },
        { id: 'g-3', name: 'Distance' },
        { id: 'g-4', name: 'Circles' },
      ],
      source: 'device',
      isSample: false,
    })
    installSiteExtension({
      id: 'device-waves',
      kind: 'course',
      name: 'Wave Motion',
      subject: 'Physics',
      author: 'Syntax',
      quietLine: 'Waves and echoes.',
      cover: { hue: 'teal', art: 'wave', description: 'Teal wave' },
      lessons: [
        { id: 'w-1', name: 'Amplitude' },
        { id: 'w-2', name: 'Frequency' },
      ],
      source: 'device',
      isSample: false,
    })
    markCourseLessonFinished('device-geometry', 'g-1', 4, '2026-12-05')
    markCourseLessonFinished('device-geometry', 'g-2', 4, '2026-12-06')
    markCourseLessonFinished('device-geometry', 'g-3', 4, '2026-12-06')
    markCourseLessonFinished('device-waves', 'w-1', 2, '2026-12-06')
    markCourseLessonFinished('device-waves', 'w-2', 2, '2026-12-06')

    const homeLoc = memoryLocation({ path: '/' })
    const homeRender = render(
      <SiteApp channelOverride="stable" routerHook={homeLoc.hook} samplesOverride={false} />,
    )
    const homeStats = readDisplayedStats(homeRender.container)
    homeRender.unmount()

    const profileLoc = memoryLocation({ path: '/profile' })
    const profileRender = render(
      <SiteApp channelOverride="stable" routerHook={profileLoc.hook} samplesOverride={false} />,
    )
    const profileStats = readDisplayedStats(profileRender.container)

    expect(homeStats.values).toEqual({
      lessonsFinished: '5',
      totalLessons: '6',
      coursesInLibrary: '2',
      coursesInProgress: '1',
      coursesNotStarted: '0',
      coursesFinished: '1',
    })
    expect({
      lessonsFinished: profileStats.values.lessonsFinished,
      totalLessons: profileStats.values.totalLessons,
      coursesInLibrary: profileStats.values.coursesInLibrary,
      coursesInProgress: profileStats.values.coursesInProgress,
    }).toEqual({
      lessonsFinished: homeStats.values.lessonsFinished,
      totalLessons: homeStats.values.totalLessons,
      coursesInLibrary: homeStats.values.coursesInLibrary,
      coursesInProgress: homeStats.values.coursesInProgress,
    })
    expect(profileStats.slices).toEqual([
      { label: 'Analytic Geometry', pct: '60%' },
      { label: 'Wave Motion', pct: '40%' },
    ])
    expect(homeStats.slices).toEqual(profileStats.slices)
  })
})

describe('F3 owner fixes: calm Welcome island and restored course card selection effect', () => {
  it('omits Open Library and Quick Search buttons from the Welcome back island', () => {
    const loc = memoryLocation({ path: '/' })
    render(<SiteApp channelOverride="dev" routerHook={loc.hook} samplesOverride={true} />)

    const welcomeIsland = screen.getByTestId('home-greeting')
    expect(welcomeIsland.className).toContain('sx-island')
    expect(welcomeIsland.className).toContain('sx-home-welcome-tab')
    expect(welcomeIsland.querySelector('button')).toBeNull()
    expect(screen.queryByRole('button', { name: /open library/i })).toBeNull()
    expect(screen.queryByRole('button', { name: /quick search/i })).toBeNull()
    expect(screen.getByTestId('home-welcome-summary')).toBeTruthy()
  })

  it('restores the hover cover selection outline alongside the title underline and focus ring', async () => {
    const [coverCss, libraryCss, homeCss, welcomeCss] = await Promise.all([
      readSiteCss('../components/courseCover.css'),
      readSiteCss('../library/library.css'),
      readSiteCss('../home/home.css'),
      readSiteCss('../welcome/welcome.css'),
    ])

    // Base cover outline geometry
    expect(coverCss).toMatch(/\.sx-lib-cover\s*\{[\s\S]*?outline:\s*2px solid transparent;[\s\S]*?outline-offset:\s*3px;/)

    // Library: focus-visible selection ring + hover cover outline + hover title underline
    expect(libraryCss).toMatch(/\.sx-lib-card:focus-visible\s+\.sx-lib-cover\s*\{[\s\S]*?outline:\s*2px solid var\(--sx-accent\);/)
    expect(libraryCss).toMatch(/\.sx-lib-card:not\(\.is-unavailable\):not\(:focus-visible\):hover\s+\.sx-lib-cover\s*\{[\s\S]*?outline-color:\s*var\(--sx-border-strong\);/)
    expect(libraryCss).toMatch(/\.sx-lib-card:not\(\.is-unavailable\):hover\s+\.sx-library-card-title\s*\{[\s\S]*?text-decoration:\s*underline;/)

    // Home: focus-visible selection ring + hover cover outline + hover title underline
    expect(homeCss).toMatch(/\.sx-course-card:focus-visible\s+\.sx-lib-cover\s*\{[\s\S]*?outline:\s*2px solid var\(--sx-accent\);/)
    expect(homeCss).toMatch(/\.sx-course-card:not\(\[aria-disabled='true'\]\):not\(:focus-visible\):hover\s+\.sx-lib-cover\s*\{[\s\S]*?outline-color:\s*var\(--sx-ink-subtle\);/)
    expect(homeCss).toMatch(/\.sx-course-card:not\(\[aria-disabled='true'\]\):hover\s+\.sx-course-card-name\s*\{[\s\S]*?text-decoration:\s*underline;/)

    // Welcome uses shared CourseCard (ui/card/card.css) for focus ring, hover outline, and title underline
    const cardCss = await readSiteCss('../ui/card/card.css')
    expect(cardCss).toMatch(/\.sx-card:focus-visible\s+\.sx-lib-cover\s*\{[\s\S]*?outline:\s*2px solid var\(--sx-accent\);/)
    expect(cardCss).toMatch(/\.sx-card:not\(\.is-disabled\):not\(:focus-visible\):hover\s+\.sx-lib-cover\s*\{[\s\S]*?outline-color:\s*var\(--sx-ink-subtle\);/)
    expect(cardCss).toMatch(/\.sx-card:not\(\.is-disabled\):hover\s+\.sx-card-title\s*\{[\s\S]*?text-decoration:\s*underline;/)
    expect(welcomeCss).toMatch(/\.sx-welcome-lead:focus-visible\s+\.sx-lib-cover\s*\{[\s\S]*?outline:\s*2px solid var\(--sx-accent\);/)

    // Verify a rendered Library course card accepts keyboard focus and holds .sx-lib-cover + title
    const libLoc = memoryLocation({ path: '/library' })
    render(<SiteApp channelOverride="dev" routerHook={libLoc.hook} samplesOverride={true} />)
    const firstCard = screen.getAllByTestId('library-course-card')[0]!
    firstCard.focus()
    expect(document.activeElement).toBe(firstCard)
    expect(firstCard.querySelector('.sx-lib-cover')).toBeTruthy()
    expect(firstCard.querySelector('.sx-library-card-title')).toBeTruthy()
  })
})

describe('U3 Home rebuilt to HOME-SPEC.md (Board, Streak, Lead, Lanes, Bugs B15/B25/B34/B35)', () => {
  it('renders interactive 7-day Streak tile with hover/focus/click day readout and Best label', () => {
    render(
      <HomePage
        firstName="Ada"
        signedIn={true}
        onNavigate={vi.fn()}
        fixture={{
          firstName: 'Ada',
          signedIn: true,
          courses: SAMPLE_COURSES_THREE_IN_PROGRESS,
          tryNext: SAMPLE_TRY_NEXT_COURSES,
          todayKey: FIXED_PREVIEW_TODAY,
          activityRecords: SAMPLE_ACTIVITY_RECORDS,
          activityState: 'ready',
        }}
      />,
    )

    expect(screen.getByTestId('home-streak-best').textContent).toMatch(/^Best \d+$/)
    const detail = screen.getByTestId('home-streak-detail')
    expect(detail.textContent).toBeTruthy()

    const day0 = screen.getByTestId('home-streak-day-0')
    expect(day0.tagName).toBe('BUTTON')
    fireEvent.focus(day0)
    expect(detail.textContent).toMatch(/^[A-Z][a-z]{2}: \d+ lessons?$/)
    fireEvent.blur(day0)

    fireEvent.click(day0)
    expect(day0.getAttribute('aria-pressed')).toBe('true')
    expect(detail.textContent).toMatch(/^[A-Z][a-z]{2}: \d+ lessons?$/)
    fireEvent.click(day0)
    expect(day0.getAttribute('aria-pressed')).toBe('false')
  })

  it('renders Sema beside the Lead course cover and CountMark on Lanes', () => {
    render(
      <HomePage
        firstName="Ada"
        signedIn={true}
        onNavigate={vi.fn()}
        fixture={{
          firstName: 'Ada',
          signedIn: true,
          courses: SAMPLE_COURSES_THREE_IN_PROGRESS,
          tryNext: SAMPLE_TRY_NEXT_COURSES,
          todayKey: FIXED_PREVIEW_TODAY,
          activityRecords: SAMPLE_ACTIVITY_RECORDS,
          activityState: 'ready',
        }}
      />,
    )

    const lead = screen.getByTestId('home-lead')
    expect(lead.querySelector('[data-testid="home-lead-sema"]')).toBeTruthy()
    expect(screen.getByTestId('home-also-in-progress').querySelector('.sx-count-mark')).toBeTruthy()
    expect(screen.getByTestId('home-try-next').querySelector('.sx-count-mark')).toBeTruthy()
  })

  it('enforces 5+3+4 grid, zero cover rotation/zoom (B34), lead hover outline+underline (B35), unclipped phone snap (B15), and 360px legend fit (B25)', async () => {
    const [homeCss, donutCss] = await Promise.all([
      readSiteCss('../home/home.css'),
      readSiteCss('../components/progressDonut.css'),
    ])

    // 5+3+4 Row 1 desktop Board grid
    expect(homeCss).toContain("'w w w w w s s s p p p p'")
    // B34: no cover rotation or 1.04 scale zoom anywhere
    expect(homeCss).not.toMatch(/rotate\(-?3deg\)|rotate\(2\.5deg\)|scale\(1\.04\)/)
    // B35: Lead hover outline and title underline
    expect(homeCss).toMatch(/\.sx-home-lead:not\(\[aria-disabled='true'\]\):hover\s+\.sx-lib-cover\s*\{[\s\S]*?outline-color:\s*var\(--sx-ink-subtle\);/)
    expect(homeCss).toMatch(/\.sx-home-lead:not\(\[aria-disabled='true'\]\):hover\s+\.sx-lead-lesson-title\s*\{[\s\S]*?text-decoration:\s*underline;/)
    // B15 / C18: Phone lanes snap with page-gutter inline padding (16px) and 6px block padding so outlines never clip
    expect(homeCss).toMatch(/\.sx-home-card-list\s*\{[\s\S]*?margin-inline:\s*-18px;[\s\S]*?padding-inline:\s*var\(--sx-gutter\);[\s\S]*?padding-block:\s*6px;[\s\S]*?scroll-snap-type:\s*x mandatory;[\s\S]*?scroll-padding-inline:\s*var\(--sx-gutter\);/)
    // B25: Narrow phone (360px) shrinks donut stage to 128px so legend labels fit untruncated
    expect(donutCss).toMatch(/@media\s*\(max-width:\s*379px\)[\s\S]*?\.sx-donut-stage\s*\{[\s\S]*?width:\s*128px;[\s\S]*?height:\s*128px;/)
  })
})
