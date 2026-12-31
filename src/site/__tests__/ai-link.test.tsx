// The link on an AI's card names a course by its id on the server. It opens the course as the Library has it.
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { act, cleanup, render, screen, waitFor } from '@testing-library/react'
import type { CourseDoc } from '@syntax-platform/course'
import { memoryLocation } from 'wouter/memory-location'
import { SAVED_COURSES_KEY } from '../courses'
import { saveCourse } from '../courses/saved'
import { libraryAddress } from '../frame/routeState'
import { SiteWithCourses } from './testCourses'

const SERVER_ID = '8c1f0f2e-1111-2222-3333-444455556666'
const pages = [{ id: 'p', kind: 'text', input: { body: 'A loop runs its lines again.' } }]
const doc = { schemaVersion: 1, kind: 'course', id: 'mine', name: 'My Loops', subject: 'Computing', lessons: [{ id: 'one', name: 'Again', pages }] } as unknown as CourseDoc
const save = () => saveCourse({ id: 'mine', name: 'My Loops', doc, serverId: SERVER_ID, serverVersion: 1, source: 'device' })

beforeEach(() => {
  localStorage.clear()
  sessionStorage.clear()
  window.scrollTo = vi.fn()
})
afterEach(cleanup)

function open(path: string) {
  const loc = memoryLocation({ path, record: true })
  render(<SiteWithCourses channelOverride="dev" routerHook={loc.hook} />)
}
/** A course opens in its place in the Library. */
const opened = () => waitFor(() => {
  expect(screen.queryByTestId('page-not-here')).toBeNull()
  expect(document.querySelector('[data-row="mine"][data-open], [data-course-id="mine"]')?.textContent).toContain('My Loops')
})

it('opens a published course from the id its AI was given', async () => {
  save()
  open(`/course/${SERVER_ID}`)
  await opened()
})

it('opens it once it reaches this device', async () => {
  localStorage.setItem(SAVED_COURSES_KEY, '[]')
  open(`/course/${SERVER_ID}`)
  expect(await screen.findByTestId('page-not-here')).toBeTruthy()
  act(() => void save())
  await opened()
})

it('keeps the lesson the link leads to, and leaves every other address alone', () => {
  const find = (id: string) => (id === SERVER_ID ? 'mine' : undefined)
  expect(libraryAddress(`/course/${SERVER_ID}/lesson/one`, find)).toBe('/course/mine/lesson/one')
  for (const path of ['/course/mine', '/course/', '/library', `/community/course/${SERVER_ID}`]) expect(libraryAddress(path, find), path).toBeNull()
})
