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

function firstCourse(): SiteCourse {
  const { allKnown } = getSiteCourses()
  const course = allKnown[0]
  if (!course) throw new Error('Expected at least one course')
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

  it('C42 and F2: a lesson has one way back at the left, and the stage is its first page', () => {
    const course = firstCourse()
    const firstLesson = course.lessons[0]!
    const onBack = vi.fn()
    render(
      <CourseRemakePage onBack={onBack}
        courseId={course.id}
        lessonId={firstLesson.id}
        course={course}
        onNavigate={vi.fn()}
      />,
    )

    const backLink = screen.getByTestId('remake-back-course')
    expect(backLink.closest('.sx-lesson-bar')).toBeTruthy()
    expect(backLink.getAttribute('aria-label')).toBe('Back')
    expect(screen.queryByTestId('remake-sema')).toBeNull()

    // The arrow stays in the top row. The stage is the lesson's first page, with no course cover.
    const page = screen.getByTestId('page-lesson-remake')
    const bare = (words: string) => words.replace(/\s+/g, '')
    expect(bare(page.textContent!)).toContain(bare((firstLesson.pages![0]!.input as { prompt?: string; body?: string }).prompt ?? ''))
    expect(page.querySelector('.sx-remake-cover')).toBeNull()
    expect(page.querySelectorAll('[data-testid="remake-back-course"]')).toHaveLength(1)

    fireEvent.click(backLink)
    expect(onBack).toHaveBeenCalledOnce()
  })

  it('C51: Unknown course renders shared NotHerePage and unknown lesson renders Back to course recovery', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    const onNavigate = vi.fn()

    // Unknown course
    const { rerender } = render(
      <CourseRemakePage onBack={() => {}}
        courseId="missing-ua7"
        lessonId={null}
        course={null}
        onNavigate={onNavigate}
      />,
    )
    const notHere = screen.getByTestId('page-not-here')
    expect(notHere.classList.contains('sx-state')).toBe(true)
    expect(screen.getByText('Nothing Here')).toBeTruthy()

    // Unknown lesson in a known course
    const course = firstCourse()
    rerender(
      <CourseRemakePage onBack={() => {}}
        courseId={course.id}
        lessonId="missing-lesson-ua7"
        course={course}
        onNavigate={onNavigate}
      />,
    )
    expect(screen.getByTestId('page-lesson-not-found')).toBeTruthy()
    const backBtn = screen.getByTestId('lesson-not-found-back')
    expect(backBtn.textContent).toBe('Back to Course')
    fireEvent.click(backBtn)
    expect(onNavigate).toHaveBeenCalledWith(`/course/${encodeURIComponent(course.id)}`)
  })

  it('C13, C22, C23, C64: CSS contracts keep the 2px focus', async () => {
    const lessonCss = await readSiteCss('../lesson/screen/lesson.css')

    // The lesson's small buttons keep the 2px focus
    expect(lessonCss).toMatch(/\.sx-key-tool\):focus-visible\s*\{[^}]*outline:\s*2px solid var\(--sx-accent\);/)
  })

  it('NotHerePage adopts shared StateBlock with Go Home and Open your Library actions', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    const onNavigate = vi.fn()
    render(<NotHerePage path="/nope" onNavigate={onNavigate} />)

    const state = screen.getByTestId('page-not-here')
    expect(state.classList.contains('sx-state')).toBe(true)
    expect(state.getAttribute('role')).toBe('status')
    expect(state.textContent).toContain('This address leads nowhere')
    fireEvent.click(screen.getByRole('button', { name: 'Go Home' }))
    expect(onNavigate).toHaveBeenCalledWith('/')
    fireEvent.click(screen.getByRole('button', { name: 'Open Your Library' }))
    expect(onNavigate).toHaveBeenCalledWith('/library')
  })
})
