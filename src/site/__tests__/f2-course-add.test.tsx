import { withDoc } from '../courses/fromDoc'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  getSiteCourses,
  markCourseLessonFinished,
  readCourseProgress,
  readLeftLibrary,
  resetSiteExtensionsForTest,
  setSamplesEnabledForTest,
  type SiteCourse,
} from '../courses'
import { CourseRemakePage, getLessonMarks } from '../pages/CourseRemakePage'
import { buildAddCatalogEntries, formatAddCount, getSampleAvailableTools } from '../settings/addData'

function makeCourse(progress: Partial<SiteCourse['progress']> = {}): SiteCourse {
  return withDoc({
    id: 'f2-course',
    name: 'Curves in Motion',
    subject: 'Math',
    author: 'Syntax',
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
    setSamplesEnabledForTest(null)
    vi.restoreAllMocks()
  })

  it('gives each lesson one of the four marks (map 8 "On a lesson in a list")', () => {
    const started = makeCourse({ completedLessonIds: ['l1', 'l2'], lastOpenedLessonId: 'l4' })
    const marks = getLessonMarks(started, { owned: true })
    expect([...marks.values()]).toEqual(['finished', 'finished', 'next', 'in-progress', 'not-started'])

    // The lesson stopped in is also the next one: it shows as in progress, with no separate ring
    const resumed = makeCourse({ completedLessonIds: ['l1'], lastOpenedLessonId: 'l2' })
    expect([...getLessonMarks(resumed, { owned: true }).values()]).toEqual([
      'finished',
      'in-progress',
      'not-started',
      'not-started',
      'not-started',
    ])

    // A course the person does not have yet has no next lesson
    expect([...getLessonMarks(makeCourse(), { owned: false }).values()].every(m => m === 'not-started')).toBe(true)
  })

  it('an in-progress lesson says its state to a screen reader', () => {
    const course = makeCourse({ completedLessonIds: ['l1'], lastOpenedLessonId: 'l2' })
    render(<CourseRemakePage courseId={course.id} lessonId={null} course={course} onNavigate={vi.fn()} />)
    const node = screen.getByTestId('course-lesson-l2')
    expect(node.getAttribute('data-mark')).toBe('in-progress')
    expect(node.getAttribute('aria-label')).toBe('Lesson 2, Average speed, in progress')
  })

  it('renders the lessons as a path in levels with marks and spoken states, and no Sema', () => {
    const course = makeCourse({ completedLessonIds: ['l1', 'l2', 'l3'], lastOpenedLessonId: 'l3' })
    render(
      <CourseRemakePage courseId={course.id} lessonId={null} course={course} onNavigate={vi.fn()} />,
    )
    const path = screen.getByTestId('course-lesson-list')
    expect(within(path).getByTestId('course-level-1')).toBeTruthy()
    expect(within(path).getByTestId('course-level-2')).toBeTruthy()
    expect(screen.getByTestId('course-lesson-l1').getAttribute('data-mark')).toBe('finished')
    expect(screen.getByTestId('course-lesson-l4').getAttribute('data-mark')).toBe('next')
    expect(screen.getByTestId('course-lesson-l1').getAttribute('aria-label')).toBe('Lesson 1, Distance over time, finished')
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Curves in Motion')
    expect(screen.getByTestId('course-progress-line').textContent).toBe('3 of 5 lessons finished')
    const dock = screen.getByTestId('course-dock')
    expect(dock.textContent).toContain('Level 1 · Lesson 4')
    expect(dock.textContent).toContain('Turning points')
    expect(screen.queryByTestId('remake-sema')).toBeNull()
    expect(screen.queryByText('Back to Library')).toBeNull()
    expect(screen.getByTestId('course-primary-action').getAttribute('data-lead-word')).toBe('Continue')
    const made = screen.getByTestId('course-subject-author')
    expect(made.textContent).toBe('Math, by Syntax')
    expect(screen.getByTestId('course-primary-action').contains(made)).toBe(false)
  })

  it('names who made a course when it has no subject', () => {
    const course = { ...makeCourse(), subject: null, author: 'Ada' }
    render(<CourseRemakePage courseId={course.id} lessonId={null} course={course} onNavigate={vi.fn()} />)
    expect(screen.getByTestId('course-subject-author').textContent).toBe('by Ada')
  })

  it('a lesson is the graph, centered, with no course cover', () => {
    const course = makeCourse()
    render(
      <CourseRemakePage courseId={course.id} lessonId="l1" course={course} onNavigate={vi.fn()} />,
    )
    const page = screen.getByTestId('page-lesson-remake')
    expect(screen.queryByTestId('lesson-remake-notice')).toBeNull()
    expect(screen.queryByTestId('lesson-ask')).toBeNull()
    expect(screen.queryByTestId('lesson-player')).toBeNull()
    expect(page.querySelector('.sx-remake-cover')).toBeNull()
    const stage = page.querySelector('.sx-remake-lesson-stage')
    const graph = screen.getByTestId('lesson-graph')
    expect(stage?.contains(graph)).toBe(true)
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
      <CourseRemakePage courseId={course.id} lessonId="cm-1" course={course} onNavigate={vi.fn()} />,
    )
    expect(screen.getByTestId('lesson-graph').textContent).toContain('4 along the line')

    rerender(
      <CourseRemakePage courseId={course.id} lessonId="cm-2" course={course} onNavigate={vi.fn()} />,
    )
    expect(screen.getByTestId('lesson-graph').textContent).toContain('10 in 2, average speed 5')
  })

  it('the lesson bar stays empty until the lesson is already finished', () => {
    const course = makeCourse()
    render(
      <CourseRemakePage courseId={course.id} lessonId="l1" course={course} onNavigate={vi.fn()} />,
    )
    const bar = screen.getByTestId('lesson-page-bar')
    expect(bar.getAttribute('aria-valuetext')).toBe('Page 1 of 1')
    expect(bar.getAttribute('aria-valuenow')).toBe('0')
  })

  it('a finished lesson played again grows its bar again, and still counts as finished', () => {
    const course = makeCourse({ completedLessonIds: ['l1'] })
    render(
      <CourseRemakePage courseId={course.id} lessonId="l1" course={course} onNavigate={vi.fn()} />,
    )
    expect(screen.getByTestId('lesson-page-bar').getAttribute('aria-valuenow')).toBe('0')
    fireEvent.click(screen.getByTestId('lesson-action'))
    expect(screen.getByTestId('lesson-page-bar').getAttribute('aria-valuenow')).toBe('1')
    expect(readCourseProgress('f2-course').completedLessonIds).toEqual(['l1'])
  })

  it('Continue fills the bar, then Next Lesson marks it finished', () => {
    const course = makeCourse()
    const onNavigate = vi.fn()
    render(<CourseRemakePage courseId={course.id} lessonId="l1" course={course} onNavigate={onNavigate} />)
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
      <CourseRemakePage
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
    fireEvent.click(sounds)
    expect(onSoundChange).toHaveBeenCalledWith(false)
    expect(screen.getByTestId('lesson-menu-restart').hasAttribute('disabled')).toBe(true)
    expect(screen.queryByTestId('page-course-remake')).toBeNull()
  })

  it('removes a course from the Library and keeps its progress', () => {
    setSamplesEnabledForTest(true)
    markCourseLessonFinished('sample-boolean-circuits', 'flip-the-wire', 8)
    const before = getSiteCourses({ samples: true })
    const course = before.courses.find(item => item.id === 'sample-boolean-circuits')
    expect(course).toBeTruthy()
    const onNotice = vi.fn()
    const onNavigate = vi.fn()
    render(
      <CourseRemakePage
        courseId={course!.id}
        lessonId={null}
        course={course!}
        onNotice={onNotice}
        onNavigate={onNavigate}
      />,
    )
    fireEvent.click(screen.getByTestId('course-more'))
    fireEvent.click(screen.getByTestId('course-remove-from-library'))
    expect(screen.getByTestId('course-remove-dialog').textContent).toContain(
      'Removing keeps your progress. You can add it again later.',
    )
    fireEvent.click(screen.getByTestId('course-remove-dialog-confirm'))
    expect(onNotice).toHaveBeenCalledWith('Circuits That Decide removed')
    expect(onNavigate).not.toHaveBeenCalled()
    expect(readLeftLibrary().has('sample-boolean-circuits')).toBe(true)
    const after = getSiteCourses({ samples: true })
    expect(after.courses.some(item => item.id === 'sample-boolean-circuits')).toBe(false)
    const again = after.available.find(item => item.id === 'sample-boolean-circuits')
    expect(again?.progress.completedLessonIds).toContain('flip-the-wire')
    expect(readCourseProgress('sample-boolean-circuits').completedLessonIds).toContain('flip-the-wire')
  })

  it('leads a course not yet added with "Add and start" and offers Add to Library in More', () => {
    const course = makeCourse()
    render(
      <CourseRemakePage
        courseId={course.id}
        lessonId={null}
        course={course}
        isAvailableToAdd={true}
        onNavigate={vi.fn()}
      />,
    )
    expect(screen.getByTestId('course-primary-action').getAttribute('data-lead-word')).toBe('Add and start')
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Curves in Motion')
    expect(screen.getByTestId('course-progress-line').textContent).toBe('5 lessons')
    expect(screen.getByTestId('course-dock').textContent).toContain('Distance over time')
    expect(screen.getByTestId('course-more').getAttribute('aria-label')).toBe('More')
  })

  it('words the Add count with its thing (map 7)', () => {
    expect(formatAddCount(5, 5, false, true, true)).toBe('5 courses and tools')
    expect(formatAddCount(2, 5, true, true, true)).toBe('2 of 5 courses and tools')
    expect(formatAddCount(1, 1, false, true, false)).toBe('1 course')
    expect(formatAddCount(2, 2, false, false, true)).toBe('2 tools')
  })

  it('gives every tool on Add a real cover, never a wrench tile', () => {
    const entries = buildAddCatalogEntries([], new Set(), getSampleAvailableTools())
    expect(entries).toHaveLength(2)
    for (const entry of entries) {
      expect(entry.coverCourse).toBeTruthy()
      expect(entry.coverCourse?.art).not.toBe('letter')
      expect(entry.appearsIn).toBeTruthy()
    }
  })
})
