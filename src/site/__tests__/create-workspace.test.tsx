// Create's workspace, opened on a course made on this device: choose a page from the outline, rename a
// lesson, move a page, take it back, and see each change saved.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { newCourse, type CourseDoc } from '@syntax-platform/course'
import { CreateWorkspace } from '../create/workspace'
import { draftStore } from '../create/drafts'
import type { Draft } from '../create/contract'

function course(): CourseDoc {
  return {
    ...newCourse('slope', 'Slope of a Line'),
    lessons: [
      {
        id: 'rise',
        name: 'Rise over Run',
        pages: [
          { id: 'read', kind: 'text', input: { title: 'Rise', body: 'Slope is rise over run.' } },
          { id: 'more', kind: 'text', input: { title: 'Run', body: 'Run is across.' } },
        ],
      },
      { id: 'sign', name: 'The Sign', pages: [{ id: 'up', kind: 'text', input: { body: 'Up is positive.' } }] },
    ],
  }
}

function save(): Draft {
  const draft: Draft = {
    id: 'ws-test',
    ask: { words: 'slope', who: 'me', length: 'ten-minutes' },
    ai: 'chatgpt',
    course: course(),
    marks: {},
    past: [],
    createdAt: 1,
    changedAt: 1,
  }
  expect(draftStore.save(draft).ok).toBe(true)
  return draft
}

const saved = () => draftStore.get('ws-test')!.course!
const order = () => saved().lessons[0]!.pages.map(page => page.id)

describe('the Create workspace', () => {
  beforeEach(() => {
    localStorage.clear()
    vi.useFakeTimers({ shouldAdvanceTime: true })
  })
  afterEach(() => {
    cleanup()
    vi.useRealTimers()
    localStorage.clear()
  })

  it('opens the course with every page on the canvas and in the outline', async () => {
    save()
    render(<CreateWorkspace courseId="ws-test" onNavigate={() => {}} />)
    expect(await screen.findByTestId('ws-outline')).toBeTruthy()
    expect(screen.getByTestId('ws-name').textContent).toBe('Slope of a Line')
    for (const id of ['read', 'more', 'up']) {
      expect(screen.getByTestId(`ws-row-${id}`)).toBeTruthy()
      expect(screen.getByTestId(`ws-page-${id}`)).toBeTruthy()
    }
    // No AI is asked anything from here (owner, 2026-12-21).
    expect(screen.queryByText(/ask/i)).toBeNull()
  })

  it('chooses a page from the outline, and Escape lets it go', async () => {
    save()
    render(<CreateWorkspace courseId="ws-test" onNavigate={() => {}} />)
    fireEvent.click(await screen.findByTestId('ws-row-more'))
    expect(screen.getByTestId('ws-row-more').getAttribute('aria-current')).toBe('true')
    expect(screen.getByTestId('ws-page-more').hasAttribute('data-selected')).toBe(true)
    fireEvent.keyDown(window, { key: 'Escape' })
    expect(screen.getByTestId('ws-page-more').hasAttribute('data-selected')).toBe(false)
  })

  it('renames a lesson in place, and saves it', async () => {
    save()
    render(<CreateWorkspace courseId="ws-test" onNavigate={() => {}} />)
    fireEvent.doubleClick(await screen.findByTestId('ws-lesson-rise'))
    const field = screen.getByTestId('ws-rename-rise')
    fireEvent.change(field, { target: { value: 'Rise and Run' } })
    fireEvent.keyDown(field, { key: 'Enter' })
    expect(screen.getByTestId('ws-lesson-rise').textContent).toBe('Rise and Run')
    await act(async () => {
      await vi.advanceTimersByTimeAsync(700)
    })
    expect(saved().lessons[0]!.name).toBe('Rise and Run')
  })

  it('moves a page by keyboard, and Undo puts it back', async () => {
    save()
    render(<CreateWorkspace courseId="ws-test" onNavigate={() => {}} />)
    fireEvent.keyDown(await screen.findByTestId('ws-row-read'), { key: 'ArrowDown', altKey: true })
    const rows = [...screen.getByTestId('ws-outline').querySelectorAll<HTMLElement>('[data-testid^="ws-row-"]')]
    expect(rows.map(row => row.dataset.testid)).toEqual(['ws-row-more', 'ws-row-read', 'ws-row-up'])
    await act(async () => {
      await vi.advanceTimersByTimeAsync(700)
    })
    expect(order()).toEqual(['more', 'read'])

    fireEvent.click(screen.getByTestId('ws-undo'))
    await act(async () => {
      await vi.advanceTimersByTimeAsync(700)
    })
    expect(order()).toEqual(['read', 'more'])
    expect((screen.getByTestId('ws-redo') as HTMLButtonElement).disabled).toBe(false)
  })

  it('says so, with a way back, when the course cannot be found', async () => {
    const onNavigate = vi.fn()
    render(<CreateWorkspace courseId="nowhere" onNavigate={onNavigate} />)
    const alert = await screen.findByRole('alert')
    fireEvent.click(within(alert).getByRole('button', { name: 'Back to Create' }))
    expect(onNavigate).toHaveBeenCalledWith('/create?course=nowhere')
  })
})
