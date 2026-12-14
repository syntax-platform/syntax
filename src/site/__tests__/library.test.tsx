import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { Router } from 'wouter'
import { memoryLocation } from 'wouter/memory-location'
import type { LibraryCourse } from '../library/libraryModel'
import { LibraryPage, type LibraryPageProps } from '../library/LibraryPage'
import { findSchoolFromCodeOrLink, readJoinedSchools, setSchoolClasses } from '../library/schools'

function makeCourse(overrides: Partial<LibraryCourse> & { id: string; name: string }): LibraryCourse {
  return {
    subject: 'Math',
    author: 'Syntax',
    completedLessons: 0,
    totalLessons: 4,
    hasOpenedLesson: false,
    lastOpenedAt: null,
    addedAt: 1_765_000_000_000,
    finishedAt: null,
    hue: 'blue',
    art: 'slope',
    ...overrides,
  }
}

const COURSES = [
  makeCourse({ id: 'a', name: 'Alpha Course' }),
  makeCourse({ id: 'b', name: 'Beta Course', completedLessons: 4, finishedAt: 1_765_000_000_000 }),
  makeCourse({ id: 'c', name: 'Gamma Course', completedLessons: 1, hasOpenedLesson: true }),
]

function renderLibrary(props: Partial<LibraryPageProps> = {}, path = '/library', search = '') {
  const loc = memoryLocation({ path, searchPath: search, record: true })
  const onNavigate = vi.fn()
  render(
    <Router hook={loc.hook} searchHook={loc.searchHook}>
      <LibraryPage
        searchValue=""
        onSearchChange={vi.fn()}
        onNavigate={onNavigate}
        onSearchAllOfSyntax={vi.fn()}
        coursesOverride={COURSES}
        statusOverride="ready"
        isOfflineOverride={false}
        samplesOverride={false}
        {...props}
      />
    </Router>,
  )
  return { onNavigate }
}

beforeEach(() => {
  localStorage.clear()
  window.scrollTo = vi.fn()
  Element.prototype.scrollIntoView = vi.fn()
})
afterEach(() => cleanup())

describe('Library with classes', () => {
  it('shows a new account an empty Library with Add a Class and Add a Course side by side', () => {
    renderLibrary({ coursesOverride: [] })
    const empty = screen.getByTestId('library-empty')
    expect(within(empty).getByText('Add a Class')).toBeTruthy()
    expect(within(empty).getByText('Add a Course')).toBeTruthy()
    expect(screen.queryByTestId('library-count')).toBeNull()
  })

  it('opens a course from its tile, never from a card', () => {
    const { onNavigate } = renderLibrary()
    fireEvent.click(screen.getAllByTestId('library-course-card')[0]!)
    expect(onNavigate).toHaveBeenCalledWith(expect.stringMatching(/^\/course\//))
  })

  it('hides finished courses and shows them again', () => {
    renderLibrary()
    const names = () => screen.getAllByTestId('library-course-card').map(el => el.getAttribute('data-course-id'))
    expect(names()).toContain('b')
    fireEvent.click(screen.getByTestId('library-hide-finished'))
    expect(names()).not.toContain('b')
    fireEvent.click(screen.getByTestId('library-hide-finished'))
    expect(names()).toContain('b')
  })

  it('finds a school from a code or a link, and never from a wrong code', () => {
    expect(findSchoolFromCodeOrLink('academy')?.name).toBe('Example Academy')
    expect(findSchoolFromCodeOrLink('https://example.test/#/library?join=TUTORING')?.name).toBe('Example Tutoring')
    expect(findSchoolFromCodeOrLink('nope')).toBeNull()
  })

  it('adds a school with its ticked classes, then shows a tab for it and its courses unlocked', () => {
    renderLibrary()
    fireEvent.click(screen.getByTestId('library-add-class'))
    fireEvent.change(screen.getByTestId('add-class-code'), { target: { value: 'ACADEMY' } })
    fireEvent.click(screen.getByTestId('add-class-find'))
    fireEvent.click(screen.getAllByTestId('add-class-tick')[0]!)
    act(() => {
      fireEvent.click(screen.getByTestId('add-class-save'))
    })
    expect(readJoinedSchools()).toEqual([{ schoolId: 'example-academy', classIds: ['ea-math-9'] }])
    expect(screen.getByTestId('library-tab-classes')).toBeTruthy()
    expect(screen.getByTestId('library-tab-school').textContent).toBe('Example Academy')
    expect(screen.getByTestId('library-class-tile').getAttribute('aria-disabled')).toBeNull()
  })

  it('swaps between Classes and the full Library', () => {
    setSchoolClasses('example-academy', ['ea-math-9'])
    renderLibrary()
    expect(screen.getByTestId('library-classes')).toBeTruthy()
    fireEvent.click(screen.getByTestId('library-full'))
    expect(screen.getByTestId('library-full').textContent).toBe('Back to Classes')
  })

  it('keeps past classes in a closed fold', () => {
    setSchoolClasses('example-academy', ['ea-math-9', 'ea-math-8'])
    renderLibrary()
    const fold = screen.getByTestId('library-past-classes')
    expect(fold.getAttribute('aria-expanded')).toBe('false')
    expect(screen.getAllByTestId('library-class-tile')).toHaveLength(1)
  })
})
