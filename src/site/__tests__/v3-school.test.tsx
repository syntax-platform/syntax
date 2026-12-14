import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { LazyMotion, MotionConfig, domAnimation } from 'framer-motion'
import { resetStudentStoreForTest } from '../v3/studentStore'
import { SchoolPage } from '../school/SchoolPage'
import { ClassPage } from '../school/ClassPage'

function wrap(node: React.ReactNode) {
  return (
    <LazyMotion features={domAnimation}>
      <MotionConfig reducedMotion="always">{node}</MotionConfig>
    </LazyMotion>
  )
}

describe('Syntax v3 Section 5: School tab shelves and Inside a Class', () => {
  beforeEach(() => {
    localStorage.clear()
    resetStudentStoreForTest({
      onboardingDone: true,
      mode: 'school',
      joinedSchoolIds: ['study-academy'],
      gradesBySchool: { 'study-academy': 'Grade 10' },
      joinedClassIds: ['ea-math-10', 'ea-science-10', 'ea-computing-club'],
      pinnedClassIds: [],
    })
  })

  afterEach(() => {
    cleanup()
    localStorage.clear()
    resetStudentStoreForTest()
  })

  it('renders the school bar, one shelf per class with its course tiles, pins a class to the top, and ends with Past Classes', () => {
    const onNavigate = vi.fn()
    render(wrap(<SchoolPage schoolId="study-academy" showSema={false} onNavigate={onNavigate} />))

    expect(screen.getByTestId('school-sticky-bar').textContent).toContain('Study Academy')
    expect(screen.getByTestId('school-add-class')).toBeTruthy()
    expect(screen.getByTestId('school-accolades')).toBeTruthy()
    // No pockets, no Others pocket, no carousels: the cards live only in Accolades
    expect(document.querySelector('.hc-shell')).toBeNull()
    expect(screen.queryByText('Others')).toBeNull()

    const shelves = () => screen.getAllByTestId(/^class-shelf-/).map(el => el.dataset.testid)
    expect(shelves()).toEqual(['class-shelf-ea-math-10', 'class-shelf-ea-science-10', 'class-shelf-ea-computing-club'])
    const math = screen.getByTestId('class-shelf-ea-math-10')
    expect(within(math).getAllByTestId('school-course-card').length).toBeGreaterThan(0)

    // Pin Motion and Waves: it moves to the top
    fireEvent.click(screen.getByTestId('class-more-ea-science-10'))
    fireEvent.click(screen.getByTestId('class-pin-ea-science-10'))
    expect(shelves()[0]).toBe('class-shelf-ea-science-10')
    expect(screen.getByTestId('class-shelf-ea-science-10').hasAttribute('data-pinned')).toBe(true)

    // Past Classes is the last shelf, open, with No Longer Used shown
    expect(screen.getByTestId('school-past-classes').textContent).toContain('No Longer Used')

    // A class opens from its Open Class button, and a course from its tile
    fireEvent.click(screen.getByTestId('open-class-ea-math-10'))
    expect(onNavigate).toHaveBeenCalledWith('/school/study-academy/class/ea-math-10')
    fireEvent.click(within(math).getAllByTestId('school-course-card')[0]!)
    expect(onNavigate).toHaveBeenCalledWith(expect.stringMatching(/^\/course\//))
  })

  it('renders inside a class with sticky header, official/community mark, Update button, Stream first, and Classwork Next Up', () => {
    const onNavigate = vi.fn()
    render(wrap(<ClassPage schoolId="study-academy" classId="ea-math-10" onNavigate={onNavigate} />))

    expect(screen.getByTestId('class-sticky-header').textContent).toContain('Foundations of Math')
    // Press standing badge to reveal explanation
    fireEvent.click(screen.getByTestId('class-standing-badge'))
    expect(screen.getByTestId('class-standing-text').textContent).toBe('Official. Made by Teacher A.')

    // Update button present and disappears once pressed
    const updateBtn = screen.getByTestId('class-update-btn')
    expect(updateBtn).toBeTruthy()
    fireEvent.click(updateBtn)
    expect(screen.queryByTestId('class-update-btn')).toBeNull()

    // Classwork shows Next Up and topic shelves
    fireEvent.click(screen.getByRole('button', { name: 'Classwork' }))
    expect(screen.getByTestId('class-next-up')).toBeTruthy()
    expect(screen.getByTestId('class-course-sample-counting-arrangements')).toBeTruthy()

    // Stream comes first and opens the exact thing
    fireEvent.click(screen.getByRole('button', { name: 'Stream' }))
    expect(screen.getByTestId('class-stream')).toBeTruthy()
    fireEvent.click(screen.getByTestId('stream-item-st-1'))
    expect(onNavigate).toHaveBeenCalledWith(
      '/course/sample-counting-arrangements/lesson/does-the-lineup-change',
    )
  })

  it('shows community symbol and course creator on student-made classes', () => {
    render(wrap(<ClassPage schoolId="study-academy" classId="ea-computing-club" onNavigate={vi.fn()} />))
    expect(screen.getByTestId('class-creator').textContent).toContain('Course by Student A')
    fireEvent.click(screen.getByTestId('class-standing-badge'))
    expect(screen.getByTestId('class-standing-text').textContent).toBe('Unofficial. Made by Student A.')
  })
})
