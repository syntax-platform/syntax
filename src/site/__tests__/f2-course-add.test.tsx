import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  getSiteCourses,
  installSiteExtension,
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
  return {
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
  }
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

  it('an in-progress lesson says the page it is on', () => {
    const course = makeCourse({ completedLessonIds: ['l1'], lastOpenedLessonId: 'l2' })
    render(<CourseRemakePage courseId={course.id} lessonId={null} course={course} onNavigate={vi.fn()} />)
    const row = screen.getByTestId('course-lesson-l2')
    expect(row.textContent).toContain('Page 1 of 1')
    expect(row.textContent).toContain('In progress')
    expect(row.textContent).not.toContain('In Progress')
  })

  it('renders the lesson list as one list with marks and spoken states, no boxed rows and no Sema', () => {
    const course = makeCourse({ completedLessonIds: ['l1', 'l2', 'l3'], lastOpenedLessonId: 'l3' })
    render(
      <CourseRemakePage courseId={course.id} lessonId={null} course={course} onNavigate={vi.fn()} />,
    )
    const list = screen.getByTestId('course-lesson-list')
    const rows = list.querySelectorAll('li')
    expect(rows).toHaveLength(5)
    expect(rows[0]!.querySelector('[data-mark="finished"]')).toBeTruthy()
    expect(rows[3]!.querySelector('[data-mark="next"]')).toBeTruthy()
    expect(rows[0]!.textContent).toContain('Distance over time, Finished')
    expect(list.textContent).not.toMatch(/Lesson \d/)
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Turning points')
    expect(screen.getByTestId('course-progress-line').textContent).toBe('Curves in Motion, lesson 4 of 5')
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

  it('Curves in Motion shows the graph for the lesson that is open', () => {
    const course = {
      ...makeCourse(),
      id: 'sample-curves-and-motion',
      lessons: [{ id: 'cm-2', name: 'Average speed' }],
    }
    const { rerender } = render(
      <CourseRemakePage courseId={course.id} lessonId="cm-2" course={course} onNavigate={vi.fn()} />,
    )
    expect(screen.getByTestId('lesson-graph').textContent).toContain('average speed 5')
    rerender(
      <CourseRemakePage courseId="f2-course" lessonId="l1" course={makeCourse()} onNavigate={vi.fn()} />,
    )
    expect(screen.queryByTestId('lesson-graph')).toBeNull()
  })

  it('a right answer records the lesson and opens the next one', () => {
    const course = makeCourse()
    const onNavigate = vi.fn()
    render(
      <CourseRemakePage courseId={course.id} lessonId="l1" course={course} onNavigate={onNavigate} />,
    )
    fireEvent.click(screen.getByTestId('lesson-choice-check'))
    fireEvent.click(screen.getByTestId('lesson-check'))
    expect(screen.getByTestId('lesson-check').textContent).toBe('Continue')
    fireEvent.click(screen.getByTestId('lesson-check'))
    expect(onNavigate).toHaveBeenCalledWith('/course/f2-course/lesson/l2')
    expect(readCourseProgress('f2-course').completedLessonIds).toEqual(['l1'])
  })

  it('the last lesson stays on the course being finished and Review opens the course', () => {
    const course = makeCourse({ completedLessonIds: ['l1', 'l2', 'l3', 'l4'] })
    const onNavigate = vi.fn()
    render(
      <CourseRemakePage courseId={course.id} lessonId="l5" course={course} onNavigate={onNavigate} />,
    )
    fireEvent.click(screen.getByTestId('lesson-choice-check'))
    fireEvent.click(screen.getByTestId('lesson-check'))
    fireEvent.click(screen.getByTestId('lesson-check'))
    expect(onNavigate).not.toHaveBeenCalled()
    expect(screen.getByTestId('lesson-course-finished').textContent).toBe('All 5 lessons finished')
    expect(screen.queryByText('Next lesson')).toBeNull()
    expect(screen.queryByTestId('lesson-try-next')).toBeNull()
    fireEvent.click(screen.getByTestId('lesson-review'))
    expect(onNavigate).toHaveBeenCalledWith('/course/f2-course')
  })

  it('the end of a course offers one other course under Try next', () => {
    installSiteExtension({
      id: 'slopes',
      kind: 'course',
      name: 'Slopes',
      subject: 'Math',
      author: 'Syntax',
      quietLine: 'Rise over run.',
      cover: { hue: 'blue', art: 'slope', description: 'A slope' },
      lessons: [{ id: 's1', name: 'Rise' }],
      source: 'device',
    })
    const course = makeCourse({ completedLessonIds: ['l1', 'l2', 'l3', 'l4'] })
    const onNavigate = vi.fn()
    render(
      <CourseRemakePage courseId={course.id} lessonId="l5" course={course} onNavigate={onNavigate} />,
    )
    fireEvent.click(screen.getByTestId('lesson-choice-check'))
    fireEvent.click(screen.getByTestId('lesson-check'))
    fireEvent.click(screen.getByTestId('lesson-check'))
    expect(screen.getByRole('heading', { name: 'Try next' })).toBeTruthy()
    expect(screen.getByTestId('lesson-try-next-course').getAttribute('aria-label')).toBe('Slopes')
    fireEvent.click(screen.getByTestId('lesson-try-next-course'))
    expect(onNavigate).toHaveBeenCalledWith('/course/slopes')
  })

  it('the lesson bar fills when the page is done', () => {
    const course = makeCourse()
    render(
      <CourseRemakePage courseId={course.id} lessonId="l1" course={course} onNavigate={vi.fn()} />,
    )
    const bar = screen.getByTestId('lesson-page-bar')
    expect(bar.getAttribute('aria-valuetext')).toBe('Page 1 of 1')
    expect(bar.getAttribute('aria-valuenow')).toBe('0')
    fireEvent.click(screen.getByTestId('lesson-choice-check'))
    fireEvent.click(screen.getByTestId('lesson-check'))
    expect(bar.getAttribute('aria-valuenow')).toBe('1')
  })

  it('a finished lesson opens with the bar full', () => {
    const course = makeCourse({ completedLessonIds: ['l1'] })
    render(
      <CourseRemakePage courseId={course.id} lessonId="l1" course={course} onNavigate={vi.fn()} />,
    )
    expect(screen.getByTestId('lesson-page-bar').getAttribute('aria-valuenow')).toBe('1')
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
    const sounds = screen.getByTestId('lesson-sounds')
    expect(sounds.getAttribute('aria-label')).toBe('Sounds')
    fireEvent.click(within(sounds).getByRole('button', { name: 'Off' }))
    expect(onSoundChange).toHaveBeenCalledWith(false)
    expect(screen.queryByTestId('page-course-remake')).toBeNull()
  })

  it('removes a course from the Library and keeps its progress', () => {
    setSamplesEnabledForTest(true)
    markCourseLessonFinished('sample-curves-and-motion', 'cm-8', 8)
    const before = getSiteCourses({ samples: true })
    const course = before.courses.find(item => item.id === 'sample-curves-and-motion')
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
    expect(onNotice).toHaveBeenCalledWith('Curves in Motion removed')
    expect(onNavigate).not.toHaveBeenCalled()
    expect(readLeftLibrary().has('sample-curves-and-motion')).toBe(true)
    const after = getSiteCourses({ samples: true })
    expect(after.courses.some(item => item.id === 'sample-curves-and-motion')).toBe(false)
    const again = after.available.find(item => item.id === 'sample-curves-and-motion')
    expect(again?.progress.completedLessonIds).toContain('cm-8')
    expect(readCourseProgress('sample-curves-and-motion').completedLessonIds).toContain('cm-8')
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
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Distance over time')
    expect(screen.getByTestId('course-progress-line').textContent).toBe('Curves in Motion, lesson 1 of 5')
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
