import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { Router } from 'wouter'
import { memoryLocation } from 'wouter/memory-location'
import { LazyMotion, MotionConfig, domAnimation } from 'framer-motion'
import { markCourseLessonFinished, resetSiteExtensionsForTest } from '../courses'
import { getStudentState, resetStudentStoreForTest, togglePinClass } from '../v3/studentStore'
import { SchoolPage } from '../school/SchoolPage'
import { ClassPage } from '../school/ClassPage'
import { AddClassSheet } from '../school/AddClassSheet'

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

  it('goes from the school tab straight into the last class, else the first, replacing the address so Back leaves', async () => {
    const first = memoryLocation({ path: '/school/study-academy', record: true })
    render(wrap(<Router hook={first.hook}><SchoolPage schoolId="study-academy" showSema={false} onNavigate={vi.fn()} /></Router>))
    await waitFor(() => expect(first.history).toEqual(['/school/study-academy/class/ea-math-10']))
    cleanup()

    // Opening Science remembers it, and the tab goes back into Science next time
    render(wrap(<ClassPage schoolId="study-academy" classId="ea-science-10" onNavigate={vi.fn()} />))
    cleanup()
    const again = memoryLocation({ path: '/school/study-academy', record: true })
    render(wrap(<Router hook={again.hook}><SchoolPage schoolId="study-academy" showSema={false} onNavigate={vi.fn()} /></Router>))
    await waitFor(() => expect(again.history).toEqual(['/school/study-academy/class/ea-science-10']))
  })

  it('a school with none of your classes says so and offers Add a Class and last year\'s classes', () => {
    resetStudentStoreForTest({ onboardingDone: true, mode: 'school', joinedSchoolIds: ['study-academy'], joinedClassIds: [] })
    const onNavigate = vi.fn()
    render(wrap(<SchoolPage schoolId="study-academy" showSema={false} onNavigate={onNavigate} />))
    expect(screen.getByTestId('school-empty').textContent).toContain('No Classes Yet')
    fireEvent.click(screen.getByTestId('school-add-class'))
    expect(within(screen.getByTestId('add-class-sheet')).getByTestId('add-class-code-input')).toBeTruthy()
    fireEvent.keyDown(window, { key: 'Escape' })
    fireEvent.click(within(screen.getByTestId('past-class-ea-past-math-9')).getByRole('link'))
    expect(onNavigate).toHaveBeenCalledWith('/school/study-academy/class/ea-past-math-9')
  })

  it('lists every class in one press from the top right: yours, community, past, and Add a Class', () => {
    const onNavigate = vi.fn()
    render(wrap(<ClassPage schoolId="study-academy" classId="ea-math-10" onNavigate={onNavigate} />))
    expect(screen.getByTestId('page-class').textContent).not.toMatch(/[A-Z]{3}-\d/)
    expect(screen.queryByText('All Classes')).toBeNull()

    // Accolades stays one icon key, with its word for the pointer and screen readers
    const accolades = screen.getByTestId('school-accolades')
    expect(accolades.textContent?.trim()).toBe('')
    expect(accolades.getAttribute('title')).toBe('Accolades')

    fireEvent.click(screen.getByTestId('class-switcher'))
    const menu = screen.getByTestId('class-switcher-menu')
    expect(within(menu).getAllByRole('region').map(group => group.getAttribute('aria-label'))).toEqual(['Your Classes', 'Community Classes', 'Past Classes'])
    expect(Array.from(menu.querySelectorAll('.sx-switcher-name')).map(item => item.textContent)).toEqual([
      'Math', 'Science', 'English', 'Add a Class', 'Computing Club', 'Grade 9 Math', 'Sound Workshop',
    ])
    expect(within(screen.getByTestId('switch-to-ea-math-10')).getByLabelText('Open Now')).toBeTruthy()
    fireEvent.click(screen.getByTestId('switch-to-ea-science-10'))
    expect(onNavigate).toHaveBeenLastCalledWith('/school/study-academy/class/ea-science-10')

    // A pinned class comes first in the list
    act(() => togglePinClass('ea-english-10'))
    fireEvent.click(screen.getByTestId('class-switcher'))
    expect(screen.getByTestId('class-switcher-menu').querySelector('.sx-switcher-name')?.textContent).toBe('English')
    fireEvent.click(screen.getByTestId('switch-add-class'))
    const addSheet = screen.getByTestId('add-class-sheet')
    expect(within(addSheet).getByTestId('add-class-another-school')).toBeTruthy()
    expect(within(addSheet).getByTestId('add-class-list')).toBeTruthy()
    expect(addSheet.textContent).not.toMatch(/[A-Z]{3}-\d/)
  })

  it('opens a class on Stream first, organizes Classwork by topic with Sort and closed Finished/Archived folders', () => {
    // Finish Clocks and Leftovers so we verify the closed Finished folder in Classwork
    markCourseLessonFinished('sample-modular-clocks', 'what-time-is-it-after', 4)
    markCourseLessonFinished('sample-modular-clocks', 'what-day-is-it-then', 4)
    markCourseLessonFinished('sample-modular-clocks', 'what-is-left-over', 4)
    markCourseLessonFinished('sample-modular-clocks', 'can-a-last-digit-catch-it', 4)

    const onNavigate = vi.fn()
    render(wrap(<ClassPage schoolId="study-academy" classId="ea-math-10" onNavigate={onNavigate} />))

    const header = screen.getByRole('heading', { level: 1 }).closest('header')!
    expect(header.textContent).toContain('Math')
    expect(screen.getByTestId('page-class').textContent).not.toMatch(/[A-Z]{3}-\d/)
    expect(header.textContent).toContain('Teacher A')

    fireEvent.click(screen.getByTestId('class-standing-badge'))
    expect(within(header).getByRole('status').textContent).toBe('Official. Made by Teacher A.')

    // Update button clears once clicked
    const updateBtn = screen.getByTestId('class-update-btn')
    fireEvent.click(updateBtn)
    expect(screen.queryByTestId('class-update-btn')).toBeNull()

    // Stream is shown first with due chip and calm finished attachment (no Start button on finished)
    const stream = screen.getByTestId('class-stream')
    expect(stream.textContent).toContain("Friday's test")
    expect(stream.textContent).toContain('Due Friday')
    const finishedAtt = screen.getByTestId('stream-item-st-1-1')
    expect(finishedAtt.textContent).toContain('Done')
    expect(finishedAtt.textContent).not.toContain('Start')
    // Only the first unfinished lesson is the raised key
    expect(screen.getAllByTestId('class-next-lesson')).toHaveLength(1)
    expect(within(screen.getByTestId('stream-item-st-1')).getByTestId('class-next-lesson')).toBeTruthy()

    fireEvent.click(within(screen.getByTestId('stream-item-st-1')).getByRole('link'))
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

    expect(screen.getAllByTestId('class-next-lesson')).toHaveLength(1)

    // Switch back to By Topic and filter to Reading Data
    fireEvent.click(screen.getByTestId('classwork-sort-trigger'))
    fireEvent.click(screen.getByTestId('classwork-sort-topic'))
    fireEvent.click(screen.getByTestId('classwork-sort-trigger'))
    fireEvent.click(screen.getByTestId('classwork-topic-reading-data'))
    expect(screen.queryByTestId('cw-topic-counting-patterns')).toBeNull()
    expect(screen.getByTestId('cw-topic-reading-data')).toBeTruthy()
    fireEvent.click(screen.getByTestId('classwork-sort-trigger'))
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

  it('lists what is due soonest in any class beside the stream', () => {
    render(wrap(<ClassPage schoolId="study-academy" classId="ea-math-10" onNavigate={vi.fn()} />))
    const due = screen.getByTestId('class-due-soon')
    expect(within(due).getAllByRole('listitem').map(el => el.textContent)).toEqual([
      'Springs and PendulumsScience, Due Thursday',
      'Counting ArrangementsMath, Due Friday',
      'Circuits That DecideComputing Club, Due Friday',
      'Charts That Fool YouEnglish, Due Monday',
    ])
  })

  it('says who made a student-made class and never marks it official', () => {
    render(wrap(<ClassPage schoolId="study-academy" classId="ea-computing-club" onNavigate={vi.fn()} />))
    const header = screen.getByRole('heading', { level: 1 }).closest('header')!
    expect(header.textContent).toContain('Made by Student A')
    expect(screen.queryByTestId('class-standing-badge')).toBeNull()
  })

  it('edits and leaves a class from its menu, and keeps the rest', () => {
    const onNotice = vi.fn()
    const onNavigate = vi.fn()
    render(wrap(<ClassPage schoolId="study-academy" classId="ea-math-10" onNavigate={onNavigate} onNotice={onNotice} />))

    fireEvent.click(screen.getByTestId('class-more-ea-math-10'))
    fireEvent.click(screen.getByTestId('class-edit-ea-math-10'))
    fireEvent.click(screen.getByTestId('edit-class-teacher-teacher-b'))
    fireEvent.click(screen.getByTestId('edit-class-grade-grade-11'))
    fireEvent.click(screen.getByTestId('edit-class-save'))
    expect(getStudentState().classOverrides['ea-math-10']).toEqual({ teacherId: 'teacher-b', grade: 'Grade 11' })
    expect(screen.getByTestId('page-class').textContent).toContain('Grade 11')

    fireEvent.click(screen.getByTestId('class-more-ea-math-10'))
    fireEvent.click(screen.getByTestId('class-leave-ea-math-10'))
    expect(getStudentState().joinedClassIds).toEqual(['ea-science-10', 'ea-english-10', 'ea-computing-club'])
    expect(onNavigate).toHaveBeenLastCalledWith('/school/study-academy')
  })

  it('says what to do when a class code matches nothing, and adds the class a good code names', () => {
    resetStudentStoreForTest({ onboardingDone: true, mode: 'school', joinedSchoolIds: ['study-academy'], joinedClassIds: ['ea-math-10'] })
    const onAdded = vi.fn()
    render(wrap(<AddClassSheet open initialSchoolId="study-academy" showSema={false} onClose={vi.fn()} onAdded={onAdded} />))

    const code = screen.getByTestId('add-class-code-input')
    fireEvent.change(code, { target: { value: 'NOPE-99' } })
    expect(screen.queryByTestId('add-class-code-not-found')).toBeNull()
    fireEvent.blur(code)
    expect(screen.getByTestId('add-class-code-not-found').textContent).toContain('ask your teacher')

    fireEvent.change(code, { target: { value: 'wave 10b' } })
    expect(screen.getByTestId('add-class-code-preview').textContent).toContain('Science')
    fireEvent.click(screen.getByTestId('add-class-code-join'))
    expect(screen.getByTestId('add-class-confirmed').textContent).toContain('Science')
    expect(onAdded).toHaveBeenCalledWith('study-academy', 1)
    expect(getStudentState().joinedClassIds).toEqual(['ea-math-10', 'ea-science-10'])
  })

  it('a class address that leads nowhere says so and offers the way back', () => {
    const onNavigate = vi.fn()
    render(wrap(<ClassPage schoolId="study-academy" classId="no-such-class" onNavigate={onNavigate} />))
    expect(screen.getByTestId('class-not-found').textContent).toContain('Ask your teacher')
    fireEvent.click(screen.getByRole('button', { name: 'See Your Classes' }))
    expect(onNavigate).toHaveBeenCalledWith('/school/study-academy')
  })
})
