import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { LazyMotion, MotionConfig, domAnimation } from 'framer-motion'
import { resetSiteExtensionsForTest } from '../courses'
import { LibraryPage } from '../library/LibraryPage'

function wrap(node: React.ReactNode) {
  return (
    <LazyMotion features={domAnimation}>
      <MotionConfig reducedMotion="always">{node}</MotionConfig>
    </LazyMotion>
  )
}

describe('Syntax v3 Section 6: Others and Library', () => {
  beforeEach(() => {
    localStorage.clear()
    resetSiteExtensionsForTest()
  })

  afterEach(() => {
    cleanup()
    localStorage.clear()
    resetSiteExtensionsForTest()
  })

  it('switches between Installed and All Courses shelves by topic, adds a course, and opens compact Search Library', () => {
    const onNavigate = vi.fn()
    render(
      wrap(
        <LibraryPage
          searchValue=""
          onSearchChange={vi.fn()}
          onNavigate={onNavigate}
          onSearchAllOfSyntax={vi.fn()}
          samplesOverride={false}
        />,
      ),
    )

    // Installed starts empty with Browse All Courses
    expect(screen.getByTestId('library-empty')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'All Courses' }))

    // Topic shelves appear (Math, Science, Computing, Data)
    expect(screen.getByTestId('library-all-shelves')).toBeTruthy()
    expect(screen.getByTestId('library-shelf-math')).toBeTruthy()
    expect(screen.getByTestId('library-shelf-computing')).toBeTruthy()

    // Pressing Add installs the course
    fireEvent.click(screen.getByTestId('library-add-sample-boolean-circuits'))
    expect(screen.queryByTestId('library-add-sample-boolean-circuits')).toBeNull()

    // Compact in-place Search Library icon -> field -> close back to icon
    fireEvent.click(screen.getByTestId('library-search-toggle'))
    const input = screen.getByTestId('library-search-input') as HTMLInputElement
    expect(input.placeholder).toBe('Search Library')
    fireEvent.change(input, { target: { value: 'Orbits' } })
    expect(screen.getByTestId('library-all-course-sample-orbits-and-gravity')).toBeTruthy()
    expect(screen.queryByTestId('library-all-course-sample-boolean-circuits')).toBeNull()

    fireEvent.click(screen.getByTestId('library-search-close'))
    expect(screen.queryByTestId('library-search-input')).toBeNull()
    expect(screen.getByTestId('library-search-toggle')).toBeTruthy()

    // Filter button opens Topic + Hide Finished menu
    fireEvent.click(screen.getByTestId('library-filter-btn'))
    expect(screen.getByTestId('filter-hide-finished')).toBeTruthy()
    fireEvent.click(screen.getByTestId('filter-topic-math'))
    expect(screen.getByTestId('library-shelf-math')).toBeTruthy()
    expect(screen.queryByTestId('library-shelf-computing')).toBeNull()
  })
})
