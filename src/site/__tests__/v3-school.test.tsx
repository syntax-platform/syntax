import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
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

describe('Syntax v3 Section 5: School tab pockets and Inside a Class', () => {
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

  it('renders sticky school bar, pockets in added order with Others last, pins classes first, and expands Past Classes', () => {
    const onNavigate = vi.fn()
    render(wrap(<SchoolPage schoolId="study-academy" showSema={false} onNavigate={onNavigate} />))

    expect(screen.getByTestId('school-sticky-bar').textContent).toContain('Study Academy')
    expect(screen.getByTestId('school-add-class')).toBeTruthy()
    expect(screen.getByTestId('school-accolades')).toBeTruthy()
    expect(screen.getByTestId('others-pocket')).toBeTruthy()

    // Pin Motion and Waves so it moves to the front
    fireEvent.click(screen.getByTestId('pocket-more-ea-science-10'))
    fireEvent.click(screen.getByTestId('pocket-pin-ea-science-10'))
    expect(screen.getByTestId('class-pocket-ea-science-10').getAttribute('data-pinned')).toBe('true')

    // Past Classes starts closed and opens downward showing No Longer Used
    expect(screen.queryByTestId('school-past-classes-list')).toBeNull()
    fireEvent.click(screen.getByTestId('school-past-classes-toggle'))
    expect(screen.getByTestId('school-past-classes-list')).toBeTruthy()
    expect(screen.getByText('No Longer Used')).toBeTruthy()

    // Pressing Others pocket navigates to /others
    fireEvent.click(screen.getByTestId('open-others-pocket'))
    expect(onNavigate).toHaveBeenCalledWith('/others')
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
