import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { CommunityWebsite } from './CommunityWebsite'
import { resetSiteExtensionsForTest, getSiteCourses } from '../site/courses'
import { GetPage } from '../site/library/GetPage'

beforeEach(() => {
  localStorage.clear()
  resetSiteExtensionsForTest()
})

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  window.location.hash = ''
})

const inLibrary = (id: string) => getSiteCourses({ samples: false }).courses.some(course => course.id === id)

describe('Community, the website (N99)', () => {
  it('opens on Discover, and a lesson page hands the lesson to Syntax in its own tab', () => {
    vi.spyOn(window, 'open').mockReturnValue(null)
    render(<CommunityWebsite />)
    expect(screen.getByTestId('community-website')).toBeTruthy()
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Find Something to Learn')
    fireEvent.click(screen.getByTestId('community-featured-sample-boolean-circuits'))
    expect(window.location.hash).toBe('#/lesson/sample-boolean-circuits')
  })

  it('says Add to Syntax, and adding opens Syntax at the arrival screen without touching the Library here', () => {
    const open = vi.spyOn(window, 'open').mockReturnValue(null)
    window.location.hash = '#/lesson/sample-orbits-and-gravity'
    render(<CommunityWebsite />)
    const add = screen.getByTestId('community-add')
    expect(add.textContent).toContain('Add to Syntax')
    fireEvent.click(add)
    expect(open).toHaveBeenCalledWith(expect.stringMatching(/#\/get\/lesson\/sample-orbits-and-gravity$/), 'syntax-app')
    expect(inLibrary('sample-orbits-and-gravity')).toBe(false)
  })
})

describe('The arrival screen in Syntax', () => {
  it('adds the lesson once, says so, and offers Start and the Library', () => {
    const onNavigate = vi.fn()
    const { unmount } = render(<GetPage kind="lesson" id="sample-modular-clocks" samples={false} onNavigate={onNavigate} />)
    expect(screen.getByTestId('get-page').dataset.outcome).toBe('added')
    expect(screen.getByRole('status').textContent).toBe('Added to Your Library')
    expect(inLibrary('sample-modular-clocks')).toBe(true)
    // Drawn again straight away, it still says what it just did.
    unmount()
    render(<GetPage kind="lesson" id="sample-modular-clocks" samples={false} onNavigate={onNavigate} />)
    expect(screen.getByTestId('get-page').dataset.outcome).toBe('added')
    fireEvent.click(screen.getByTestId('get-start'))
    expect(onNavigate).toHaveBeenCalledWith(expect.stringMatching(/^\/course\/sample-modular-clocks\/lesson\//))
    fireEvent.click(screen.getByTestId('get-library'))
    expect(onNavigate).toHaveBeenCalledWith('/library')
  })

  it('says when a lesson is already there, and leaves its progress alone', () => {
    render(<GetPage kind="lesson" id="sample-patterns-in-sound" samples={false} onNavigate={vi.fn()} />)
    cleanup()
    // A link opened a second time, much later.
    vi.spyOn(Date, 'now').mockReturnValue(Date.now() + 60_000)
    render(<GetPage kind="lesson" id="sample-patterns-in-sound" samples={false} onNavigate={vi.fn()} />)
    expect(screen.getByTestId('get-page').dataset.outcome).toBe('had')
    expect(screen.getByRole('status').textContent).toBe('Already in Your Library')
  })

  it('says when the link names nothing on Community, with the way to the Library', () => {
    const onNavigate = vi.fn()
    render(<GetPage kind="lesson" id="no-such-lesson" samples={false} onNavigate={onNavigate} />)
    expect(screen.getByTestId('get-missing').textContent).toContain('This Lesson Is Not on Community')
    fireEvent.click(screen.getByText('Go to Your Library'))
    expect(onNavigate).toHaveBeenCalledWith('/library')
  })

  it('adds every lesson of a bundle, and an unknown bundle says so', () => {
    render(<GetPage kind="bundle" id="bundle-math-friday" samples={false} onNavigate={vi.fn()} />)
    expect(screen.getByTestId('get-page').dataset.outcome).toBe('added')
    expect(screen.getByRole('status').textContent).toMatch(/^\d+ Lessons Added$/)
    expect(inLibrary('sample-counting-arrangements')).toBe(true)
    cleanup()
    render(<GetPage kind="bundle" id="no-such-bundle" samples={false} onNavigate={vi.fn()} />)
    expect(screen.getByTestId('get-missing').textContent).toContain('This Bundle Is Not on Community')
  })
})
