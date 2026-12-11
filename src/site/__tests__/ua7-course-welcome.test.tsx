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

  it('C4 & C8: Welcome onboarding step sits inside shared Island and uses shared Button actions', () => {
    const onNavigate = vi.fn()
    render(
      <WelcomePage
        onNavigate={onNavigate}
        onOpenSignIn={vi.fn()}
        isSignedIn={false}
        samplesOverride={true}
      />,
    )

    const startBtn = screen.getByTestId('onboarding-step1-start')
    const island = startBtn.closest('.sx-island')
    expect(island).toBeTruthy()
    expect(startBtn.classList.contains('sx-action-btn')).toBe(true)
    expect(startBtn.classList.contains('is-primary')).toBe(true)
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
    const stage = page.querySelector('.sx-remake-lead-tab')
    expect(stage?.classList.contains('sx-island')).toBe(true)

    // F2 (rule 3): the whole lead is one link; its filled word is a label with no press of its own
    const primary = screen.getByTestId('course-primary-action')
    expect(primary.tagName).toBe('A')
    expect(primary.querySelector('.sx-action-btn.is-primary')?.textContent).toMatch(/^(Start|Continue|Review)$/)
    expect(primary.querySelectorAll('button')).toHaveLength(0)
    expect(stage!.querySelector('[data-testid="course-more"]')).toBeTruthy()
    expect(primary.contains(stage!.querySelector('[data-testid="course-more"]'))).toBe(false)
    expect(primary.getAttribute('href')).toContain(`/course/${encodeURIComponent(course.id)}/lesson/`)

    fireEvent.click(primary)
    expect(onNavigate).toHaveBeenCalledTimes(1)
    expect(onNavigate.mock.calls[0]?.[0]).toMatch(
      new RegExp(`^/course/${course.id}/lesson/`),
    )

    // F2: no "Back to Library" (the back arrow and the Library tab already do this)
    expect(screen.queryByTestId('remake-back-library')).toBeNull()
    expect(screen.queryByText('Back to Library')).toBeNull()
  })

  it('C42 and F2: a lesson has one Close at the left, and the stage is the graph', () => {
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
    expect(backLink.classList.contains('sx-remake-close')).toBe(true)
    expect(backLink.getAttribute('aria-label')).toBe('Close')
    expect(screen.queryByTestId('remake-sema')).toBeNull()

    // Close stays in the top row. The lesson is the graph, with no course cover.
    const page = screen.getByTestId('page-lesson-remake')
    const stage = page.querySelector('.sx-remake-lesson-stage')!
    expect(stage.querySelector('[data-testid="remake-back-course"]')).toBeNull()
    expect(stage.querySelector('[data-testid="lesson-graph"]')).toBeTruthy()
    expect(page.querySelector('.sx-remake-cover')).toBeNull()
    expect(stage.querySelector('[data-testid="lesson-remake-notice"]')).toBeNull()
    expect(stage.querySelector('[data-testid="lesson-check"]')).toBeNull()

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
    fireEvent.click(screen.getByRole('button', { name: 'Open Your Library' }))
    expect(onNavigate).toHaveBeenCalledWith('/library')
  })
})
