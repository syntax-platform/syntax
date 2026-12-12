// Links from the site's own pages into the app, and the gate that sends someone new to the landing
// page (src/site/entryLinks.ts, index.html #sx-landing-gate, plan/blueprints/landing.md).
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { readInstalledExtensions } from '../courses/deviceStore'
import { findBundledCourse, startBundledCourse, takeEntryLink } from '../entryLinks'
import { WelcomePage } from '../welcome/WelcomePage'

beforeEach(() => localStorage.clear())
afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

function env(hash: string) {
  const seen: string[] = []
  return { env: { hash, replaceHash: (h: string) => seen.push(h) }, seen }
}

describe('entry links', () => {
  it('opens the Sign In window on the tab the link names, and clears the link', () => {
    const a = env('#/sign-up')
    expect(takeEntryLink(a.env)).toEqual({ kind: 'sign-in', tab: 'sign-up' })
    expect(a.seen).toEqual(['#/'])
    const b = env('#/sign-in')
    expect(takeEntryLink(b.env)).toEqual({ kind: 'sign-in', tab: 'sign-in' })
  })

  it('adds one of Syntax’s own courses and opens it', () => {
    const { env: e, seen } = env('#/start/sample-modular-clocks')
    expect(takeEntryLink(e)).toBeNull()
    expect(seen).toEqual(['#/course/sample-modular-clocks'])
    expect(readInstalledExtensions().some(item => item.id === 'sample-modular-clocks')).toBe(true)
    expect(localStorage.getItem('syntax.site.had-course.v1')).toBe('1')
  })

  it('adds a course once, however often its link is opened', () => {
    expect(startBundledCourse('sample-sorting-and-order')).toBe(true)
    expect(startBundledCourse('sample-sorting-and-order')).toBe(true)
    expect(readInstalledExtensions().filter(item => item.id === 'sample-sorting-and-order')).toHaveLength(1)
  })

  it('goes to the library for a course Syntax does not have', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    const { env: e, seen } = env('#/start/no-such-course')
    takeEntryLink(e)
    expect(seen).toEqual(['#/library'])
  })

  it('leaves every other address alone', () => {
    for (const hash of ['', '#/', '#/library', '#/course/x']) {
      const { env: e, seen } = env(hash)
      expect(takeEntryLink(e)).toBeNull()
      expect(seen).toEqual([])
    }
  })

  it('finds a course of Syntax’s own for the subjects it covers', () => {
    expect(findBundledCourse('math')).not.toBeNull()
    expect(findBundledCourse('data')?.id).toBe('sample-charts-that-tell-truth')
    expect(findBundledCourse('computing')).not.toBeNull()
    expect(findBundledCourse('physics')).toBeNull()
    expect(findBundledCourse(null)).toBeNull()
  })
})

describe('the onboarding Sign Up step', () => {
  function walkToStep4() {
    fireEvent.click(screen.getByTestId('onboarding-step1-start'))
    fireEvent.click(screen.getByTestId('onboarding-subject-math'))
    fireEvent.click(screen.getByTestId('onboarding-step2-continue'))
    fireEvent.click(screen.getByTestId('onboarding-step3-continue'))
  }

  it('offers Sign Up, and Sign Up Later goes on to the route', () => {
    const onOpenSignUp = vi.fn()
    render(<WelcomePage onNavigate={vi.fn()} onOpenSignIn={vi.fn()} onOpenSignUp={onOpenSignUp} isSignedIn={false} />)
    walkToStep4()
    expect(screen.getByTestId('onboarding-step-4')).toBeTruthy()
    fireEvent.click(screen.getByTestId('onboarding-signup'))
    expect(onOpenSignUp).toHaveBeenCalledTimes(1)
    fireEvent.click(screen.getByTestId('onboarding-signup-later'))
    expect(screen.getByTestId('onboarding-step-5')).toBeTruthy()
  })

  it('skips the step for someone already signed in', () => {
    render(<WelcomePage onNavigate={vi.fn()} onOpenSignIn={vi.fn()} isSignedIn={true} />)
    walkToStep4()
    expect(screen.queryByTestId('onboarding-step-4')).toBeNull()
    expect(screen.getByTestId('onboarding-step-5')).toBeTruthy()
  })
})

describe('the landing gate', () => {
  const html = readFileSync(resolve(__dirname, '../../../index.html'), 'utf8')
  const source = /<script id="sx-landing-gate">([\s\S]*?)<\/script>/.exec(html)![1]!

  function run({ hash = '', search = '', cookie = '' } = {}) {
    const replace = vi.fn()
    const gate = new Function('window', 'document', 'localStorage', source)
    gate({ location: { hash, search, replace } }, { cookie }, localStorage)
    return replace
  }

  it('sends someone new at the bare address to the landing page', () => {
    expect(run()).toHaveBeenCalledWith('landing/')
    expect(run({ hash: '#/' })).toHaveBeenCalledWith('landing/')
  })

  it('lets anyone who chose a page in the app straight in', () => {
    expect(run({ hash: '#/welcome' })).not.toHaveBeenCalled()
    expect(run({ hash: '#/start/sample-modular-clocks' })).not.toHaveBeenCalled()
    expect(run({ search: '?app' })).not.toHaveBeenCalled()
  })

  it('lets back in anyone who has used Syntax here or is signed in', () => {
    localStorage.setItem('syntax.site.had-course.v1', '1')
    expect(run()).not.toHaveBeenCalled()
    localStorage.clear()
    localStorage.setItem('syntax.site.prefs.v1', JSON.stringify({ onboarding: { status: 'in_progress' } }))
    expect(run()).not.toHaveBeenCalled()
    localStorage.clear()
    expect(run({ cookie: 'a=1; __client_uat=1734000000' })).not.toHaveBeenCalled()
    expect(run({ cookie: '__client_uat=0' })).toHaveBeenCalledWith('landing/')
    localStorage.setItem('syntax.demo.active.v1', '1')
    expect(run()).not.toHaveBeenCalled()
  })
})
