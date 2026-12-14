import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { LazyMotion, MotionConfig, domAnimation } from 'framer-motion'
import { markCourseLessonFinished, resetSiteExtensionsForTest } from '../courses'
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

describe('Syntax v3 Section 3: School tab, Add a Class, Stream posts, and Classwork', () => {
  beforeEach(() => {
    localStorage.clear()
    resetSiteExtensionsForTest()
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
    resetSiteExtensionsForTest()
    resetStudentStoreForTest()
  })

  it('renders shield crest, Official check without town subtext, icon-only Accolades key, separated community classes, due chips, and Past Classes', () => {
    const onNavigate = vi.fn()
    render(wrap(<SchoolPage schoolId="study-academy" showSema={false} onNavigate={onNavigate} />))

    const bar = screen.getByTestId('school-sticky-bar')
    expect(bar.textContent).toContain('Study Academy')
    expect(bar.textContent).not.toContain('Riverside')
    expect(screen.getByTestId('school-official-badge')).toBeTruthy()
    expect(screen.getByTestId('school-add-class')).toBeTruthy()

    // R6: Accolades key is icon-only (no word or number inside)
    const accBtn = screen.getByTestId('school-accolades')
    expect(accBtn.textContent?.trim()).toBe('')
    expect(accBtn.getAttribute('title')).toBe('Accolades')
    expect(document.querySelector('.hc-shell')).toBeNull()

    // Official classes sit in the main grid; Community classes sit after a divider
    const officialGrid = screen.getByTestId('school-classes-grid')
    const communitySec = screen.getByTestId('school-community-classes')
    expect(within(officialGrid).getAllByTestId(/^class-tile-/).map(el => el.dataset.testid)).toEqual([
      'class-tile-ea-math-10',
      'class-tile-ea-science-10',
      'class-tile-ea-english-10',
    ])
    expect(within(communitySec).getByTestId('class-tile-ea-computing-club')).toBeTruthy()
    expect(communitySec.textContent).toContain('Community Classes')

    const math = screen.getByTestId('class-tile-ea-math-10')
    expect(math.textContent).toContain('Math')
    expect(math.textContent).toContain('MTH-10A')
    expect(math.textContent).toContain('Teacher A')
    expect(within(math).getByTestId('class-due-ea-math-10').textContent).toBe('Due Friday')

    // Pin Science: moves to the front of official classes
    fireEvent.click(screen.getByTestId('class-more-ea-science-10'))
    fireEvent.click(screen.getByTestId('class-pin-ea-science-10'))
    expect(within(officialGrid).getAllByTestId(/^class-tile-/)[0]!.dataset.testid).toBe('class-tile-ea-science-10')
    expect(screen.getByTestId('class-tile-ea-science-10').hasAttribute('data-pinned')).toBe(true)

    // Add a Class sheet opens with code field, school classes, and Another School
    fireEvent.click(screen.getByTestId('school-add-class'))
    const addSheet = screen.getByTestId('add-class-sheet')
    expect(within(addSheet).getByTestId('add-class-code-input')).toBeTruthy()
    expect(within(addSheet).getByTestId('add-class-another-school')).toBeTruthy()
    expect(within(addSheet).getByTestId('add-class-list')).toBeTruthy()
    fireEvent.keyDown(window, { key: 'Escape' })

    // Past Classes starts closed and opens on click
    expect(screen.queryByTestId('school-past-list')).toBeNull()
    fireEvent.click(screen.getByTestId('school-past-toggle'))
    expect(screen.getByTestId('school-past-list').textContent).toContain('No Longer Used')

    // Clicking a class tile opens it directly on its Stream
    fireEvent.click(screen.getByTestId('open-class-ea-math-10'))
    expect(onNavigate).toHaveBeenCalledWith('/school/study-academy/class/ea-math-10')
  })

  it('opens a class on Stream first, organizes Classwork by topic with Sort and closed Finished/Archived folders', () => {
    // Finish Clocks and Leftovers so we verify the closed Finished folder in Classwork
    markCourseLessonFinished('sample-modular-clocks', 'what-time-is-it-after', 4)
    markCourseLessonFinished('sample-modular-clocks', 'what-day-is-it-then', 4)
    markCourseLessonFinished('sample-modular-clocks', 'what-is-left-over', 4)
    markCourseLessonFinished('sample-modular-clocks', 'can-a-last-digit-catch-it', 4)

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

    // Stream is shown first with due chip and calm finished attachment (no Start button on finished)
    const stream = screen.getByTestId('class-stream')
    expect(stream.textContent).toContain("Friday's test")
    expect(stream.textContent).toContain('Due Friday')
    const finishedAtt = screen.getByTestId('stream-item-st-1-1')
    expect(finishedAtt.className).toContain('is-completed')
    expect(finishedAtt.textContent).not.toContain('Start')

    fireEvent.click(screen.getByTestId('stream-item-st-1'))
    expect(onNavigate).toHaveBeenCalledWith(
      '/course/sample-counting-arrangements/lesson/does-the-lineup-change',
    )

    // Switch to Classwork: grouped by topic by default, Sort dropdown, no Hide Done toggle
    fireEvent.click(screen.getByRole('button', { name: 'Classwork' }))
    expect(screen.getByTestId('class-classwork')).toBeTruthy()
    expect(screen.getByTestId('cw-topic-counting-patterns')).toBeTruthy()
    expect(screen.queryByTestId('classwork-hide-completed')).toBeNull()

    // Sort by Due Date works
    fireEvent.click(screen.getByTestId('classwork-sort-trigger'))
    fireEvent.click(screen.getByTestId('classwork-sort-due'))
    expect(screen.getByTestId('classwork-sorted-list')).toBeTruthy()

    // Switch back to By Topic and filter to Reading Data
    fireEvent.click(screen.getByTestId('classwork-sort-trigger'))
    fireEvent.click(screen.getByTestId('classwork-sort-teacher'))
    fireEvent.click(screen.getByTestId('classwork-topic-reading-data'))
    expect(screen.queryByTestId('cw-topic-counting-patterns')).toBeNull()
    expect(screen.getByTestId('cw-topic-reading-data')).toBeTruthy()
    fireEvent.click(screen.getByTestId('classwork-topic-all'))

    // Finished folder starts closed and opens on click
    expect(screen.queryByTestId('classwork-finished-list')).toBeNull()
    fireEvent.click(screen.getByTestId('classwork-finished-toggle'))
    expect(screen.getByTestId('classwork-finished-list').textContent).toContain('Clocks and Leftovers')

    // Archived folder starts closed and opens on click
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
