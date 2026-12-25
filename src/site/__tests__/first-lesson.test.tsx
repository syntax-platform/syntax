import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { resetAccountStoreForTest } from '../account'
import { readInstalledExtensions, resetSiteExtensionsForTest } from '../courses'
import { FirstLesson } from '../welcome/FirstLesson'
import { isWelcomeDone } from '../welcome/welcomeDone'

const KEY = 'syntax.v3.student.v1'

const reset = () => {
  cleanup()
  localStorage.clear()
  resetSiteExtensionsForTest()
  resetAccountStoreForTest()
}
beforeEach(reset)
afterEach(reset)

describe('The first screen of a new account', () => {
  it('opens the pressed lesson, adds only its course, and leaves Home behind it', () => {
    const onNavigate = vi.fn()
    render(<FirstLesson onNavigate={onNavigate} />)
    expect(screen.getAllByRole('listitem')).toHaveLength(4)
    fireEvent.click(screen.getByTestId('first-lesson-sample-orbits-and-gravity'))
    expect(onNavigate.mock.calls).toEqual([
      ['/', { replace: true }],
      [expect.stringMatching(/^\/course\/sample-orbits-and-gravity\/lesson\/./)],
    ])
    expect(readInstalledExtensions().map(record => record.id)).toEqual(['sample-orbits-and-gravity'])
    expect(isWelcomeDone()).toBe(true)
  })

  it('leads Home with nothing added, and keeps what older versions saved beside it', () => {
    const before = { onboardingDone: false, mode: 'school', joinedClassIds: ['ea-math-10'] }
    localStorage.setItem(KEY, JSON.stringify(before))
    const onNavigate = vi.fn()
    render(<FirstLesson onNavigate={onNavigate} />)
    fireEvent.click(screen.getByTestId('first-lesson-skip'))
    expect(onNavigate.mock.calls).toEqual([['/', { replace: true }]])
    expect(readInstalledExtensions()).toEqual([])
    expect(JSON.parse(localStorage.getItem(KEY)!)).toEqual({ ...before, onboardingDone: true })
  })

  it('reads an unreadable save as not seen', () => {
    localStorage.setItem(KEY, '{broken')
    expect(isWelcomeDone()).toBe(false)
  })
})
