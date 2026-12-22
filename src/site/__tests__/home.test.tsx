import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, renderHook, screen } from '@testing-library/react'
import { memoryLocation } from 'wouter/memory-location'
import {
  countRecordsByLocalDay,
  deleteCourseLessonActivity,
  readLocalLessonActivityRecords,
  recordLessonFinish,
} from '../courses'
import * as homeData from '../home/homeData'
import { useHomeLayout } from '../home/homeLayout'
import { HomePage } from '../home/HomePage'
import { SEMA_ON } from '../semaSwitch'
import { SiteToaster } from '../notice/SiteToaster'
import { add, defineMod, registerMod, resetPartsRegistry } from '../slots/registry'
import { THREE_COURSES, SiteWithCourses, saveCourses, saveOwnCourse } from './testCourses'

function mockMatchMedia(overrides?: { dark?: boolean; phone?: boolean; reducedMotion?: boolean }) {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: vi.fn().mockImplementation((query: string) => ({
      matches: query.includes('prefers-color-scheme: dark')
        ? Boolean(overrides?.dark)
        : query.includes('max-width: 639px')
          ? Boolean(overrides?.phone)
          : query.includes('prefers-reduced-motion: reduce')
            ? Boolean(overrides?.reducedMotion)
            : false,
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  })
}

function openHome(firstName: string | null = 'Ada') {
  const onNavigate = vi.fn()
  render(<HomePage firstName={firstName} signedIn={firstName !== null} onNavigate={onNavigate} />)
  return onNavigate
}

beforeEach(() => {
  mockMatchMedia()
  localStorage.clear()
  window.scrollTo = vi.fn()
  resetPartsRegistry()
})

afterEach(() => {
  cleanup()
  resetPartsRegistry()
  vi.useRealTimers()
  vi.restoreAllMocks()
})

describe('Home lead and course navigation', () => {
  it('opens the exact next lesson when the lead is pressed', () => {
    saveCourses(THREE_COURSES)
    const onNavigate = openHome()
    const lead = screen.getByTestId('home-lead')
    expect(lead.getAttribute('aria-label')).toBe('Continue Is One Wire Enough?. Circuits That Decide, lesson 3 of 4.')
    fireEvent.click(lead)
    expect(onNavigate).toHaveBeenCalledWith('/course/sample-boolean-circuits/lesson/is-one-enough')
    // Nothing sits at the top right of Home: the lesson is changed from Your Lessons, not a picker (owner, 2026-12-19).
    expect(screen.queryByTestId('home-course-switch')).toBeNull()
  })

  it('opens the real lesson route in the whole site when pressing the lead', () => {
    saveCourses(THREE_COURSES)
    const { hook } = memoryLocation({ path: '/' })
    render(<SiteWithCourses channelOverride="dev" routerHook={hook} />)
    fireEvent.click(screen.getByTestId('home-lead'))
    expect(screen.getByTestId('site-frame-fullscreen')).toBeTruthy()
    expect(screen.getByTestId('page-lesson-remake')).toBeTruthy()
  })

  it('says so when a lesson cannot be added to this device, with Try Again', async () => {
    const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
    render(<SiteToaster />)
    const onNavigate = openHome()
    const setItem = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('full')
    })
    fireEvent.click(screen.getByTestId('home-lead'))
    const notice = await screen.findByTestId('home-lesson-notice')
    expect(notice.textContent).toContain("didn't open")
    expect(notice.textContent).toContain('Try Again')
    expect(onNavigate).not.toHaveBeenCalled()
    expect(errSpy).toHaveBeenCalled()
    setItem.mockRestore()
  })
})

describe('What Home says in each state', () => {
  it('a new account: one first lesson to start, and no shelf to finish', () => {
    openHome()
    expect(screen.getByTestId('home-greeting').textContent).toBe('Welcome, Ada')
    expect(screen.getByTestId('home-lead').textContent).toContain('Start Here')
    expect(screen.getByText('Your first lesson is ready when you are.')).toBeTruthy()
  })

  it('a lesson you were in: Continue, its course and its place', () => {
    saveOwnCourse('own', 'Slopes and Lines', { finished: 1, lessonNames: ['Rise Over Run', 'Steepness', 'Parallel Lines'], openedAt: 5000 })
    openHome()
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Welcome Back, Ada')
    expect(screen.getByText('Pick up where you left off.')).toBeTruthy()
    expect(screen.getByTestId('home-lead-title').textContent).toBe('Steepness')
    expect(screen.getByTestId('home-lead-meta').textContent).toBe('Slopes and Lines')
    expect(screen.getByTestId('home-lead-pos').textContent).toBe('Lesson 2 of 3')
    expect(screen.getByTestId('home-lead-verb').textContent).toBe('Continue')
  })

  it('a course added and never opened: Start', () => {
    saveOwnCourse('own', 'Patterns in Sound')
    openHome()
    expect(screen.getByTestId('home-lead-verb').textContent).toBe('Start')
    expect(screen.getByTestId('home-lead').querySelector('canvas.sx-home-lead-object')).toBeTruthy()
  })

  it('keeps Your Lessons to one row of five, with See All for the rest', () => {
    for (let index = 0; index < 8; index += 1) saveOwnCourse(`ip-${index}`, `In Progress ${index + 1}`, { finished: 1, lessons: 5, openedAt: 10_000 - index })
    openHome()
    expect(screen.getByTestId('home-more').querySelectorAll('.sx-home-more-row .sx-lesson-tile')).toHaveLength(5)
    expect(screen.queryByTestId('home-add-course')).toBeNull()
  })

  it('every course finished: says so, with a way to add another', () => {
    saveOwnCourse('own', 'Done', { finished: 4 })
    openHome()
    expect(screen.getByText("You've Finished Every Lesson You Have")).toBeTruthy()
    expect(screen.getByText('Revisit any finished lesson anytime, or add a new one.')).toBeTruthy()
    expect(screen.getByTestId('home-all-finished-add').textContent).toBe('Add a Course')
    expect(screen.queryByTestId('home-lead')).toBeNull()
  })

  it('keeps the place and the picture on very long names', () => {
    saveOwnCourse('own', 'Reading Graphs and Charts in the Modern Quantitative World', {
      finished: 4,
      openedAt: 5000,
      lessonNames: Array.from({ length: 16 }, (_, index) => `Understanding Multi-Variable Slopes, Intercepts and Perpendicular Projections ${index + 1}`),
    })
    openHome('Alexandria-Bartholomew')
    expect(screen.getByTestId('home-lead-pos').textContent).toBe('Lesson 5 of 16')
    expect(screen.getByTestId('home-lead').querySelector('canvas.sx-home-lead-object')).toBeTruthy()
  })

  it('shows each thing once: days and the calendar live on Profile', () => {
    saveCourses(THREE_COURSES)
    openHome()
    // The streak is off Home for now (owner, 2026-12-09).
    expect(screen.queryByTestId('home-days')).toBeNull()
    expect(screen.getByTestId('home-lead').querySelector('[data-testid="home-lesson-steps"]')).toBeTruthy()
    expect(screen.queryByTestId('activity-timeline')).toBeNull()
    expect(screen.getByTestId('page-home').getAttribute('data-state')).toBe('ready')
  })
})

describe('Reduced motion, extension slot isolation, and local activity store', () => {
  it.skipIf(!SEMA_ON)('pauses Sema animation under reduced motion and keeps Sema out of keyboard and screen reader order', () => {
    vi.useFakeTimers()
    mockMatchMedia({ reducedMotion: true })
    saveCourses(THREE_COURSES)
    openHome()

    const semaWrap = screen.getByTestId('home-sema')
    expect(semaWrap.getAttribute('aria-hidden')).toBe('true')
    expect(semaWrap.getAttribute('data-reduced-motion')).toBe('true')
    const pixelEl = semaWrap.querySelector('[data-sema-renderer="pixel"]')!
    expect(pixelEl.getAttribute('tabindex')).toBe('-1')
    expect(pixelEl.getAttribute('aria-hidden')).toBe('true')
    act(() => {
      vi.advanceTimersByTime(150)
    })
    expect(semaWrap.getAttribute('data-animation-paused')).toBe('true')
  })

  it('isolates a throwing entry in home.after-lead while keeping Home working', () => {
    const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {})

    function BrokenHomeCard(): never {
      throw new Error('broken home extension')
    }
    function HealthyEndNote() {
      return <div data-testid="healthy-home-end">Healthy end note</div>
    }

    registerMod(
      defineMod({
        id: 'broken-home-widget',
        name: 'Study note',
        contributions: [add('home.after-lead@1', BrokenHomeCard)],
      }),
    )
    registerMod(
      defineMod({
        id: 'healthy-end-widget',
        name: 'End note',
        contributions: [add('home.end@1', HealthyEndNote)],
      }),
    )

    const { hook } = memoryLocation({ path: '/' })
    render(
      <SiteWithCourses channelOverride="dev" routerHook={hook} />,
    )

    expect(screen.getByTestId('page-home')).toBeTruthy()
    expect(screen.getByTestId('home-lead')).toBeTruthy()
    expect(screen.getByTestId('mod-fault-broken-home-widget').textContent).toContain('Study note')
    expect(screen.getByTestId('healthy-home-end')).toBeTruthy()

    const loggedSlotError = errSpy.mock.calls.some(call => {
      try {
        const parsed = JSON.parse(String(call[0]))
        return parsed.area === 'mods' && parsed.event === 'mod.render_crash'
      } catch {
        return false
      }
    })
    expect(loggedSlotError).toBe(true)
  })

  it('shows Home error boundary copy when Home itself throws', () => {
    const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.spyOn(homeData, 'readInstalledHomeCourses').mockImplementation(() => {
      throw new Error('simulated home crash')
    })
    const { hook } = memoryLocation({ path: '/' })
    render(<SiteWithCourses channelOverride="dev" routerHook={hook} />)
    expect(screen.getByTestId('page-error-state')).toBeTruthy()
    expect(screen.getByText("Home didn't load")).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Try Again' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Open Your Library' })).toBeTruthy()
    expect(errSpy).toHaveBeenCalled()
  })

  it('deduplicates local lesson finishes by (courseId, lessonId, localDay) and supports per-course delete', () => {
    expect(
      recordLessonFinish({
        courseId: 'sample-boolean-circuits',
        lessonId: 'when-is-a-wire-on',
        localDay: '2026-12-07',
      }),
    ).toBe(true)
    expect(
      recordLessonFinish({
        courseId: 'sample-boolean-circuits',
        lessonId: 'when-is-a-wire-on',
        localDay: '2026-12-07',
      }),
    ).toBe(false)
    expect(
      recordLessonFinish({
        courseId: 'sample-boolean-circuits',
        lessonId: 'both-have-to-be-on',
        localDay: '2026-12-07',
      }),
    ).toBe(true)
    expect(
      recordLessonFinish({
        courseId: 'sample-boolean-circuits',
        lessonId: 'when-is-a-wire-on',
        localDay: '2026-12-08',
      }),
    ).toBe(true)
    expect(
      recordLessonFinish({
        courseId: 'sample-patterns-in-sound',
        lessonId: 'ps-1',
        localDay: '2026-12-07',
      }),
    ).toBe(true)

    const counts = countRecordsByLocalDay(readLocalLessonActivityRecords())
    expect(counts['2026-12-07']).toBe(3)
    expect(counts['2026-12-08']).toBe(1)

    deleteCourseLessonActivity('sample-boolean-circuits')
    const afterDelete = countRecordsByLocalDay(readLocalLessonActivityRecords())
    expect(afterDelete['2026-12-07']).toBe(1)
    expect(afterDelete['2026-12-08']).toBeUndefined()
  })

  it('accumulates sequential hide and resize updates without losing earlier changes', () => {
    const { result } = renderHook(() => useHomeLayout())
    act(() => {
      result.current.setHidden('welcome', true)
      result.current.setHidden('progress', true)
      result.current.setHidden('lead', true)
      result.current.setHidden('lessons', true)
    })
    expect(result.current.layout.hidden).toEqual(['welcome', 'progress', 'lead', 'lessons'])

    act(() => {
      result.current.resize('column', 0.4)
      result.current.resize('row', 0.5)
    })
    expect(result.current.layout.sizes).toEqual({ column: 0.4, row: 0.5 })

    act(() => {
      result.current.reset()
    })
    expect(result.current.layout.hidden).toEqual([])
    expect(result.current.layout.sizes).toEqual({})
  })
})
