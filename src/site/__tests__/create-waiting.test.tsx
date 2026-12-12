import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import type { Answer, Draft, DraftStore, MessageWriter } from '../create/contract'
import { WaitingScreen } from '../create/WaitingScreen'
import { onePageCourse } from '../create/flow/samples'

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

function draft(): Draft {
  return {
    id: 'd1',
    ask: { words: 'how volcanoes erupt', forWhom: 'me', length: 'half' },
    ai: 'chatgpt',
    marks: {},
    past: [],
    createdAt: 1,
    changedAt: 1,
  } as unknown as Draft
}

function setup() {
  const read = vi.fn((): Answer => ({ ok: true, course: onePageCourse(), mended: [] }) as unknown as Answer)
  const writer: MessageWriter = { first: () => 'message', change: () => 'message', read }
  const store = { save: vi.fn(() => ({ ok: true as const })) } as unknown as DraftStore
  const onNavigate = vi.fn()
  render(<WaitingScreen draft={draft()} writer={writer} store={store} onNavigate={onNavigate} onLanded={() => {}} />)
  return { read, onNavigate }
}

function paste(target: EventTarget, text: string) {
  const event = new Event('paste', { bubbles: true, cancelable: true }) as Event & { clipboardData: unknown }
  event.clipboardData = { getData: (type: string) => (type === 'text/plain' ? text : '') }
  target.dispatchEvent(event)
}

describe('WaitingScreen paste', () => {
  it('takes a paste anywhere on the page and opens the course', async () => {
    const { read, onNavigate } = setup()
    paste(document.body, 'the answer')
    await vi.waitFor(() => expect(onNavigate).toHaveBeenCalledWith('/create/course/d1'))
    expect(read).toHaveBeenCalledWith('the answer', undefined)
  })

  it('takes a paste while the read-only message box still has focus after a failed copy', async () => {
    const { read } = setup()
    const held = document.createElement('textarea')
    held.readOnly = true
    document.body.appendChild(held)
    paste(held, 'the answer')
    await vi.waitFor(() => expect(read).toHaveBeenCalledTimes(1))
    held.remove()
  })

  it('leaves a paste into another box you can type in alone', () => {
    const { read } = setup()
    const other = document.createElement('textarea')
    document.body.appendChild(other)
    paste(other, 'my own words')
    expect(read).not.toHaveBeenCalled()
    other.remove()
  })

  it('says so when the message itself comes back instead of the answer', async () => {
    const { read, onNavigate } = setup()
    paste(document.body, 'message')
    await vi.waitFor(() => expect(screen.getByText(/That is the message Syntax wrote/)).toBeTruthy())
    expect(read).not.toHaveBeenCalled()
    expect(onNavigate).not.toHaveBeenCalled()
  })

  it('names the learner\'s own words as the title', () => {
    setup()
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('how volcanoes erupt')
  })

  it('shows a box to paste into when the page cannot read the clipboard', async () => {
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: undefined })
    setup()
    expect(screen.getByTestId('create-paste').className).toBe('sx-create-paste-sink')
    fireEvent.click(screen.getByTestId('create-paste-button'))
    await vi.waitFor(() => expect(screen.getByTestId('create-paste').className).toBe('sx-create-paste-box'))
    expect(screen.getByPlaceholderText('Press and hold here, then choose Paste.')).toBeTruthy()
  })

  it('leaves a paste to the Create pop-up while it is open over the page', async () => {
    const { closeCreate, openCreate } = await import('../create/createSheetState')
    const { read } = setup()
    openCreate('waiting')
    paste(document.body, 'the answer')
    expect(read).not.toHaveBeenCalled()
    closeCreate()
    paste(document.body, 'the answer')
    await vi.waitFor(() => expect(read).toHaveBeenCalledTimes(1))
  })

  it('ignores an empty paste', () => {
    const { read } = setup()
    paste(document.body, '')
    expect(read).not.toHaveBeenCalled()
    expect(screen.queryByText(/Nothing was pasted/)).toBeNull()
  })
})
