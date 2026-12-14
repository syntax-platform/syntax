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

describe('Syntax v3 Section 5: School tab class tiles, Stream posts, and Classwork', () => {
  beforeEach(() => {
    localStorage.clear()
    resetStudentStoreForTest({
      onboardingDone: true,
      mode: 'school',
      joinedSchoolIds: ['study-academy'],
      gradesBySchool: { 'study-academy': 'Grade 10' },
      joinedClassIds: ['ea-math-10', 'ea-science-10', 'ea-english-10', 'ea-computing-club'],
      pinnedClassIds: [],
    })
  })

  afterEach(() => {
    cleanup()
    localStorage.clear()
    resetStudentStoreForTest()
  })

  it('renders Google Classroom-style class tiles with codes and teachers, pins a class, and collapses Past Classes', () => {
    const onNavigate = vi.fn()
    render(wrap(<SchoolPage schoolId="study-academy" showSema={false} onNavigate={onNavigate} />))

    expect(screen.getByTestId('school-sticky-bar').textContent).toContain('Study Academy')
    expect(screen.getByTestId('school-add-class')).toBeTruthy()
    expect(screen.getByTestId('school-accolades')).toBeTruthy()
    expect(document.querySelector('.hc-shell')).toBeNull()

    const tiles = () => screen.getAllByTestId(/^class-tile-/).map(el => el.dataset.testid)
    expect(tiles()).toEqual([
      'class-tile-ea-math-10',
      'class-tile-ea-science-10',
      'class-tile-ea-english-10',
      'class-tile-ea-computing-club',
    ])

    const math = screen.getByTestId('class-tile-ea-math-10')
    expect(math.textContent).toContain('Math')
    expect(math.textContent).toContain('MTH-10A')
    expect(math.textContent).toContain('Teacher A')

    // Pin Science: moves to the front
    fireEvent.click(screen.getByTestId('class-more-ea-science-10'))
    fireEvent.click(screen.getByTestId('class-pin-ea-science-10'))
    expect(tiles()[0]).toBe('class-tile-ea-science-10')
    expect(screen.getByTestId('class-tile-ea-science-10').hasAttribute('data-pinned')).toBe(true)

    // Past Classes starts closed and opens on click
    expect(screen.queryByTestId('school-past-list')).toBeNull()
    fireEvent.click(screen.getByTestId('school-past-toggle'))
    expect(screen.getByTestId('school-past-list').textContent).toContain('No Longer Used')

    // Clicking a class tile opens it directly on its Stream
    fireEvent.click(screen.getByTestId('open-class-ea-math-10'))
    expect(onNavigate).toHaveBeenCalledWith('/school/study-academy/class/ea-math-10')
  })

  it('opens a class on Stream posts with teacher avatars and 3D lesson attachments, and organizes Classwork by topic with Archived Work', () => {
    const onNavigate = vi.fn()
    render(wrap(<ClassPage schoolId="study-academy" classId="ea-math-10" onNavigate={onNavigate} />))

    const header = screen.getByTestId('class-sticky-header')
    expect(header.textContent).toContain('Math')
    expect(header.textContent).toContain('MTH-10A')
    expect(header.textContent).toContain('Teacher A')

    fireEvent.click(screen.getByTestId('class-standing-badge'))
    expect(screen.getByTestId('class-standing-text').textContent).toBe('Official. Made by Teacher A.')

    // Update button clears once clicked
    const updateBtn = screen.getByTestId('class-update-btn')
    fireEvent.click(updateBtn)
    expect(screen.queryByTestId('class-update-btn')).toBeNull()

    // Stream is shown first with teacher post and attached 3D lesson buttons
    const stream = screen.getByTestId('class-stream')
    expect(stream.textContent).toContain("Friday's test")
    fireEvent.click(screen.getByTestId('stream-item-st-1'))
    expect(onNavigate).toHaveBeenCalledWith(
      '/course/sample-counting-arrangements/lesson/does-the-lineup-change',
    )

    // Switch to Classwork: topic list, filterable, and Archived Work hidden in bottom dropdown
    fireEvent.click(screen.getByRole('button', { name: 'Classwork' }))
    expect(screen.getByTestId('class-classwork')).toBeTruthy()
    expect(screen.getByTestId('cw-topic-counting-patterns')).toBeTruthy()
    expect(screen.getByTestId('class-course-sample-counting-arrangements')).toBeTruthy()

    // Filter to a single topic
    fireEvent.click(screen.getByTestId('classwork-topic-reading-data'))
    expect(screen.queryByTestId('cw-topic-counting-patterns')).toBeNull()
    expect(screen.getByTestId('cw-topic-reading-data')).toBeTruthy()
    fireEvent.click(screen.getByTestId('classwork-topic-all'))

    // Archived Work is collapsed by default, opens on click
    expect(screen.queryByTestId('classwork-archive-list')).toBeNull()
    fireEvent.click(screen.getByTestId('classwork-archive-toggle'))
    expect(within(screen.getByTestId('classwork-archive-list')).getByTestId('archived-course-sample-sorting-and-order')).toBeTruthy()
  })

  it('shows community symbol and creator on student-made classes', () => {
    render(wrap(<ClassPage schoolId="study-academy" classId="ea-computing-club" onNavigate={vi.fn()} />))
    expect(screen.getByTestId('class-creator').textContent).toContain('Lessons by Student A')
    fireEvent.click(screen.getByTestId('class-standing-badge'))
    expect(screen.getByTestId('class-standing-text').textContent).toBe('Unofficial. Made by Student A.')
  })
})
