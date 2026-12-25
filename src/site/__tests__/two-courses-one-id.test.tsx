// Two different courses that arrive with the same id. The second used to replace the first in the
// Library and open with the first one's finished lessons and saved places.
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import type { CourseDoc } from '@syntax-platform/course'
import { getSiteCourses, saveCourse, markCourseLessonFinished, readCourseProgress, readSavedCourses, removeCourse } from '../courses'
import { courseIdToAdd } from '../courses/courseIds'
import { deviceProgress } from '../courses/progress'
import { CreateApp } from '../create/CreateApp'
import type { Draft, DraftStore } from '../create/contract'

const route = vi.hoisted(() => ({ path: '/create/course/first' }))
vi.mock('wouter', async load => ({
  ...(await load<typeof import('wouter')>()),
  useLocation: () => [route.path, () => {}],
  useSearch: () => '',
}))

const course = (word: string): CourseDoc => ({
  schemaVersion: 1, kind: 'course', id: 'new-course', name: 'New Course', levelSize: 4,
  lessons: [{
    id: 'introduction', name: `${word} Introduction`,
    pages: [1, 2].map(n => ({ id: `p${n}`, kind: 'text', input: { body: `${word} ${n}.` } })),
  }],
})

function storeOf(...drafts: Draft[]): DraftStore {
  const map = new Map(drafts.map(draft => [draft.id, draft]))
  return {
    list: () => [...map.values()],
    get: (id: string) => map.get(id),
    save: (draft: Draft) => (map.set(draft.id, draft), { ok: true }),
    subscribe: () => () => {},
  } as unknown as DraftStore
}
const draft = (id: string, doc: CourseDoc, more: Partial<Draft> = {}): Draft => ({
  id, ask: { words: id, who: 'me', length: 'half-hour' }, ai: 'chatgpt', course: doc, marks: {}, past: [],
  createdAt: 1, changedAt: 1, ...more,
})
async function add(store: DraftStore, id: string) {
  route.path = `/create/course/${id}`
  render(<CreateApp onNavigate={() => {}} store={store} />)
  fireEvent.click(await screen.findByTestId('flow-library'))
  cleanup()
}
const lessons = () => getSiteCourses().courses.map(item => [item.id, item.lessons[0]!.name, item.progress.completedLessonIds])

// The first opening loads this page's code, which takes longer than a test waits when the computer is busy.
beforeAll(() => import('../create/flow'), 60_000)

afterEach(() => {
  cleanup()
  localStorage.clear()
})

describe('two made courses with the same name', () => {
  it('are two courses, and finishing one leaves the other alone', async () => {
    const store = storeOf(draft('first', course('Cells')), draft('second', course('Tides')))
    await add(store, 'first')
    markCourseLessonFinished('new-course', 'introduction', 1)
    const pages = course('Cells').lessons[0]!.pages
    const place = { ...deviceProgress('new-course', 'introduction', pages, 1).get('new-course').introduction, finished: true, pageId: 'p2' }
    deviceProgress('new-course', 'introduction', pages, 1).set('new-course', 'introduction', place)
    const saved = localStorage.getItem('syntax.course.state.v1')

    await add(store, 'second')
    expect(lessons()).toEqual([
      ['new-course', 'Cells Introduction', ['introduction']],
      ['new-course-2', 'Tides Introduction', []],
    ])
    expect(localStorage.getItem('syntax.course.state.v1')).toBe(saved)
    expect(store.get('second')).toMatchObject({ libraryId: 'new-course-2', course: { id: 'new-course-2' } })
  })

  it('updating a made course keeps its id and its progress', async () => {
    const store = storeOf(draft('first', course('Cells')))
    await add(store, 'first')
    markCourseLessonFinished('new-course', 'introduction', 1)
    const current = store.get('first')!
    store.save({ ...current, course: { ...current.course!, name: 'All About Cells' } })
    await add(store, 'first')
    expect(lessons()).toEqual([['new-course', 'Cells Introduction', ['introduction']]])
    expect(readSavedCourses()[0]!.name).toBe('All About Cells')
  })

  it('a new course does not start with the progress of one that was removed', async () => {
    const store = storeOf(draft('first', course('Cells')), draft('second', course('Tides')))
    await add(store, 'first')
    markCourseLessonFinished('new-course', 'introduction', 1)
    removeCourse('new-course')
    await add(store, 'second')
    expect(lessons()).toEqual([['new-course-2', 'Tides Introduction', []]])
    expect(readCourseProgress('new-course').completedLessonIds).toEqual(['introduction'])
  })

  it('a course that was already replaced this way comes back as its own when it is added again', async () => {
    const store = storeOf(
      draft('first', course('Cells'), { libraryId: 'new-course' }),
      draft('second', course('Tides'), { libraryId: 'new-course' }),
    )
    saveCourse({ id: 'new-course', name: 'New Course', doc: course('Tides') })
    markCourseLessonFinished('new-course', 'introduction', 1)
    await add(store, 'first')
    expect(lessons()).toEqual([
      ['new-course', 'Tides Introduction', ['introduction']],
      ['new-course-2', 'Cells Introduction', []],
    ])
  })
})

describe('a course file whose id is taken', () => {
  it('gets its own id when it is another course, and keeps the id when it is a newer copy', () => {
    saveCourse({ id: 'new-course', name: 'Cells', doc: { ...course('Cells'), name: 'Cells' } })
    expect(courseIdToAdd({ ...course('Tides'), name: 'Tides' })).toBe('new-course-2')
    expect(courseIdToAdd({ ...course('Cells'), name: 'Cells, Second Edition' })).toBe('new-course')
    expect(courseIdToAdd({ ...course('Rewritten'), name: 'Cells' })).toBe('new-course')
    expect(courseIdToAdd({ ...course('Tides'), id: 'tides' })).toBe('tides')
  })
})
