import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { readCourseProgress, resetSiteExtensionsForTest, validateExtensionPayload, type SiteCourse } from '../courses'
import { CourseRemakePage } from '../pages/CourseRemakePage'

const file = {
  schemaVersion: 1,
  kind: 'course',
  id: 'slope',
  name: 'Slope of a Line',
  lessons: [
    {
      id: 'rise',
      name: 'Rise over run',
      pages: [
        { id: 'read', kind: 'text', input: { title: 'Rise over run', body: 'Slope is rise over run.' } },
        {
          id: 'try',
          kind: 'choose-one',
          input: {
            prompt: 'Rise 2, run 4. The slope is',
            choices: [{ id: 'half', label: '1/2' }, { id: 'two', label: '2' }],
            answer: 'half',
            why: '2 over 4 is 1/2.',
          },
        },
      ],
    },
  ],
}

function courseFrom(raw: unknown): SiteCourse {
  const parsed = validateExtensionPayload(raw)
  if (!parsed.ok) throw new Error(parsed.errors.join(' '))
  return {
    id: parsed.draft.id,
    name: parsed.draft.name,
    subject: parsed.draft.subject,
    author: parsed.draft.author,
    quietLine: parsed.draft.quietLine,
    cover: parsed.draft.cover!,
    lessons: parsed.draft.lessons!,
    progress: { completedLessonIds: [], lastOpenedLessonId: null, lastOpenedAt: null, finishedAt: null },
    addedAt: 1,
    enabled: true,
    isSample: false,
  }
}

describe('course files read through the course core', () => {
  beforeEach(() => {
    localStorage.clear()
    resetSiteExtensionsForTest()
  })
  afterEach(() => {
    cleanup()
    vi.useRealTimers()
  })

  it('keeps the pages of a checked course file', () => {
    const course = courseFrom(file)
    expect(course.lessons[0]!.pages!.map(page => page.kind)).toEqual(['text', 'choose-one'])
  })

  it('draws a graph page with the designed graph', () => {
    const withGraph = structuredClone(file) as any
    withGraph.lessons[0].pages.unshift({ id: 'peak', kind: 'graph', input: { graph: 'cm-4' } })
    const course = courseFrom(withGraph)
    render(<CourseRemakePage courseId={course.id} lessonId="rise" course={course} onNavigate={vi.fn()} />)
    expect(screen.getByTestId('page-graph').textContent).toContain('The peak is at 4')
  })

  it('opens Syntax’s first export, with its lesson body as a text page', () => {
    const course = courseFrom({ schemaVersion: 1, kind: 'course', id: 'old', name: 'Old', lessons: [{ id: 'a', name: 'A', body: 'Hello.' }] })
    expect(course.lessons[0]!.pages).toEqual([{ id: 'text-1', kind: 'text', input: { body: 'Hello.' } }])
  })

  it('refuses a broken course file with where and what to write', () => {
    const broken = structuredClone(file) as any
    broken.lessons[0].pages[1].input.answer = 'three'
    const parsed = validateExtensionPayload(broken)
    expect(parsed.ok).toBe(false)
    expect(!parsed.ok && parsed.errors).toEqual([
      'lessons[0].pages[1].input.answer: "answer" is "three", which is not a choice. Use one of: half, two.',
    ])
  })

  it('plays the pages: Continue, Check, Try again, then Finish', () => {
    vi.useFakeTimers()
    const course = courseFrom(file)
    const onNavigate = vi.fn()
    render(<CourseRemakePage courseId={course.id} lessonId="rise" course={course} onNavigate={onNavigate} />)

    expect(screen.getByTestId('page-text').textContent).toContain('Slope is rise over run.')
    expect(screen.getByTestId('lesson-page-bar').getAttribute('aria-valuetext')).toBe('Page 1 of 2')
    fireEvent.click(screen.getByTestId('lesson-action'))

    const action = () => screen.getByTestId(/^lesson-(action|finish)$/)
    expect(action().getAttribute('data-label')).toBe('Check')
    expect((action() as HTMLButtonElement).disabled).toBe(true)

    fireEvent.click(screen.getByTestId('page-choice-two'))
    fireEvent.click(action())
    expect(action().getAttribute('data-label')).toBe('Try again')
    fireEvent.click(action())

    fireEvent.click(screen.getByTestId('page-choice-half'))
    fireEvent.click(action())
    expect(screen.getByTestId('page-why').textContent).toBe('2 over 4 is 1/2.')
    expect(action().getAttribute('data-label')).toBe('Finish')

    fireEvent.click(screen.getByLabelText('Previous page'))
    expect(screen.getByTestId('page-text')).toBeTruthy()
    fireEvent.click(screen.getByLabelText('Next page'))
    fireEvent.click(screen.getByTestId('lesson-finish'))
    expect(readCourseProgress('slope').completedLessonIds).toEqual(['rise'])
    vi.advanceTimersByTime(400)
    expect(onNavigate).toHaveBeenCalledWith('/course/slope')
  })

  it('the lesson menu starts the lesson over and closes it', () => {
    const course = courseFrom(file)
    const onNavigate = vi.fn()
    render(<CourseRemakePage courseId={course.id} lessonId="rise" course={course} onNavigate={onNavigate} />)
    fireEvent.click(screen.getByTestId('lesson-action'))
    fireEvent.click(screen.getByTestId('page-choice-two'))
    expect(screen.queryByTestId('page-text')).toBeNull()

    fireEvent.click(screen.getByTestId('lesson-menu'))
    fireEvent.click(screen.getByTestId('lesson-menu-restart'))
    expect(screen.getByTestId('page-text')).toBeTruthy()
    expect(screen.getByTestId('lesson-page-bar').getAttribute('aria-valuetext')).toBe('Page 1 of 2')

    fireEvent.click(screen.getByTestId('lesson-menu'))
    fireEvent.click(screen.getByTestId('lesson-menu-close'))
    expect(onNavigate).toHaveBeenCalled()
  })
})
