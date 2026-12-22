import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MotionConfig } from 'framer-motion'
import { MenuItem, MenuPanel } from '../ui/menu'
import { FilterMenu } from '../ui/menu/FilterMenu'
import { MadeCoursesIsland } from '../profile/MadeCoursesIsland'
import * as createClient from '../create/space/createClient'
import type { MadeCourse, MakerInfo } from '../create/space/createClient'

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

function deferred<T>() {
  let resolve!: (value: T) => void
  const promise = new Promise<T>(r => {
    resolve = r
  })
  return { promise, resolve }
}

function makeCourse(id: string, name: string): MadeCourse {
  return {
    id,
    name,
    description: null,
    subject: null,
    colour: 'teal',
    picture: 'slope',
    lessons: 2,
    version: 1,
    updatedAt: 1_700_000_000_000,
    listed: true,
    publishedVersion: 1,
    maker: null,
  }
}

describe('frontend quality sweep regressions', () => {
  it('stops Escape propagation from an open DeskMenu so parent overlays stay open', () => {
    const onClose = vi.fn()
    const onWindowEscape = vi.fn()
    window.addEventListener('keydown', onWindowEscape)
    try {
      render(
        <MenuPanel open onClose={onClose} ariaLabel="Course options" testId="test-menu">
          <MenuItem onSelect={() => {}}>Rename Course</MenuItem>
        </MenuPanel>,
      )

      fireEvent.keyDown(screen.getByTestId('test-menu'), { key: 'Escape' })
      expect(onClose).toHaveBeenCalledWith(true)
      expect(onWindowEscape).not.toHaveBeenCalled()
    } finally {
      window.removeEventListener('keydown', onWindowEscape)
    }
  })

  it('stops Escape propagation from an open FilterMenu trigger', () => {
    const onWindowEscape = vi.fn()
    window.addEventListener('keydown', onWindowEscape)
    try {
      render(
        <FilterMenu
          ariaLabel="Order"
          triggerLabel="Recent"
          triggerTestId="test-filter-trigger"
          groups={[
            {
              label: 'Order',
              value: 'recent',
              onSelect: () => {},
              options: [{ value: 'recent', label: 'Recent' }],
            },
          ]}
        />,
      )

      const trigger = screen.getByTestId('test-filter-trigger')
      fireEvent.click(trigger)
      fireEvent.keyDown(trigger, { key: 'Escape' })
      expect(onWindowEscape).not.toHaveBeenCalled()
    } finally {
      window.removeEventListener('keydown', onWindowEscape)
    }
  })

  it('shows an error alert with retry when MadeCoursesIsland fails to load', async () => {
    const spy = vi
      .spyOn(createClient, 'listMakerPublishedCourses')
      .mockResolvedValueOnce({ ok: false, say: 'Could not reach the course server.' } as never)
      .mockResolvedValueOnce({
        ok: true,
        value: {
          maker: { id: 'm1', name: 'Ada', official: false } satisfies MakerInfo,
          courses: [makeCourse('c1', 'Calculus Basics')],
        },
      } as never)

    render(
      <MotionConfig reducedMotion="user">
        <MadeCoursesIsland userId="m1" isOwner={false} makerName="Ada" onNavigate={() => {}} />
      </MotionConfig>,
    )

    const error = await screen.findByTestId('profile-made-error')
    expect(error.textContent).toContain('Could not reach the course server.')
    expect(screen.queryByTestId('profile-made-visitor-empty')).toBeNull()

    fireEvent.click(screen.getByTestId('profile-made-retry'))
    await waitFor(() => {
      expect(screen.getByText('Calculus Basics')).toBeTruthy()
    })
    expect(spy).toHaveBeenCalledTimes(2)
  })

  it('ignores stale MadeCoursesIsland responses when userId changes', async () => {
    const first = deferred<Awaited<ReturnType<typeof createClient.listMakerPublishedCourses>>>()
    const second = deferred<Awaited<ReturnType<typeof createClient.listMakerPublishedCourses>>>()

    vi.spyOn(createClient, 'listMakerPublishedCourses').mockImplementation(id => {
      return id === 'maker-a' ? first.promise : second.promise
    })

    const { rerender } = render(
      <MotionConfig reducedMotion="user">
        <MadeCoursesIsland userId="maker-a" isOwner={false} makerName="Alice" onNavigate={() => {}} />
      </MotionConfig>,
    )

    rerender(
      <MotionConfig reducedMotion="user">
        <MadeCoursesIsland userId="maker-b" isOwner={false} makerName="Bob" onNavigate={() => {}} />
      </MotionConfig>,
    )

    second.resolve({
      ok: true,
      value: {
        maker: { id: 'maker-b', name: 'Bob', official: false },
        courses: [makeCourse('cb', 'Bob Course')],
      },
    })
    await screen.findByText('Bob Course')

    first.resolve({
      ok: true,
      value: {
        maker: { id: 'maker-a', name: 'Alice', official: false },
        courses: [makeCourse('ca', 'Alice Stale Course')],
      },
    })
    await Promise.resolve()

    expect(screen.getByText('Bob Course')).toBeTruthy()
    expect(screen.queryByText('Alice Stale Course')).toBeNull()
  })
})
