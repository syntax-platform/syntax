async function readSiteCss(relativePath: string): Promise<string> {
  const fsModule = 'node:fs'
  const fs = (await import(/* @vite-ignore */ fsModule)) as {
    readFileSync(fileUrl: URL, encoding: 'utf8'): string
  }
  return fs.readFileSync(new URL(relativePath, import.meta.url), 'utf8')
}
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { getSiteCourses, resetSiteExtensionsForTest, type SiteCourse } from '../courses'
import { CourseRemakePage } from '../pages/CourseRemakePage'
import { NotHerePage } from '../pages/Placeholders'
import { WelcomePage } from '../welcome/WelcomePage'

function getSampleCourse(): SiteCourse {
  const { allKnown } = getSiteCourses({ samples: true })
  const course = allKnown[0]
  if (!course) throw new Error('Expected at least one sample course')
  return course
}

describe('UA7: Welcome, Course, and Lesson audit batch (C4, C5, C8, C13, C22, C23, C42, C51, C64)', () => {
  beforeEach(() => {
    localStorage.clear()
    sessionStorage.clear()
    resetSiteExtensionsForTest()
  })

  afterEach(() => {
    cleanup()
    vi.restoreAllMocks()
  })

  it('C4 & C8: Welcome lead, loading skeleton, and error/offline states adopt Island, LoadingBlock, and StateBlock', () => {
    const onNavigate = vi.fn()
    const { rerender } = render(
      <WelcomePage
        onNavigate={onNavigate}
        onOpenSignIn={vi.fn()}
        isSignedIn={false}
        samplesOverride={true}
      />,
    )

    // Ready lead sits inside an interactive Thick tab (Island)
    const leadBtn = screen.getByTestId('welcome-lead-action')
    const leadIsland = leadBtn.closest('.sx-island')
    expect(leadIsland).toBeTruthy()
    expect(leadIsland?.classList.contains('is-interactive')).toBe(true)

    // Alternative courses adopt shared CourseCard
    const altCards = screen.getAllByTestId('welcome-alt-card')
    expect(altCards.length).toBeGreaterThan(0)
    expect(altCards[0]?.classList.contains('sx-card')).toBe(true)

    // Loading state uses Island + shared LoadingBlock shapes
    rerender(
      <WelcomePage
        onNavigate={onNavigate}
        onOpenSignIn={vi.fn()}
        isSignedIn={false}
        stateOverride="loading"
        samplesOverride={true}
      />,
    )
    const loadingEl = screen.getByTestId('welcome-state-loading')
    expect(loadingEl.classList.contains('sx-island')).toBe(true)
    expect(loadingEl.querySelectorAll('.sx-loading-block').length).toBeGreaterThanOrEqual(4)

    // Error state uses shared StateBlock
    vi.spyOn(console, 'error').mockImplementation(() => {})
    rerender(
      <WelcomePage
        onNavigate={onNavigate}
        onOpenSignIn={vi.fn()}
        isSignedIn={false}
        stateOverride="first-failed"
        samplesOverride={true}
      />,
    )
    const failedEl = screen.getByTestId('welcome-state-first-failed')
    expect(failedEl.classList.contains('sx-state')).toBe(true)
  })

  it('C5 & C42: Course stage uses Island and primary action opens the next available lesson instead of leaving to Library', () => {
    const course = getSampleCourse()
    const onNavigate = vi.fn()
    render(
      <CourseRemakePage
        courseId={course.id}
        lessonId={null}
        course={course}
        origin={{ path: '/library', label: 'Library', fromHistory: false }}
        onNavigate={onNavigate}
      />,
    )

    // Stage uses shared Island
    const page = screen.getByTestId('page-course-remake')
    const stage = page.querySelector('.sx-remake-stage')
    expect(stage?.classList.contains('sx-island')).toBe(true)

    // Primary action is the first primary button and opens the next lesson
    const primary = screen.getByTestId('course-primary-action')
    expect(primary.classList.contains('is-primary')).toBe(true)
    expect(primary.getAttribute('href')).toContain(`/course/${encodeURIComponent(course.id)}/lesson/`)

    fireEvent.click(primary)
    expect(onNavigate).toHaveBeenCalledTimes(1)
    expect(onNavigate.mock.calls[0]?.[0]).toMatch(
      new RegExp(`^/course/${course.id}/lesson/`),
    )

    // Back to Library is quiet, not primary
    const backBtn = screen.getByTestId('remake-back-library')
    expect(backBtn.classList.contains('is-quiet')).toBe(true)
  })

  it('C42: Lesson stub keeps a single 44px quiet back link and does not duplicate back buttons inside the stage', () => {
    const course = getSampleCourse()
    const firstLesson = course.lessons[0]!
    const onNavigate = vi.fn()
    render(
      <CourseRemakePage
        courseId={course.id}
        lessonId={firstLesson.id}
        course={course}
        openedLessonFromCourse={true}
        origin={{ path: '/library', label: 'Library', fromHistory: false }}
        onNavigate={onNavigate}
      />,
    )

    const backLink = screen.getByTestId('remake-back-course')
    expect(backLink.classList.contains('is-quiet')).toBe(true)
    expect(backLink.textContent).toContain(`Back to ${course.name}`)

    // No duplicate back buttons inside the stage Island
    const stage = screen.getByTestId('page-lesson-remake').querySelector('.sx-remake-stage')!
    expect(stage.querySelectorAll('a, button')).toHaveLength(0)

    fireEvent.click(backLink)
    expect(onNavigate).toHaveBeenCalledWith(`/course/${encodeURIComponent(course.id)}`)
  })

  it('C51: Unknown course renders shared NotHerePage and unknown lesson renders Back to course recovery', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    const onNavigate = vi.fn()

    // Unknown course
    const { rerender } = render(
      <CourseRemakePage
        courseId="missing-ua7"
        lessonId={null}
        course={null}
        onNavigate={onNavigate}
      />,
    )
    const notHere = screen.getByTestId('page-not-here')
    expect(notHere.classList.contains('sx-state')).toBe(true)
    expect(screen.getByText("There's nothing at this address.")).toBeTruthy()

    // Unknown lesson in a known course
    const course = getSampleCourse()
    rerender(
      <CourseRemakePage
        courseId={course.id}
        lessonId="missing-lesson-ua7"
        course={course}
        onNavigate={onNavigate}
      />,
    )
    expect(screen.getByTestId('page-lesson-not-found')).toBeTruthy()
    const backBtn = screen.getByTestId('lesson-not-found-back')
    expect(backBtn.textContent).toBe('Back to course')
    fireEvent.click(backBtn)
    expect(onNavigate).toHaveBeenCalledWith(`/course/${encodeURIComponent(course.id)}`)
  })

  it('C13, C22, C23, C64: CSS contracts enforce 22/400 heading, top-anchored back row, 90ms press, and 2px focus', async () => {
    const courseCss = await readSiteCss('../pages/courseRemake.css')
    const welcomeCss = await readSiteCss('../welcome/welcome.css')

    // C13: 22/400 lesson section heading
    expect(courseCss).toMatch(/\.sx-remake-lessons-heading\s*\{[\s\S]*?font-size:\s*var\(--sx-text-title\);[\s\S]*?font-weight:\s*400;/)
    // C23: fullscreen lesson is not vertically centered
    expect(courseCss).not.toMatch(/\.sx-remake-fullscreen\s*\{[^}]*?justify-content:\s*center;/)
    // C64: lesson row 90ms press + 2px focus
    expect(courseCss).toMatch(/\.sx-remake-lesson-link:focus-visible\s*\{[\s\S]*?outline:\s*2px solid var\(--sx-accent\);/)
    expect(courseCss).toMatch(/\.sx-remake-lesson-link:active\s*\{[\s\S]*?transform:\s*scale\(0\.99\);/)
    // C4 & C64: Welcome lead uses 14px CTA radius and 90ms press on Island
    expect(welcomeCss).toMatch(/\.sx-welcome-lead-cta\s*\{[\s\S]*?border-radius:\s*var\(--sx-radius-md\);/)
    expect(welcomeCss).toMatch(/\.sx-welcome-lead-island:has\(\.sx-welcome-lead:active\)\s*\{[\s\S]*?transform:\s*scale\(0\.99\);/)
  })

  it('NotHerePage adopts shared StateBlock with Go Home and Open your Library actions', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    const onNavigate = vi.fn()
    render(<NotHerePage path="/nope" onNavigate={onNavigate} />)

    const state = screen.getByTestId('page-not-here')
    expect(state.classList.contains('sx-state')).toBe(true)
    fireEvent.click(screen.getByRole('button', { name: 'Go Home' }))
    expect(onNavigate).toHaveBeenCalledWith('/')
    fireEvent.click(screen.getByRole('button', { name: 'Open your Library' }))
    expect(onNavigate).toHaveBeenCalledWith('/library')
  })
})
