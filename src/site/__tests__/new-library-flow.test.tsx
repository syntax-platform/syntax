import { fireEvent, render, screen, within } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { CourseWorlds, forgetWorldForTest, type CourseWorldsProps } from '../library/player/CourseWorlds'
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

const tides = () => makeYourLesson('just-made-tides', 'Why the Tides Turn', true)

function enter(groups: CourseWorldsProps['groups'], more: Partial<CourseWorldsProps> = {}) {
  const calls = { onOpen: vi.fn(), onDetails: vi.fn(), onFindMore: vi.fn(), onQuery: vi.fn() }
  const props = { groups, lastPlayedId: null, query: '', ...calls, ...more }
  const { rerender } = render(<CourseWorlds {...props} />)
  return { ...calls, again: (next: Partial<CourseWorldsProps>) => rerender(<CourseWorlds {...props} {...next} />) }
}

const here = () => screen.getByTestId('player-room').getAttribute('aria-label')
const card = () => screen.getByTestId('world-panel').textContent
const start = () => screen.getByTestId('carousel-open')

describe('New Library flows', () => {
  beforeEach(forgetWorldForTest)

  it('puts a Just Made course first, and opens it only when it is started', () => {
    const { onOpen } = enter([
      { state: 'in-progress', title: 'Continue', lessons: [makeYourLesson('waves', 'Alpha Waves')] },
      { state: 'just-made', title: 'Just Made', lessons: [tides()] },
    ])
    expect(here()).toBe('Why the Tides Turn')
    expect(card()).toContain('Just Made')
    fireEvent.click(screen.getByTestId('world-just-made-tides'))
    expect(onOpen).not.toHaveBeenCalled()
    expect(start().textContent).toBe('Start')
    fireEvent.click(start())
    expect(onOpen).toHaveBeenCalledWith(expect.objectContaining({ madeWithAi: true }), 'just-made-tides-1')
  })

  it('leads from a locked lesson to the one that opens it', () => {
    const { onOpen } = enter([{ state: 'just-made', title: 'Just Made', lessons: [tides()] }])
    fireEvent.click(screen.getByTestId('world-lesson-just-made-tides-2'))
    expect(card()).toContain('Second Step')
    expect(start().textContent).toBe('Go to Lesson 1')
    fireEvent.click(start())
    expect(onOpen).not.toHaveBeenCalled()
    expect(card()).toContain('First Step')
  })

  it('is walked and flown with the arrow keys, and started with Enter', () => {
    const { onOpen } = enter([
      { state: 'finished', title: 'Finished', lessons: [makeYourLesson('alpha', 'Alpha Waves', false, true), makeYourLesson('beta', 'Beta Decay', false, true)] },
    ])
    fireEvent.keyDown(document.body, { key: 'ArrowDown' })
    expect(here()).toBe('Beta Decay')
    // Two courses are a row with two ends.
    fireEvent.keyDown(document.body, { key: 'ArrowDown' })
    expect(here()).toBe('Beta Decay')
    fireEvent.keyDown(document.body, { key: 'ArrowRight' })
    expect(card()).toContain('Second Step')
    fireEvent.keyDown(document.body, { key: 'Enter' })
    expect(onOpen).toHaveBeenCalledWith(expect.anything(), 'beta-2')
  })

  it('goes all the way round once there are five courses', () => {
    enter([{ state: 'not-started', title: 'Not Started', lessons: [1, 2, 3, 4, 5].map(n => makeYourLesson(`c${n}`, `Course ${n}`)) }])
    fireEvent.keyDown(document.body, { key: 'ArrowUp' })
    expect(here()).toBe('Course 5')
    fireEvent.keyDown(document.body, { key: 'ArrowDown' })
    expect(here()).toBe('Course 1')
  })

  it('looks for a course as you type, and flies to the one you pick', () => {
    const groups = [{ state: 'not-started', title: 'Not Started', lessons: [makeYourLesson('alpha', 'Alpha Waves'), makeYourLesson('beta', 'Beta Decay')] }]
    const { onQuery, again } = enter(groups)
    fireEvent.keyDown(document.body, { key: 'b' })
    expect(onQuery).toHaveBeenLastCalledWith('b')
    again({ query: 'beta' })
    const sheet = screen.getByTestId('library-all')
    expect(within(sheet).queryByTestId('all-alpha')).toBeNull()
    fireEvent.click(within(sheet).getByTestId('all-beta'))
    expect(here()).toBe('Beta Decay')
    expect(onQuery).toHaveBeenLastCalledWith('')
  })

  it('stays where you are when finishing a lesson puts the courses in another order', () => {
    const [alpha, beta] = [makeYourLesson('alpha', 'Alpha Waves'), makeYourLesson('beta', 'Beta Decay')]
    const { again } = enter([{ state: 'not-started', title: 'Not Started', lessons: [alpha, beta] }], { initialCourseId: 'beta' })
    const order = () => screen.getAllByTestId(/^world-(alpha|beta)$/).map(tile => tile.dataset.testid)
    const before = order()
    again({ groups: [{ state: 'in-progress', title: 'Continue', lessons: [beta] }, { state: 'not-started', title: 'Not Started', lessons: [alpha] }], lastPlayedId: 'beta' })
    expect(here()).toBe('Beta Decay')
    expect(order()).toEqual(before)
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
})
