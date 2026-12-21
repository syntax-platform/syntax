import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { HomePage } from '../home/HomePage'
import { readInstalledExtensions, resetSiteExtensionsForTest } from '../courses'
import { saveOwnCourse } from './testCourses'

/*
 * Home is the Board (owner, 2026-12-13, brought back 2026-12-19): Welcome, Your Progress, the lead and your lessons,
 * one screen that never scrolls (DECISIONS N87). A new account sees the same Board, empty, and it fills in.
 * Edit Home moves the cards and puts some away, kept on this device.
 */

describe('Home, the core app (School put away)', () => {
  beforeEach(() => {
    localStorage.clear()
    resetSiteExtensionsForTest()
  })
  afterEach(() => {
    cleanup()
    localStorage.clear()
  })

  it('is the Board: Welcome, Your Progress, the lead, and up to five of your other lessons with See All', () => {
    const onNavigate = vi.fn()
    for (const name of ['Alpha', 'Bravo', 'Charlie', 'Delta', 'Echo', 'Foxtrot', 'Golf']) saveOwnCourse(name.toLowerCase(), name, { finished: 1, openedAt: 1000 })
    render(<HomePage firstName="Ada" signedIn={true} onNavigate={onNavigate} showSema={false} />)
    const board = document.querySelector('.sx-home-board')!
    expect([...board.querySelectorAll('.sx-home-place')].map(place => place.getAttribute('data-card'))).toEqual(['welcome', 'progress', 'lead', 'lessons'])
    const more = screen.getByTestId('home-more')
    const covers = more.querySelectorAll('.sx-home-more-row .sx-lesson-tile')
    // At most five, and never the one the lead already shows.
    expect(covers).toHaveLength(5)
    expect([...covers].some(cover => cover.textContent?.includes(screen.getByTestId('home-lead-meta').textContent ?? '?'))).toBe(false)
    fireEvent.click(within(more).getByRole('button', { name: 'See All' }))
    expect(onNavigate).toHaveBeenCalledWith('/library')
    // No school anywhere: no card asking to join, no Due Soon.
    expect(screen.queryByTestId('home-school-invite')).toBeNull()
    expect(screen.queryByText('Due Soon')).toBeNull()
  })

  it('a new account sees the same Board, empty: Start Here, Your Progress waiting, and Add a Course', () => {
    const onNavigate = vi.fn()
    render(<HomePage firstName="Ada" signedIn={true} onNavigate={onNavigate} showSema={false} />)
    expect(screen.queryByTestId('home-first-step-join')).toBeNull()
    expect(screen.getByTestId('home-lead-verb').textContent).toBe('Start Here')
    expect(screen.getByTestId('home-progress').textContent).toContain('Finish a lesson to see your progress here')
    expect(screen.getByTestId('home-more').textContent).toContain('Your Courses')
    expect(screen.getByTestId('home-add-course').textContent).toContain('Add a Course')
    expect(screen.getByTestId('home-more-empty')).toBeTruthy()
    // No lessons to try on Home (owner, 2026-12-19): only the way to add one.
    expect(screen.getByTestId('home-more').querySelectorAll('.sx-card')).toHaveLength(0)
    fireEvent.click(screen.getByTestId('home-lead'))
    const path = onNavigate.mock.calls[0]![0] as string
    expect(path).toMatch(/^\/course\/[^/]+\/lesson\//)
    expect(readInstalledExtensions().map(record => record.id)).toContain(decodeURIComponent(path.split('/')[2]!))
  })

  it('Edit Home puts a card away and back, Reset restores the Board, and the layout is kept on the device', () => {
    saveOwnCourse('a', 'Alpha', { finished: 2, openedAt: 1000 })
    render(<HomePage firstName="Ada" signedIn={true} onNavigate={vi.fn()} showSema={false} />)
    fireEvent.click(screen.getByTestId('home-edit'))
    expect(screen.getByTestId('home-edit-bar')).toBeTruthy()
    // The insides of a card rest while editing, so a press moves the card and never opens a lesson.
    expect(document.querySelector('.sx-home-place[data-card="lead"] .sx-home-place-inside')!.hasAttribute('inert')).toBe(true)
    // The bar says nothing: what to do is shown by the outlines and the minus on every card.
    expect(screen.getByTestId('home-edit-bar').querySelector('p')).toBeNull()
    fireEvent.click(screen.getByTestId('home-hide-progress'))
    expect(document.querySelector('.sx-home-place[data-card="progress"]')).toBeNull()
    expect(JSON.parse(localStorage.getItem('syntax.home.layout.v1')!).hidden).toEqual(['progress'])
    fireEvent.click(screen.getByTestId('home-show-progress'))
    expect(document.querySelector('.sx-home-place[data-card="progress"]')).toBeTruthy()
    fireEvent.click(screen.getByTestId('home-hide-welcome'))
    fireEvent.click(screen.getByTestId('home-edit-reset'))
    expect(document.querySelectorAll('.sx-home-place')).toHaveLength(4)
    fireEvent.click(screen.getByTestId('home-edit-done'))
    expect(screen.queryByTestId('home-edit-bar')).toBeNull()
  })

  it('puts every card away, Your Courses too, and Edit Home is still there to bring them back', () => {
    saveOwnCourse('a', 'Alpha', { finished: 2, openedAt: 1000 })
    render(<HomePage firstName="Ada" signedIn={true} onNavigate={vi.fn()} showSema={false} />)
    fireEvent.click(screen.getByTestId('home-edit'))
    for (const card of ['welcome', 'progress', 'lead', 'lessons']) fireEvent.click(screen.getByTestId(`home-hide-${card}`))
    expect(document.querySelectorAll('.sx-home-place')).toHaveLength(0)
    expect(screen.getByTestId('home-empty').textContent).toBe('Nothing on Home.')
    expect(screen.getByTestId('home-show-lessons').textContent).toContain('Your Courses')
    fireEvent.click(screen.getByTestId('home-edit-done'))
    fireEvent.click(screen.getByTestId('home-edit'))
    fireEvent.click(screen.getByTestId('home-show-lessons'))
    expect(document.querySelector('.sx-home-place[data-card="lessons"]')).toBeTruthy()
  })

  it('keeps card backgrounds and borders on Home islands on desktop and phone', () => {
    const css = readFileSync(resolve(__dirname, '../home/home.css'), 'utf8')
    expect(css).not.toMatch(/\.sx-home-welcome\.sx-island\s*\{[^}]*background:\s*none/)
    expect(css).not.toMatch(/\.sx-home-more\.sx-island\s*\{[^}]*background:\s*none/)
    expect(css).not.toMatch(/\.sx-home-welcome\.sx-island\s*\{[^}]*border:\s*0/)
    expect(css).not.toMatch(/\.sx-home-more\.sx-island\s*\{[^}]*border:\s*0/)
  })

  it('is sized to the window in its stylesheet, on a desk and on a phone', () => {
    const css = readFileSync(resolve(__dirname, '../home/home.css'), 'utf8')
    expect(css).toMatch(/\.sx-home-board \{[^}]*height: calc\(100dvh - var\(--sx-bar-height\)/)
    expect(css).toMatch(/max-width: 639px[\s\S]*\.sx-home-board \{[^}]*height: calc\(100dvh - var\(--sx-phone-bar-height\)/)
    // On a desk the whole Board scales with the window's height, so nothing on it is squashed.
    expect(css).toMatch(/--u: clamp\(/)
  })
})
