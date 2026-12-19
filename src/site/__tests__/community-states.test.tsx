import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'

const read = vi.hoisted(() => ({ mode: 'fail' as 'fail' | 'empty' | 'real' }))

vi.mock('../community/community', async original => {
  const real = await original<typeof import('../community/community')>()
  return {
    ...real,
    readCommunityLessons: () => {
      if (read.mode === 'fail') throw new Error('unreadable')
      if (read.mode === 'empty') return []
      return real.readCommunityLessons()
    },
  }
})

import { CommunityBrowser } from '../community/CommunityBrowser'
import { CommunitySite } from '../community/CommunitySite'
import { COMMUNITY_PLACES, communityBundlePath, communityLessonPath, communityMakerPath, parseCommunityPath } from '../community/communityPath'
import { arrangeCommunity, readCommunityLessons } from '../community/community'
import { NEW_ARRIVALS } from '../community/communityShelves'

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

  it('opens a lesson on a page of its own, with one key to add it', () => {
    read.mode = 'real'
    const onNavigate = vi.fn()
    const { unmount } = render(<CommunityBrowser onNavigate={onNavigate} samples={false} />)
    fireEvent.click(screen.getByTestId('community-featured-sample-boolean-circuits'))
    expect(onNavigate).toHaveBeenCalledWith('/community/lesson/sample-boolean-circuits')
    unmount()
    render(<CommunitySite path="/community/lesson/sample-boolean-circuits" onNavigate={onNavigate} samples={false} />)
    const page = screen.getByTestId('community-lesson-page')
    expect(within(page).getByRole('heading', { level: 1 }).textContent).toContain('Circuits That Decide')
    fireEvent.click(within(page).getByTestId('community-add'))
    expect(within(page).getByTestId('community-start').textContent).toBe('Start')
    expect(within(page).queryByTestId('community-add')).toBeNull()
  })

  it('a page for something that is not there says so, with the way back', () => {
    read.mode = 'real'
    const onNavigate = vi.fn()
    render(<CommunitySite path="/community/bundle/never-was" onNavigate={onNavigate} samples={false} />)
    fireEvent.click(within(screen.getByTestId('community-missing')).getByTestId('community-missing-back'))
    expect(onNavigate).toHaveBeenCalledWith('/community')
  })

  it('every place, lesson, bundle and maker has one address, and nothing else is Community', () => {
    for (const { view, path } of COMMUNITY_PLACES) expect(parseCommunityPath(path)).toEqual({ kind: 'place', view })
    expect(parseCommunityPath(communityLessonPath('a b/c'))).toEqual({ kind: 'lesson', id: 'a b/c' })
    expect(parseCommunityPath(communityBundlePath('x'))).toEqual({ kind: 'bundle', id: 'x' })
    expect(parseCommunityPath(communityMakerPath('Ada L'))).toEqual({ kind: 'maker', id: 'Ada L' })
    expect(parseCommunityPath('/community/lesson/%E0%A4%A')).toEqual({ kind: 'lesson', id: '%E0%A4%A' })
    expect(parseCommunityPath('/community/lesson')).toBeNull()
    expect(parseCommunityPath('/communityx')).toBeNull()
  })

  it('Newest First puts the latest arrivals at the top, and lessons with no day after them', () => {
    const lessons = readCommunityLessons()
    const { shown } = arrangeCommunity({ lessons, inLibrary: new Set(), choice: { subject: null, maker: null }, query: '', order: 'newest', onChoose: vi.fn() })
    expect(shown.slice(0, 3).map(item => item.course.id)).toEqual(NEW_ARRIVALS.map(item => item.id))
    expect(shown).toHaveLength(lessons.length)
  })
})
