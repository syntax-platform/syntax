import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { SongSelect } from '../library/carousel/SongSelect'
import { MedalOverlay } from '../library/carousel/MedalOverlay'
import { PlayerLoader } from '../library/carousel/PlayerLoader'
import { sceneForLesson } from '../pixelCards/courseSceneMap'
import { placedCourses, THREE_COURSES } from '../core/dev/savedWork'
import type { YourLesson } from '../library/yours'

function makeYourLesson(id: string, name: string, madeWithAi = false, finished = false): YourLesson {
  const base = placedCourses(THREE_COURSES)[0]!
  const lessons = base.lessons.slice(0, 2).map((l, idx) => ({ ...l, id: `${id}-${idx + 1}`, name: idx === 0 ? 'First Step' : 'Second Step' }))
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
      <SongSelect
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

  it('collapses and expands PanelGroup folders cleanly while keeping selection valid', () => {
    const first = makeYourLesson('course-alpha', 'Alpha Waves', false, false)
    const second = makeYourLesson('course-beta', 'Beta Decay', false, false)
    render(
      <SongSelect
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
    expect(continueGroup.getAttribute('aria-expanded')).toBe('true')
    expect(screen.getByTestId('carousel-course-course-alpha')).toBeTruthy()

    // Collapse the Continue folder containing the selected course.
    fireEvent.click(continueGroup)
    expect(continueGroup.getAttribute('aria-expanded')).toBe('false')
    expect(screen.queryByTestId('carousel-course-course-alpha')).toBeNull()
    // Start Lesson button and other group remain intact.
    expect(screen.getByTestId('carousel-open')).toBeTruthy()
    expect(screen.getByTestId('carousel-course-course-beta')).toBeTruthy()

    // Re-expand the Continue folder.
    fireEvent.click(continueGroup)
    expect(continueGroup.getAttribute('aria-expanded')).toBe('true')
    expect(screen.getByTestId('carousel-course-course-alpha')).toBeTruthy()
  })

  it('compacts an expanded course when clicked again and re-expands on next click', () => {
    const justMade = makeYourLesson('just-made-tides', 'Why the Tides Turn', true, false)
    render(
      <SongSelect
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

  it('renders osu! PlayerLoader without a Back button and cancels cleanly on Escape', () => {
    vi.useFakeTimers()
    try {
      const course = makeYourLesson('course-loader', 'Quantum Optics', false, false).site
      const onReady = vi.fn()
      const onCancel = vi.fn()
      render(<PlayerLoader course={course} lessonId="course-loader-1" lessonName="First Step" onReady={onReady} onCancel={onCancel} />)

      expect(screen.getByTestId('player-loader')).toBeTruthy()
      expect(screen.getByText('Quantum Optics')).toBeTruthy()
      expect(screen.getByText('First Step')).toBeTruthy()
      expect(screen.queryByTestId('player-loader-cancel')).toBeNull()

      fireEvent.keyDown(window, { key: 'Escape' })
      vi.advanceTimersByTime(320)
      expect(onCancel).toHaveBeenCalledTimes(1)
      expect(onReady).not.toHaveBeenCalled()
    } finally {
      vi.useRealTimers()
    }
  })

  it('grays out locked lessons, allows clicking to inspect, and never shows unrelated fallback skills', () => {
    const justMade = makeYourLesson('just-made-tides', 'Why the Tides Turn', true, false)
    const onOpen = vi.fn()
    render(
      <SongSelect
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
})
