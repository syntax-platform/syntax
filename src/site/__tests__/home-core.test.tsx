import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { HomePage } from '../home/HomePage'
import type { HomeCourseItem } from '../home/homeData'
import { readInstalledExtensions, resetSiteExtensionsForTest } from '../courses'
import { resetStudentStoreForTest } from '../v3/studentStore'

/*
 * Home with School put away (DECISIONS N87): one screen that never scrolls. With lessons, Next Up and one row of
 * your other lessons; for a new account, the lessons to pick right on Home.
 */

function course(id: string, name: string, done = 1): HomeCourseItem {
  return {
    id,
    name,
    hue: 'blue',
    art: 'slope',
    completedLessons: done,
    totalLessons: 4,
    hasOpenedLesson: done > 0,
    nextLessonId: 'lesson-2',
    nextLessonTitle: 'Next Lesson',
    nextLessonNumber: done + 1,
    lastOpenedAt: 1000 - done,
    installedAt: 500,
    inLibrary: true,
    needsConnection: false,
  }
}

describe('Home, the core app (School put away)', () => {
  beforeEach(() => {
    localStorage.clear()
    resetStudentStoreForTest()
    resetSiteExtensionsForTest()
  })
  afterEach(() => {
    cleanup()
    localStorage.clear()
  })

  it('leads with Next Up, then one row of your other lessons, and See All opens the Library', () => {
    const onNavigate = vi.fn()
    const courses = [course('a', 'Alpha', 2), course('b', 'Bravo'), course('c', 'Charlie'), course('d', 'Delta'), course('e', 'Echo'), course('f', 'Foxtrot')]
    render(<HomePage firstName="Ada" signedIn={true} onNavigate={onNavigate} showSema={false} fixture={{ firstName: 'Ada', signedIn: true, courses }} />)
    expect(screen.getByTestId('home-lead')).toBeTruthy()
    const more = screen.getByTestId('home-more')
    const names = within(more).getAllByRole('button').filter(b => b.className.includes('sx-home-more-item')).map(b => b.textContent)
    // At most four, and never the one Next Up already shows.
    expect(names).toHaveLength(4)
    expect(names.some(name => name?.includes(screen.getByTestId('home-lead-meta').textContent ?? '?'))).toBe(false)
    fireEvent.click(within(more).getByRole('button', { name: 'See All' }))
    expect(onNavigate).toHaveBeenCalledWith('/library')
    // No school anywhere: no card asking to join, no Due Soon.
    expect(screen.queryByTestId('home-school-invite')).toBeNull()
    expect(screen.queryByText('Due Soon')).toBeNull()
    expect(document.querySelector('.sx-page.sx-home.is-fit')).toBeTruthy()
  })

  it('a new account picks its first lessons right on Home, and Add puts them in the Library', () => {
    render(<HomePage firstName="Ada" signedIn={true} onNavigate={vi.fn()} showSema={false} fixture={{ firstName: 'Ada', signedIn: true, courses: [] }} />)
    expect(screen.queryByTestId('home-first-step-join')).toBeNull()
    const pick = screen.getByTestId('home-pick')
    const covers = within(pick).getAllByRole('button').filter(b => b.getAttribute('aria-pressed') !== null)
    expect(covers.length).toBeGreaterThan(0)
    expect(covers.length).toBeLessThanOrEqual(6)
    const add = screen.getByTestId('home-pick-add')
    expect(add.textContent).toBe('Pick a Lesson')
    fireEvent.click(covers[0]!)
    expect(add.textContent).toBe('Add 1 Lesson')
    const id = covers[0]!.getAttribute('data-testid')!.replace('home-pick-', '')
    fireEvent.click(add)
    expect(readInstalledExtensions().map(record => record.id)).toContain(id)
  })

  it('is sized to the window in its stylesheet, on a desk and on a phone', () => {
    const css = readFileSync(resolve(__dirname, '../home/home.css'), 'utf8')
    expect(css).toMatch(/\.sx-page\.sx-home\.is-fit \{[^}]*height: calc\(100dvh - var\(--sx-bar-height\)/)
    expect(css).toMatch(/max-width: 639px[\s\S]*\.sx-page\.sx-home\.is-fit \{[^}]*height: calc\(100dvh - var\(--sx-phone-bar-height\)/)
  })
})
