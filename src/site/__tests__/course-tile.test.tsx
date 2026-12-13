import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { LazyMotion, domAnimation } from 'framer-motion'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { CourseCoverCourse } from '../components/CourseCover'
import { CourseTile, type CourseTileProps } from '../ui/card'

const course = (completedLessons: number, hasOpenedLesson = completedLessons > 0): CourseCoverCourse => ({
  id: 'orbits',
  name: 'Orbits',
  completedLessons,
  totalLessons: 4,
  hasOpenedLesson,
  hue: 'blue',
  art: 'slope',
})

const show = (props: Partial<CourseTileProps> = {}) => {
  const onOpen = vi.fn()
  render(
    <LazyMotion features={domAnimation} strict>
      <CourseTile course={course(0)} href="#/course/orbits" onOpen={onOpen} line="4 lessons" ariaLabel="Orbits." testId="tile" {...props} />
    </LazyMotion>,
  )
  return { tile: screen.getByTestId('tile'), onOpen }
}

afterEach(cleanup)

describe('CourseTile: one course as a raised tile', () => {
  it('shows steps while a course is under way, a tick once it is finished, and neither before it starts', () => {
    const steps = (tile: HTMLElement) => tile.querySelector('[data-testid="home-lesson-steps"]')
    const tick = (tile: HTMLElement) => tile.querySelector('[data-testid="course-done-tick"]')

    const started = show({ course: course(2) }).tile
    expect(steps(started)).toBeTruthy()
    expect(tick(started)).toBeNull()
    cleanup()

    const opened = show({ course: course(0, true) }).tile
    expect(steps(opened)).toBeTruthy()
    cleanup()

    const finished = show({ course: course(4) }).tile
    expect(steps(finished)).toBeNull()
    expect(tick(finished)).toBeTruthy()
    cleanup()

    const fresh = show().tile
    expect(steps(fresh)).toBeNull()
    expect(tick(fresh)).toBeNull()
  })

  it('opens on a plain click and on Space, and leaves a click with a modifier key to the browser', () => {
    const { tile, onOpen } = show()
    const plain = fireEvent.click(tile)
    expect(plain).toBe(false)
    expect(onOpen).toHaveBeenCalledOnce()

    expect(fireEvent.click(tile, { ctrlKey: true })).toBe(true)
    expect(onOpen).toHaveBeenCalledOnce()

    fireEvent.keyDown(tile, { key: ' ' })
    expect(onOpen).toHaveBeenCalledTimes(2)
  })

  it('cannot be opened, pressed or reached by Tab without somewhere to go', () => {
    const { tile, onOpen } = show({ href: undefined })
    expect(tile.getAttribute('aria-disabled')).toBe('true')
    expect(tile.getAttribute('tabindex')).toBe('-1')
    expect(fireEvent.click(tile)).toBe(false)
    fireEvent.keyDown(tile, { key: ' ' })
    expect(onOpen).not.toHaveBeenCalled()
  })

  it('rings a course just added and makes room for an extension badge', () => {
    const { tile } = show({ justAdded: true, showBadgeSlot: true })
    expect(tile.classList.contains('is-just-added')).toBe(true)
    expect(tile.querySelector('.sx-course-tile-badge')).toBeTruthy()
  })
})
