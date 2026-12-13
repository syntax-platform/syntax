import { installSiteExtension } from '../courses/deviceStore'
import { useState } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { memoryLocation } from 'wouter/memory-location'
import { newCourse, type CourseDoc } from '@syntax-platform/course'
import { SiteApp } from './site-app-warm'
import { parseSiteRoute } from '../frame/routeState'
import { CourseFlow } from '../create/flow/CourseFlow'
import { changedPageIds, nudgeLesson, nudgePage } from '../create/flow/edits'
import { LONG_NAME, sampleDraft } from '../create/flow/samples'
import { FlowDevPage } from '../create/flow/FlowDevPage'
import type { Draft } from '../create/contract'

function mockMatchMedia() {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: vi.fn().mockImplementation((query: string) => ({
      matches: false,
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

function mockObserver(intersecting: boolean) {
  class Observer {
    private callback: IntersectionObserverCallback
    constructor(callback: IntersectionObserverCallback) {
      this.callback = callback
    }
    observe(target: Element) {
      this.callback([{ isIntersecting: intersecting, target } as IntersectionObserverEntry], this as unknown as IntersectionObserver)
    }
    unobserve() {}
    disconnect() {}
    takeRecords() {
      return []
    }
  }
  vi.stubGlobal('IntersectionObserver', Observer)
}

function tiny(): Draft {
  const course: CourseDoc = {
    ...newCourse('slope', 'Slope of a Line'),
    lessons: [
      {
        id: 'rise',
        name: 'Rise over Run',
        pages: [
          { id: 'read', kind: 'text', input: { title: 'Rise', body: 'Slope is rise over run.' } },
          {
            id: 'try',
            kind: 'choose-one',
            input: {
              prompt: 'Rise 2, run 4?',
              choices: [
                { id: 'half', label: '1/2' },
                { id: 'two', label: '2' },
              ],
              answer: 'half',
              why: 'Two over four is one half.',
            },
          },
        ],
      },
      {
        id: 'sign',
        name: 'The Sign',
        pages: [{ id: 'up', kind: 'text', input: { body: 'Up is positive.' } }],
      },
    ],
  }
  return {
    id: 'tiny',
    ask: { words: 'slope', who: 'me', length: 'ten-minutes' },
    ai: 'chatgpt',
    course,
    marks: {},
    past: [],
    createdAt: 1,
    changedAt: 1,
  }
}

function Host({
  initial,
  onAdd = () => {},
  onAsk = () => {},
  arrive,
}: {
  initial: Draft
  onAdd?: () => void
  onAsk?: () => void
  arrive?: CourseDoc
}) {
  const [draft, setDraft] = useState(initial)
  return (
    <>
      {arrive ? (
        <button
          type="button"
          data-testid="arrive"
          onClick={() => setDraft(current => ({ ...current, course: arrive, past: current.course ? [...current.past, current.course] : current.past }))}
        >
          Arrive
        </button>
      ) : null}
      <CourseFlow
        draft={draft}
        onChange={setDraft}
        onAddToLibrary={() => {
          onAdd()
          const course = draft.course!
          installSiteExtension({ id: course.id, name: course.name, kind: 'course', doc: course })
          setDraft(current => ({ ...current, libraryId: current.course?.id ?? current.id }))
        }}
        onAskForChanges={onAsk}
      />
    </>
  )
}

beforeEach(() => {
  mockMatchMedia()
  mockObserver(true)
  localStorage.clear()
  sessionStorage.clear()
  window.scrollTo = vi.fn()
  Element.prototype.scrollIntoView = vi.fn()
  vi.spyOn(console, 'info').mockImplementation(() => {})
  vi.spyOn(console, 'warn').mockImplementation(() => {})
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('page moves', () => {
  it('steps a page and a lesson with the same indexes page.move expects', () => {
    const course = tiny().course!
    const down = nudgePage(course, 'rise', 'read', 1)
    expect(down).toEqual({ op: 'page.move', args: { lessonId: 'rise', pageId: 'read', to: 1 } })
    const across = nudgePage(course, 'rise', 'try', 1)
    expect(across).toEqual({ op: 'page.move', args: { lessonId: 'rise', pageId: 'try', toLessonId: 'sign', to: 0 } })
    const lesson = nudgeLesson(course, 'sign', -1)
    expect(lesson).toEqual({ op: 'lesson.move', args: { lessonId: 'sign', to: 0 } })
  })

  it('names pages whose words changed', () => {
    const before = tiny().course!
    const after: CourseDoc = {
      ...before,
      lessons: before.lessons.map(lesson =>
        lesson.id === 'rise'
          ? { ...lesson, pages: lesson.pages.map(page => (page.id === 'read' ? { ...page, input: { body: 'A new line.' } } : page)) }
          : lesson,
      ),
    }
    expect(changedPageIds(before, after)).toEqual(['read'])
  })
})

describe('CourseFlow', () => {
  it('draws the real page, keeps an empty lesson calm, and shows a page it cannot draw', async () => {
    expect(LONG_NAME).toHaveLength(80)
    render(<Host initial={sampleDraft('every')} />)
    expect(screen.getByTestId('flow-course-name').textContent).toBe(LONG_NAME)
    expect(screen.getByTestId('flow-empty-later').textContent).toMatch(/Nothing here yet/)
    expect(await screen.findByText(/cannot show yet/)).toBeTruthy()
    expect(screen.getByTestId('flow-card-pick')).toBeTruthy()
    expect(screen.getByTestId('flow-card-curve')).toBeTruthy()
    expect(screen.getByTestId('flow-card-keys')).toBeTruthy()
    expect(screen.getByTestId('flow-card-tiles')).toBeTruthy()
  })

  it('leaves far pages as stand-ins so a long course stays light', () => {
    mockObserver(false)
    render(<Host initial={sampleDraft('eighty')} />)
    expect(screen.getAllByTestId(/flow-card-/)).toHaveLength(80)
    expect(screen.getByTestId('flow-standin-part-8-page-10')).toBeTruthy()
    expect(screen.queryByTestId('flow-live-part-8-page-10')).toBeNull()
    expect(screen.getAllByTestId(/flow-standin-/).length).toBeGreaterThanOrEqual(72)
  })

  it('opens a page, checks an answer, steps, and closes with Escape', () => {
    render(<Host initial={tiny()} />)
    fireEvent.click(screen.getByTestId('flow-open-try'))
    const stage = screen.getByTestId('flow-stage')
    fireEvent.click(within(stage).getByTestId('page-choice-half'))
    fireEvent.click(within(stage).getByTestId('flow-check'))
    expect(within(stage).getByTestId('page-why').textContent).toMatch(/one half/)
    fireEvent.click(within(stage).getByTestId('flow-next'))
    expect(within(stage).getByText('Up is positive.')).toBeTruthy()
    fireEvent.keyDown(window, { key: 'ArrowLeft' })
    expect(within(screen.getByTestId('flow-stage')).getByText('Rise 2, run 4?')).toBeTruthy()
    fireEvent.keyDown(window, { key: 'Escape' })
    expect(screen.queryByTestId('flow-stage')).toBeNull()
  })

  it('marks pages, asks for a change, and clears them', () => {
    const ask = vi.fn()
    render(<Host initial={tiny()} onAsk={ask} />)
    fireEvent.click(screen.getByTestId('flow-mark-read'))
    fireEvent.click(screen.getByTestId('flow-mark-kind-too-hard'))
    expect(screen.getByTestId('flow-marks').textContent).toMatch(/1 Page Marked/)
    expect(screen.getByTestId('flow-ask').textContent).toBe('Ask ChatGPT to Change Them')
    expect(screen.getByTestId('flow-card-read').getAttribute('data-marked')).toBe('too-hard')
    fireEvent.click(screen.getByTestId('flow-ask'))
    expect(ask).toHaveBeenCalledOnce()
    fireEvent.click(screen.getByTestId('flow-clear'))
    expect(screen.queryByTestId('flow-marks')).toBeNull()
  })

  it('renames, duplicates, moves, refuses to empty a lesson, and undoes', () => {
    render(<Host initial={tiny()} />)
    fireEvent.click(screen.getByTestId('flow-course-name'))
    fireEvent.change(screen.getByTestId('flow-course-name-input'), { target: { value: 'Steep Lines' } })
    fireEvent.blur(screen.getByTestId('flow-course-name-input'))
    expect(screen.getByTestId('flow-course-name').textContent).toBe('Steep Lines')

    fireEvent.click(screen.getByTestId('flow-undo'))
    expect(screen.getByTestId('flow-course-name').textContent).toBe('Slope of a Line')

    fireEvent.click(screen.getByTestId('flow-more-read'))
    fireEvent.click(screen.getByTestId('flow-duplicate-read'))
    expect(screen.getByTestId('flow-card-read-copy')).toBeTruthy()

    fireEvent.keyDown(screen.getByTestId('flow-open-read'), { key: 'ArrowDown', altKey: true })
    const rise = [...screen.getByTestId('flow-lesson-rise').querySelectorAll('[data-flow-card]')].map(node => node.getAttribute('data-flow-card'))
    expect(rise[0]).not.toBe('read')

    fireEvent.click(screen.getByTestId('flow-more-up'))
    fireEvent.click(screen.getByTestId('flow-delete-up'))
    expect(screen.getByTestId('flow-notice').textContent).toMatch(/needs to keep a page/)
    expect(screen.getByTestId('flow-card-up')).toBeTruthy()

    fireEvent.keyDown(window, { key: 'z', ctrlKey: true })
    expect(screen.getByTestId('flow-notice').textContent).toMatch(/Undone/)
  })

  it('changes the words on the open page', () => {
    render(<Host initial={tiny()} />)
    fireEvent.click(screen.getByTestId('flow-open-read'))
    fireEvent.click(within(screen.getByTestId('flow-stage-page')).getByText('Slope is rise over run.'))
    fireEvent.change(screen.getByLabelText('Words'), { target: { value: 'Steepness is rise over run.' } })
    fireEvent.click(screen.getByTestId('flow-words-save'))
    expect(within(screen.getByTestId('flow-stage-page')).getByText('Steepness is rise over run.')).toBeTruthy()
  })

  it('offers the library, then an update after a later change', () => {
    const add = vi.fn()
    render(<Host initial={tiny()} onAdd={add} />)
    fireEvent.click(screen.getByTestId('flow-library'))
    expect(add).toHaveBeenCalledOnce()
    expect(screen.getByTestId('flow-library').textContent).toMatch(/Open in Your Library/)

    fireEvent.click(screen.getByTestId('flow-course-name'))
    fireEvent.change(screen.getByTestId('flow-course-name-input'), { target: { value: 'Steep Lines' } })
    fireEvent.blur(screen.getByTestId('flow-course-name-input'))
    expect(screen.getByTestId('flow-library').textContent).toBe('Update')
    fireEvent.click(screen.getByTestId('flow-library'))
    expect(add).toHaveBeenCalledTimes(2)
    expect(screen.getByTestId('flow-library').textContent).toMatch(/Open in Your Library/)
  })

  it('marks a change that arrived and puts the old version back', () => {
    const initial = tiny()
    const arrived: CourseDoc = {
      ...initial.course!,
      lessons: initial.course!.lessons.map(lesson =>
        lesson.id === 'rise'
          ? {
              ...lesson,
              pages: lesson.pages.map(page => (page.id === 'read' ? { ...page, input: { title: 'Rise', body: 'A new way to say slope.' } } : page)),
            }
          : lesson,
      ),
    }
    render(<Host initial={initial} arrive={arrived} />)
    fireEvent.click(screen.getByTestId('arrive'))
    expect(screen.getByTestId('flow-fresh').textContent).toMatch(/1 page is new/)
    expect(screen.getByTestId('flow-card-read').textContent).toMatch(/New/)
    fireEvent.click(screen.getByTestId('flow-restore'))
    expect(screen.getByText('Slope is rise over run.')).toBeTruthy()
    expect(screen.queryByTestId('flow-fresh')).toBeNull()
  })

  it('enlarges the board in Present and still has one page', () => {
    render(<Host initial={sampleDraft('one')} />)
    expect(screen.getAllByTestId(/flow-card-/)).toHaveLength(1)
    fireEvent.click(screen.getByTestId('flow-present'))
    expect(screen.getByTestId('flow-root').getAttribute('data-present')).toBe('true')
    expect(screen.getByTestId('flow-present-next')).toBeTruthy()
  })

  it('says what to do when there is no course yet', () => {
    const draft = tiny()
    delete draft.course
    render(<CourseFlow draft={draft} onChange={() => {}} onAddToLibrary={() => {}} onAskForChanges={() => {}} />)
    expect(screen.getByText(/No course yet/)).toBeTruthy()
    expect(screen.getByText(/paste the answer/)).toBeTruthy()
  })
})

describe('the dev route', () => {
  it('is dev-only and opens the sample course', async () => {
    expect(parseSiteRoute('/dev/flow', () => 'Course', false).isNotHere).toBe(true)
    expect(parseSiteRoute('/dev/flow', () => 'Course', true).pageKey).toBe('dev-flow')
    render(<FlowDevPage />)
    expect(screen.getByTestId('flow-dev')).toBeTruthy()
    expect(screen.getByTestId('flow-course-name').textContent).toBe(LONG_NAME)
    fireEvent.click(screen.getByTestId('flow-sample-one'))
    expect(screen.getByTestId('flow-course-name').textContent).toBe('One Question')
  })

  it('mounts on #/dev/flow', async () => {
    const { hook } = memoryLocation({ path: '/dev/flow' })
    render(<SiteApp routerHook={hook} channelOverride="dev" samplesOverride={true} />)
    expect(await screen.findByTestId('flow-dev')).toBeTruthy()
    expect(screen.getByTestId('flow-course-name').textContent).toBe(LONG_NAME)
  })
})

it('offers Update again when saving the edited copy failed', () => {
  const initial = tiny()
  const course = initial.course!
  installSiteExtension({ id: course.id, kind: 'course', name: course.name, doc: course })
  const draft = { ...initial, libraryId: course.id, course: { ...course, name: 'Changed' } }
  render(<CourseFlow draft={draft} onChange={vi.fn()} onAddToLibrary={vi.fn()} onAskForChanges={vi.fn()} />)
  const button = screen.getByTestId('flow-library')
  expect(button.textContent).toBe('Update')
  fireEvent.click(button)
  expect(screen.getByTestId('flow-library').textContent).toBe('Update')
})

it('does not offer to open a removed course', () => {
  const draft = tiny()
  render(<Host initial={{ ...draft, libraryId: draft.course!.id }} />)
  expect(screen.getByTestId('flow-library').textContent).toBe('Add to My Library')
})
