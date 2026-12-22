import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { CoursePlayer } from '../library/player/CoursePlayer'
import { MedalOverlay } from '../library/player/MedalOverlay'
import { sceneForLesson } from '../pixelCards/courseSceneMap'
import { placedCourses, THREE_COURSES } from '../core/dev/savedWork'
import type { YourLesson } from '../library/yours'

function makeYourLesson(id: string, name: string, madeWithAi = false, finished = false, lessonCount = 2): YourLesson {
  const base = placedCourses(THREE_COURSES)[0]!
  const template = base.lessons[0]!
  const lessons = Array.from({ length: lessonCount }, (_, idx) => ({
    ...template,
    id: `${id}-${idx + 1}`,
    name: idx === 0 ? 'First Step' : idx === 1 ? 'Second Step' : `Lesson ${idx + 1}`,
  }))
  const completedLessonIds = finished ? lessons.map(l => l.id) : []
  const site = {
    ...base,
    id,
    name,
    subject: 'Science',
    author: madeWithAi ? 'Made with AI' : 'Syntax',
    origin: madeWithAi ? ('madeWithAi' as const) : ('builtin' as const),
    lessons,
    progress: {
      completedLessonIds,
      lastOpenedLessonId: finished ? lessons[1]!.id : null,
      lastOpenedAt: finished ? Date.now() - 3600_000 : null,
      finishedAt: finished ? Date.now() - 3600_000 : null,
    },
  }
  return {
    site,
    course: {
      id,
      name,
      subject: 'Science',
      author: site.author,
      completedLessons: completedLessonIds.length,
      totalLessons: lessons.length,
      hasOpenedLesson: finished,
      lastOpenedAt: site.progress.lastOpenedAt,
      addedAt: Date.now() - 1000,
      finishedAt: site.progress.finishedAt,
      hue: 'teal',
      art: 'arc',
      disabled: false,
    },
    origin: madeWithAi ? 'you' : 'syntax',
    madeWithAi,
  }
}

describe('New Library flows', () => {
  it('does not open or remove a Just Made course on first click, only on a second explicit click', () => {
    const justMade = makeYourLesson('just-made-tides', 'Why the Tides Turn', true, false)
    const onOpen = vi.fn()
    render(
      <CoursePlayer
        groups={[{ state: 'just-made', title: 'Just Made', lessons: [justMade] }]}
        lastPlayedId={null}
        query=""
        onQuery={vi.fn()}
        onOpen={onOpen}
        onDetails={vi.fn()}
        onBrowseAll={vi.fn()}
      />,
    )

    const courseRow = screen.getByTestId('carousel-course-just-made-tides')
    // Clicking the expanded course compacts it without launching, and clicking again re-expands it.
    fireEvent.click(courseRow)
    expect(onOpen).not.toHaveBeenCalled()
    fireEvent.click(courseRow)
    expect(onOpen).not.toHaveBeenCalled()

    // Clicking the already-selected lesson row launches it.
    const firstLessonRow = screen.getByTestId('carousel-lesson-just-made-tides-1')
    fireEvent.click(firstLessonRow)
    expect(onOpen).toHaveBeenCalledTimes(1)
  })

  it('gives Why the Tides Turn a distinct scene from Orbits and Gravity', () => {
    expect(sceneForLesson('just-made-tides', 'arc')).not.toBe(sceneForLesson('sample-orbits-and-gravity', 'orbit'))
  })

  it('shows HoloCard inside MedalOverlay, flips on click, and dismisses on button or Escape', () => {
    const finished = makeYourLesson('sample-boolean-circuits', 'Circuits That Decide', false, true)
    const onClose = vi.fn()
    render(<MedalOverlay course={finished.site} open celebrating soundOn={false} onClose={onClose} />)

    expect(screen.getByTestId('medal-overlay')).toBeTruthy()
    const flipBtn = screen.getByTestId('medal-flip')
    expect(flipBtn.textContent).toContain('Flip Card')
    fireEvent.click(flipBtn)
    expect(flipBtn.textContent).toContain('Show Front')

    fireEvent.click(screen.getByTestId('medal-dismiss'))
    expect(onClose).toHaveBeenCalledTimes(1)

    fireEvent.keyDown(window, { key: 'Escape' })
    expect(onClose).toHaveBeenCalledTimes(2)
  })

  it('keeps small libraries open together when they fit without scrolling', () => {
    const first = makeYourLesson('course-alpha', 'Alpha Waves', false, false)
    const second = makeYourLesson('course-beta', 'Beta Decay', false, false)
    render(
      <CoursePlayer
        groups={[
          { state: 'in-progress', title: 'Continue', lessons: [first] },
          { state: 'not-started', title: 'Not Started', lessons: [second] },
        ]}
        lastPlayedId={null}
        query=""
        onQuery={vi.fn()}
        onOpen={vi.fn()}
        onDetails={vi.fn()}
        onBrowseAll={vi.fn()}
      />,
    )

    const continueGroup = screen.getByTestId('carousel-group-in-progress')
    const notStartedGroup = screen.getByTestId('carousel-group-not-started')
    // Both fit comfortably on screen, so both begin open and stay open together.
    expect(continueGroup.getAttribute('aria-expanded')).toBe('true')
    expect(notStartedGroup.getAttribute('aria-expanded')).toBe('true')
    expect(screen.getByTestId('carousel-course-course-alpha')).toBeTruthy()
    expect(screen.getByTestId('carousel-course-course-beta')).toBeTruthy()

    // Folding and re-opening Not Started does not close Continue while both still fit.
    fireEvent.click(notStartedGroup)
    expect(notStartedGroup.getAttribute('aria-expanded')).toBe('false')
    expect(continueGroup.getAttribute('aria-expanded')).toBe('true')
    fireEvent.click(notStartedGroup)
    expect(notStartedGroup.getAttribute('aria-expanded')).toBe('true')
    expect(continueGroup.getAttribute('aria-expanded')).toBe('true')
  })

  it('minimizes other sections when opening a new one on a large library that requires scrolling', () => {
    const continuing = Array.from({ length: 6 }, (_, i) => makeYourLesson(`cont-${i}`, `Continue ${i}`, false, false))
    const notStarted = Array.from({ length: 6 }, (_, i) => makeYourLesson(`ns-${i}`, `Not Started ${i}`, false, false))
    render(
      <CoursePlayer
        groups={[
          { state: 'in-progress', title: 'Continue', lessons: continuing },
          { state: 'not-started', title: 'Not Started', lessons: notStarted },
        ]}
        lastPlayedId={null}
        query=""
        onQuery={vi.fn()}
        onOpen={vi.fn()}
        onDetails={vi.fn()}
        onBrowseAll={vi.fn()}
      />,
    )

    const continueGroup = screen.getByTestId('carousel-group-in-progress')
    const notStartedGroup = screen.getByTestId('carousel-group-not-started')
    expect(continueGroup.getAttribute('aria-expanded')).toBe('true')
    expect(notStartedGroup.getAttribute('aria-expanded')).toBe('false')
    expect(screen.getByTestId('carousel-course-cont-0')).toBeTruthy()

    // Opening Not Started minimizes Continue's courses (keeping the chosen course in the room) and opens Not Started.
    fireEvent.click(notStartedGroup)
    expect(notStartedGroup.getAttribute('aria-expanded')).toBe('true')
    expect(continueGroup.getAttribute('aria-expanded')).toBe('false')
    expect(screen.queryByTestId('carousel-course-cont-0')).toBeNull()
    expect(screen.getByTestId('carousel-course-ns-0')).toBeTruthy()
    expect(screen.getByTestId('carousel-open')).toBeTruthy()

    // Clicking Not Started again folds it cleanly.
    fireEvent.click(notStartedGroup)
    expect(notStartedGroup.getAttribute('aria-expanded')).toBe('false')
    expect(screen.queryByTestId('carousel-course-ns-0')).toBeNull()

    // Re-opening Continue brings back its courses.
    fireEvent.click(continueGroup)
    expect(continueGroup.getAttribute('aria-expanded')).toBe('true')
    expect(screen.getByTestId('carousel-course-cont-0')).toBeTruthy()
  })

  it('compacts an expanded course when clicked again and re-expands on next click', () => {
    const justMade = makeYourLesson('just-made-tides', 'Why the Tides Turn', true, false)
    render(
      <CoursePlayer
        groups={[{ state: 'just-made', title: 'Just Made', lessons: [justMade] }]}
        lastPlayedId={null}
        query=""
        onQuery={vi.fn()}
        onOpen={vi.fn()}
        onDetails={vi.fn()}
        onBrowseAll={vi.fn()}
      />,
    )

    const courseRow = screen.getByTestId('carousel-course-just-made-tides')
    expect(courseRow.getAttribute('data-expanded')).toBe('true')
    expect(screen.getByTestId('carousel-lesson-just-made-tides-1')).toBeTruthy()

    // Clicking the already-expanded course compacts it cleanly.
    fireEvent.click(courseRow)
    expect(courseRow.getAttribute('data-expanded')).toBeNull()
    expect(screen.queryByTestId('carousel-lesson-just-made-tides-1')).toBeNull()

    // Clicking it again expands it back.
    fireEvent.click(courseRow)
    expect(courseRow.getAttribute('data-expanded')).toBe('true')
    expect(screen.getByTestId('carousel-lesson-just-made-tides-1')).toBeTruthy()
  })

  it('grays out locked lessons, allows clicking to inspect, and never shows unrelated fallback skills', () => {
    const justMade = makeYourLesson('just-made-tides', 'Why the Tides Turn', true, false)
    const onOpen = vi.fn()
    render(
      <CoursePlayer
        groups={[{ state: 'just-made', title: 'Just Made', lessons: [justMade] }]}
        lastPlayedId={null}
        query=""
        onQuery={vi.fn()}
        onOpen={onOpen}
        onDetails={vi.fn()}
        onBrowseAll={vi.fn()}
      />,
    )

    // Unrelated fallback skills from parabolas-and-curves must not appear on Why the Tides Turn.
    expect(screen.queryByText('Vertex Shift')).toBeNull()
    expect(screen.queryByText('Mirror Beads')).toBeNull()

    const lockedLesson = screen.getByTestId('carousel-lesson-just-made-tides-2')
    expect(lockedLesson.hasAttribute('data-muted')).toBe(true)

    // Clicking a locked lesson selects it for inspection without opening it.
    fireEvent.click(lockedLesson)
    fireEvent.click(lockedLesson)
    expect(onOpen).not.toHaveBeenCalled()

    const startBtn = screen.getByTestId('carousel-open') as HTMLButtonElement
    expect(startBtn.disabled).toBe(true)
    expect(startBtn.textContent).toContain('Finish Lesson 1')
  })

  it('caps a long course to 3 lessons at first, chunks by 3, switches to Show All after 2 presses, and lets you collapse back', () => {
    const longCourse = makeYourLesson('big-course', 'Deep Systems', false, false, 12)
    render(
      <CoursePlayer
        groups={[{ state: 'in-progress', title: 'Continue', lessons: [longCourse] }]}
        lastPlayedId={null}
        query=""
        onQuery={vi.fn()}
        onOpen={vi.fn()}
        onDetails={vi.fn()}
        onBrowseAll={vi.fn()}
      />,
    )

    // Initial: 3 lessons + Show 3 More (9 left).
    expect(screen.getByTestId('carousel-lesson-big-course-3')).toBeTruthy()
    expect(screen.queryByTestId('carousel-lesson-big-course-4')).toBeNull()
    const firstMore = screen.getByTestId('carousel-more-big-course-after')
    expect(firstMore.textContent).toContain('Show 3 More')
    expect(firstMore.textContent).toContain('9 left')

    // Press 1: 6 lessons + Show 3 More (6 left).
    fireEvent.click(firstMore)
    expect(screen.getByTestId('carousel-lesson-big-course-6')).toBeTruthy()
    expect(screen.queryByTestId('carousel-lesson-big-course-7')).toBeNull()
    expect(screen.getByTestId('carousel-more-big-course-after').textContent).toContain('6 left')

    // Press 2: 9 lessons + Show All 12 Lessons (3 left).
    fireEvent.click(screen.getByTestId('carousel-more-big-course-after'))
    expect(screen.getByTestId('carousel-lesson-big-course-9')).toBeTruthy()
    expect(screen.queryByTestId('carousel-lesson-big-course-10')).toBeNull()
    const showAll = screen.getByTestId('carousel-more-big-course-all')
    expect(showAll.textContent).toContain('Show All 12 Lessons')
    expect(showAll.textContent).toContain('3 left')

    // Press 3: all 12 lessons + Show Fewer.
    fireEvent.click(showAll)
    expect(screen.getByTestId('carousel-lesson-big-course-12')).toBeTruthy()
    const fewer = screen.getByTestId('carousel-more-big-course-fewer')
    expect(fewer.textContent).toContain('Show Fewer')

    // Show Fewer tucks it right back to 3 lessons.
    fireEvent.click(fewer)
    expect(screen.getByTestId('carousel-lesson-big-course-3')).toBeTruthy()
    expect(screen.queryByTestId('carousel-lesson-big-course-4')).toBeNull()
    expect(screen.getByTestId('carousel-more-big-course-after')).toBeTruthy()
  })

  it('keeps Just Made ahead of Continue and surfaces Just Made and Last Played labels', () => {
    const justMade = makeYourLesson('just-made-tides', 'Why the Tides Turn', true, false)
    const active = makeYourLesson('active-circuits', 'Circuits That Decide', false, false)
    active.course.completedLessons = 1
    active.course.hasOpenedLesson = true
    active.course.lastOpenedAt = Date.now() - 500

    render(
      <CoursePlayer
        groups={[
          { state: 'just-made', title: 'Just Made', lessons: [justMade] },
          { state: 'in-progress', title: 'Continue', lessons: [active] },
        ]}
        lastPlayedId={active.course.id}
        query=""
        onQuery={vi.fn()}
        onOpen={vi.fn()}
        onDetails={vi.fn()}
        onBrowseAll={vi.fn()}
      />,
    )

    const justMadeGroup = screen.getByTestId('carousel-group-just-made')
    const continueGroup = screen.getByTestId('carousel-group-in-progress')
    const listbox = screen.getByTestId('library-carousel')
    const children = [...listbox.children]
    expect(children.indexOf(justMadeGroup)).toBeLessThan(children.indexOf(continueGroup))
    expect(justMadeGroup.getAttribute('aria-expanded')).toBe('true')
    expect(screen.getByTestId('player-room').textContent).toContain('Just Made · Made With AI')
    expect(screen.getByTestId('carousel-course-just-made-tides').textContent).toContain('Just Made · 2 Lessons')

    // Selecting the last-played active course marks it as Last Played in the room and expanded row.
    fireEvent.click(screen.getByTestId('carousel-course-active-circuits'))
    expect(screen.getByTestId('player-room').textContent).toContain('Last Played · Science')
    expect(screen.getByTestId('carousel-course-active-circuits').textContent).toContain('Last Played · 1 of 2 Lessons Done')
  })
})
