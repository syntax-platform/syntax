import { withDoc } from '../courses/fromDoc'
import { SYNTAX_MAKER } from '../courses'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  getSiteCourses,
  markCourseLessonFinished,
  readCourseProgress,
  readLeftLibrary,
  resetSiteExtensionsForTest,
  type SiteCourse,
} from '../courses'
import { readCourse } from '../course/courseReading'
import { CourseRemakePage } from '../pages/CourseRemakePage'
import { formatAddCount } from '../settings/addData'
import { installOfficialCourseById } from '../courses/installCourse'

function makeCourse(progress: Partial<SiteCourse['progress']> = {}): SiteCourse {
  return withDoc({
    id: 'f2-course',
    name: 'Curves in Motion',
    subject: 'Math',
    author: 'Syntax',
    maker: SYNTAX_MAKER,
    quietLine: 'Motion as curves.',
    cover: { hue: 'blue', art: 'arc', description: 'An arc' },
    lessons: [
      { id: 'l1', name: 'Distance over time' },
      { id: 'l2', name: 'Average speed' },
      { id: 'l3', name: 'Steeper curves' },
      { id: 'l4', name: 'Turning points' },
      { id: 'l5', name: 'Area under a path' },
    ],
    progress: {
      completedLessonIds: [],
      lastOpenedLessonId: null,
      lastOpenedAt: null,
      finishedAt: null,
      ...progress,
    },
    addedAt: 1,
    enabled: true,
    isSample: true,
  })
}

describe('F2: Course page and Add (J2 findings)', () => {
  beforeEach(() => {
    localStorage.clear()
    sessionStorage.clear()
    resetSiteExtensionsForTest()
  })

  afterEach(() => {
    cleanup()
    vi.restoreAllMocks()
  })

  it('gives each lesson one standing, and the course one of six (plan 3.1 and 6)', () => {
    const standings = (course: SiteCourse, owned = true) => readCourse(course, { owned }).lessons.map(l => l.standing)
    // The lesson you were in is current, even when an earlier one is unfinished.
    const started = makeCourse({ completedLessonIds: ['l1', 'l2'], lastOpenedLessonId: 'l4' })
    expect(standings(started)).toEqual(['finished', 'finished', 'new', 'current', 'new'])
    expect(readCourse(started, { owned: true }).standing).toBe('part-way')
    expect(readCourse(started, { owned: true }).next).toEqual({ lessonId: 'l4', word: 'Continue' })

    // Nothing opened: the first unfinished lesson is current, and the course is not started.
    expect(standings(makeCourse())).toEqual(['current', 'new', 'new', 'new', 'new'])
    expect(readCourse(makeCourse(), { owned: true }).next).toEqual({ lessonId: 'l1', word: 'Start' })

    // Not in the Library yet: Add and Start opens the first lesson.
    expect(readCourse(makeCourse(), { owned: false }).standing).toBe('not-added')
    expect(readCourse(makeCourse(), { owned: false }).next).toEqual({ lessonId: 'l1', word: 'Add and Start' })

    const done = makeCourse({ completedLessonIds: ['l1', 'l2', 'l3', 'l4', 'l5'] })
    expect(readCourse(done, { owned: true }).standing).toBe('finished')
    expect(readCourse(done, { owned: true }).next).toBeNull()
    expect(readCourse({ ...started, enabled: false }, { owned: true }).standing).toBe('turned-off')
  })

  it('a lesson is the graph, centered, with no course cover', () => {
    const course = makeCourse()
    render(
      <CourseRemakePage onBack={() => {}} courseId={course.id} lessonId="l1" course={course} onNavigate={vi.fn()} />,
    )
    const page = screen.getByTestId('page-lesson-remake')
    expect(screen.queryByTestId('lesson-remake-notice')).toBeNull()
    expect(screen.queryByTestId('lesson-ask')).toBeNull()
    expect(screen.queryByTestId('lesson-player')).toBeNull()
    expect(page.querySelector('.sx-remake-cover')).toBeNull()
    const graph = screen.getByTestId('page-graph')
    expect(page.contains(graph)).toBe(true)
    expect(graph.textContent).toContain('4 along the line')
    expect(readCourseProgress('f2-course').completedLessonIds).toEqual([])
  })

  it('each Curves in Motion lesson has its own graph', () => {
    const course = makeCourse()
    course.lessons = [
      { id: 'cm-1', name: 'Distance over time' },
      { id: 'cm-2', name: 'Average speed' },
    ]
    const { rerender } = render(
      <CourseRemakePage onBack={() => {}} courseId={course.id} lessonId="cm-1" course={course} onNavigate={vi.fn()} />,
    )
    expect(screen.getByTestId('page-graph').textContent).toContain('4 along the line')

    rerender(
      <CourseRemakePage onBack={() => {}} courseId={course.id} lessonId="cm-2" course={course} onNavigate={vi.fn()} />,
    )
    expect(screen.getByTestId('page-graph').textContent).toContain('10 in 2, average speed 5')
  })

  it('the lesson bar stays empty until the lesson is already finished', () => {
    const course = makeCourse()
    render(
      <CourseRemakePage onBack={() => {}} courseId={course.id} lessonId="l1" course={course} onNavigate={vi.fn()} />,
    )
    const bar = screen.getByTestId('lesson-page-bar')
    expect(bar.getAttribute('aria-valuetext')).toBe('Page 1 of 1')
    expect(bar.getAttribute('aria-valuenow')).toBe('0')
  })

  it('a finished lesson played again grows its bar again, and still counts as finished', () => {
    const course = makeCourse({ completedLessonIds: ['l1'] })
    render(
      <CourseRemakePage onBack={() => {}} courseId={course.id} lessonId="l1" course={course} onNavigate={vi.fn()} />,
    )
    expect(screen.getByTestId('lesson-page-bar').getAttribute('aria-valuenow')).toBe('0')
    fireEvent.click(screen.getByTestId('lesson-action'))
    expect(screen.getByTestId('lesson-page-bar').getAttribute('aria-valuenow')).toBe('1')
    expect(readCourseProgress('f2-course').completedLessonIds).toEqual(['l1'])
  })

  it('Continue fills the bar, then Next Lesson marks it finished', () => {
    const course = makeCourse()
    const onNavigate = vi.fn()
    render(<CourseRemakePage onBack={() => {}} courseId={course.id} lessonId="l1" course={course} onNavigate={onNavigate} />)
    fireEvent.click(screen.getByTestId('lesson-action'))
    expect(screen.getByTestId('lesson-page-bar').getAttribute('aria-valuenow')).toBe('1')
    expect(screen.getByTestId('lesson-action').getAttribute('data-label')).toBe('Next Lesson')
    fireEvent.click(screen.getByTestId('lesson-action'))
    expect(readCourseProgress('f2-course').completedLessonIds).toEqual(['l1'])
    expect(onNavigate).toHaveBeenCalledWith('/course/f2-course/lesson/l2')
  })

  it('a lesson can turn sounds off without leaving', () => {
    const onSoundChange = vi.fn()
    render(
      <CourseRemakePage onBack={() => {}}
        courseId="f2-course"
        lessonId="l1"
        course={makeCourse()}
        soundOn={true}
        onSoundChange={onSoundChange}
        onNavigate={vi.fn()}
      />,
    )
    // The lesson's top row has a menu, not an On/Off switch; Sounds is a row in it.
    expect(screen.queryByTestId('lesson-sounds')).toBeNull()
    fireEvent.click(screen.getByTestId('lesson-menu'))
    const sounds = screen.getByTestId('lesson-menu-sounds')
    expect(sounds.textContent).toContain('Sounds')
    expect(sounds.textContent).toContain('On')
    expect(screen.getByTestId('lesson-menu-restart').hasAttribute('disabled')).toBe(true)
    fireEvent.click(sounds)
    expect(screen.getByTestId('lesson-menu').getAttribute('aria-expanded')).toBe('false')
    expect(onSoundChange).toHaveBeenCalledWith(false)
    expect(screen.queryByTestId('page-course')).toBeNull()
  })

  it('words the Add count with its thing (map 7)', () => {
    expect(formatAddCount(5, 5, false, true, true)).toBe('5 courses and tools')
    expect(formatAddCount(2, 5, true, true, true)).toBe('2 of 5 courses and tools')
    expect(formatAddCount(1, 1, false, true, false)).toBe('1 course')
    expect(formatAddCount(2, 2, false, false, true)).toBe('2 tools')
  })
})
