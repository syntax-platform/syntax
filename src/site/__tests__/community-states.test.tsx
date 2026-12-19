import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'

const read = vi.hoisted(() => ({ mode: 'fail' as 'fail' | 'empty' | 'real' }))

vi.mock('../library/community', async original => {
  const real = await original<typeof import('../library/community')>()
  return {
    ...real,
    readCommunityLessons: () => {
      if (read.mode === 'fail') throw new Error('unreadable')
      if (read.mode === 'empty') return []
      return real.readCommunityLessons()
    },
  }
})

import { CommunityBrowser } from '../library/CommunityBrowser'
import { arrangeCommunity, readCommunityLessons } from '../library/community'
import { NEW_ARRIVALS } from '../library/communityShelves'

afterEach(cleanup)

describe('Community states', () => {
  it('says when it cannot be read, and Try Again reads it again', () => {
    read.mode = 'fail'
    render(<CommunityBrowser onNavigate={vi.fn()} samples={false} />)
    expect(screen.getByTestId('community-failed').getAttribute('role')).toBe('alert')
    read.mode = 'real'
    fireEvent.click(screen.getByTestId('community-try-again'))
    expect(screen.queryByTestId('community-failed')).toBeNull()
    expect(screen.getByTestId('library-community-featured')).toBeTruthy()
  })

  it('says when there is nothing on it yet', () => {
    read.mode = 'empty'
    render(<CommunityBrowser onNavigate={vi.fn()} samples={false} />)
    expect(within(screen.getByTestId('community-empty')).getByText('Nothing on Community Yet')).toBeTruthy()
  })

  it('opens a lesson in its detail sheet with one Add button', () => {
    read.mode = 'real'
    render(<CommunityBrowser onNavigate={vi.fn()} samples={false} />)
    fireEvent.click(screen.getByTestId('community-featured-sample-boolean-circuits'))
    const sheet = screen.getByTestId('library-lesson-sheet')
    expect(within(sheet).getAllByTestId('library-sheet-add')).toHaveLength(1)
  })

  it('Newest First puts the latest arrivals at the top, and lessons with no day after them', () => {
    const lessons = readCommunityLessons()
    const { shown } = arrangeCommunity({ lessons, inLibrary: new Set(), choice: { subject: null, maker: null }, query: '', order: 'newest', onChoose: vi.fn() })
    expect(shown.slice(0, 3).map(item => item.course.id)).toEqual(NEW_ARRIVALS.map(item => item.id))
    expect(shown).toHaveLength(lessons.length)
  })
})
