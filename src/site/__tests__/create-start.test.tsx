import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { LazyMotion, domAnimation } from 'framer-motion'
import type { ReactNode } from 'react'
import type { Answer, Draft, DraftStore, MessageWriter } from '../create/contract'
import { ConnectPanel } from '../create/connect/ConnectPanel'
import { CreateDoor } from '../create/CreateDoor'
import { CreateOpenButton } from '../create/CreateBar'
import { closeCreate, useCreateSheet } from '../create/createSheetState'
import { resetRememberedAiForTest } from '../create/ai'
import { messageWriter } from '../create/message'

function mockMatchMedia({ reduce = false, phone = false } = {}) {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: vi.fn().mockImplementation((query: string) => ({
      matches: (reduce && query.includes('reduce')) || (phone && query.includes('max-width')),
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

function wrap(node: ReactNode) {
  return render(<LazyMotion features={domAnimation}>{node}</LazyMotion>)
}

const COURSE = { name: 'Chess Openings', lessons: [{ pages: [{}, {}] }] }

function setup(topic = '', answer: Answer = { ok: true, course: COURSE, mended: [] } as unknown as Answer) {
  const first = vi.fn(() => 'the instructions for your AI, which are long enough to tell apart')
  const read = vi.fn(() => answer)
  const writer: MessageWriter = { first, change: () => '', read }
  const draft = { id: 'd1', ask: { words: '', who: 'me', length: 'half-hour' }, ai: 'chatgpt', marks: {}, past: [], createdAt: 1, changedAt: 1 } as Draft
  const store = {
    start: vi.fn(() => draft),
    save: vi.fn(() => ({ ok: true as const })),
  } as unknown as DraftStore
  const onNavigate = vi.fn()
  const onDone = vi.fn()
  wrap(<ConnectPanel topic={topic} writer={writer} store={store} onNavigate={onNavigate} onDone={onDone} />)
  return { onNavigate, onDone, store, first, read }
}

/** Choosing an AI slides its steps in once the list has slid out. */
async function choose(ai: string) {
  fireEvent.click(screen.getByTestId(`create-ai-${ai}`))
  await screen.findByTestId(`create-route-${ai}`)
}

function clipboardHolds(text: string) {
  Object.defineProperty(navigator, 'clipboard', {
    configurable: true,
    value: { writeText: vi.fn(() => Promise.resolve()), readText: vi.fn(() => Promise.resolve(text)) },
  })
}

function Probe() {
  const request = useCreateSheet()
  return <output data-testid="probe">{request ? `${request.from}:${request.topic}` : 'closed'}</output>
}

beforeEach(() => {
  mockMatchMedia()
  resetRememberedAiForTest()
  closeCreate()
  sessionStorage.clear()
  vi.spyOn(window, 'open').mockReturnValue(null)
  Object.defineProperty(navigator, 'clipboard', {
    configurable: true,
    value: { writeText: vi.fn(() => Promise.resolve()) },
  })
})

afterEach(() => {
  cleanup()
  vi.useRealTimers()
  vi.restoreAllMocks()
})

describe('how to connect your AI', () => {
  it('lists the three AIs, and choosing one shows its steps without opening it', async () => {
    setup()
    expect(screen.getByTestId('create-ai-gemini')).toBeTruthy()
    expect(screen.getByTestId('create-ai-claude')).toBeTruthy()
    await choose('chatgpt')
    expect(screen.getByText('Make a project called Syntax')).toBeTruthy()
    expect(window.open).not.toHaveBeenCalled()
  })

  it('opens each AI from its own button, at the place to set it up', async () => {
    setup()
    await choose('gemini')
    const open = screen.getByTestId('create-open-ai')
    expect(open.getAttribute('href')).toBe('https://gemini.google.com/gems/create')
    expect(open.getAttribute('target')).toBe('_blank')
    expect(screen.getByText('Make a Gem called Syntax')).toBeTruthy()
  })

  it('copies the instructions, with nothing about the course in them', async () => {
    Object.defineProperty(window, 'isSecureContext', { configurable: true, value: true })
    const { first } = setup('How loans really work')
    await choose('claude')
    fireEvent.click(screen.getByTestId('create-copy-instructions'))
    await screen.findByText('Copied')
    expect(first).toHaveBeenCalledWith({ words: '', who: 'me', length: 'half-hour' })
    expect(navigator.clipboard.writeText).toHaveBeenCalledWith(
      'the instructions for your AI, which are long enough to tell apart',
    )
    Object.defineProperty(window, 'isSecureContext', { configurable: true, value: false })
  })

  it('shows the instructions to copy by hand when the browser will not copy', async () => {
    setup()
    await choose('chatgpt')
    fireEvent.click(screen.getByTestId('create-copy-instructions'))
    await screen.findByText('The browser did not copy them, so they are selected below.')
  })

  it('says what to ask for when a door brought words in', async () => {
    setup('How loans really work')
    await choose('chatgpt')
    expect(screen.getByText('Start a chat in the Syntax project, and ask for: How loans really work')).toBeTruthy()
  })

  it('goes back to all the AIs', async () => {
    setup()
    await choose('claude')
    fireEvent.click(screen.getByRole('button', { name: 'All AIs' }))
    expect(await screen.findByTestId('create-ai-gemini')).toBeTruthy()
  })

  it('opens the course an AI wrote when it is pasted', async () => {
    clipboardHolds('Course: Chess Openings')
    const { onNavigate, onDone, store, read } = setup('Chess')
    await choose('gemini')
    fireEvent.click(screen.getByTestId('create-paste-button'))
    await vi.waitFor(() => expect(onNavigate).toHaveBeenCalledWith('/create/course/d1'))
    expect(read).toHaveBeenCalledWith('Course: Chess Openings')
    expect(store.start).toHaveBeenCalledWith({ words: 'Chess', who: 'me', length: 'half-hour' }, 'gemini')
    expect(onDone).toHaveBeenCalled()
  })

  it('takes a course pasted straight from the first screen too', async () => {
    clipboardHolds('Course: Chess Openings')
    const { onNavigate } = setup()
    fireEvent.click(screen.getByTestId('create-paste-button'))
    await vi.waitFor(() => expect(onNavigate).toHaveBeenCalledWith('/create/course/d1'))
  })

  it('says so when the instructions are pasted back instead of a course', async () => {
    clipboardHolds('the instructions for your AI, which are long enough to tell apart')
    const { onNavigate, read } = setup()
    await choose('claude')
    fireEvent.click(screen.getByTestId('create-paste-button'))
    await screen.findByText("Those are Syntax's instructions. Paste them into Claude, then copy the course it writes.")
    expect(read).not.toHaveBeenCalled()
    expect(onNavigate).not.toHaveBeenCalled()
  })

  it('explains a course it cannot open and offers a fix to send back', async () => {
    clipboardHolds('Hello there, how can I help?')
    setup('', { ok: false, why: 'not-a-course', say: 'That is not a course yet.', fixMessage: 'Please write the course.' })
    await choose('chatgpt')
    fireEvent.click(screen.getByTestId('create-paste-button'))
    await screen.findByText('That is not a course yet.')
    expect(screen.getByTestId('create-copy-fix')).toBeTruthy()
  })

  it('shows a box to paste into when the page cannot read the clipboard', async () => {
    setup()
    await choose('chatgpt')
    fireEvent.click(screen.getByTestId('create-paste-button'))
    expect(await screen.findByTestId('create-paste')).toBeTruthy()
  })
})

describe('the instructions kept in the AI', () => {
  it('ask for a course whenever the learner says what they want, and ask first when they have not', () => {
    const message = messageWriter.first({ words: '', who: 'me', length: 'half-hour' })
    expect(message.startsWith('Whenever I tell you something I want to learn, write me a course I can do, for me, in about half an hour.')).toBe(true)
    expect(message).toContain('If I have not said what I want to learn yet, ask me in one short friendly question')
    expect(message).not.toMatch(/\u2014|\u2013/)
  })
})

describe('the Create button in the top bar', () => {
  it('opens the Create pop-up', () => {
    wrap(
      <>
        <CreateOpenButton />
        <Probe />
      </>,
    )
    fireEvent.click(screen.getByTestId('create-open'))
    expect(screen.getByTestId('probe').textContent).toBe('top-bar:')
  })

  it('says Create when a mouse points at it', () => {
    sessionStorage.setItem('syntax.create.button-intro', '1')
    wrap(<CreateOpenButton />)
    const button = screen.getByTestId('create-open')
    expect(button.hasAttribute('data-open')).toBe(false)
    fireEvent.pointerEnter(button, { pointerType: 'mouse' })
    expect(button.hasAttribute('data-open')).toBe(true)
    expect(button.textContent).toContain('Create')
    fireEvent.pointerLeave(button)
    expect(button.hasAttribute('data-open')).toBe(false)
  })

  it('says Create once a visit on its own, then goes back to compact', () => {
    vi.useFakeTimers()
    wrap(<CreateOpenButton />)
    const button = screen.getByTestId('create-open')
    act(() => {
      vi.advanceTimersByTime(1500)
    })
    expect(button.hasAttribute('data-open')).toBe(true)
    act(() => {
      vi.advanceTimersByTime(3700)
    })
    expect(button.hasAttribute('data-open')).toBe(false)
    cleanup()
    wrap(<CreateOpenButton />)
    act(() => {
      vi.advanceTimersByTime(5000)
    })
    expect(screen.getByTestId('create-open').hasAttribute('data-open')).toBe(false)
  })

  it('stays compact on a phone', () => {
    mockMatchMedia({ phone: true })
    vi.useFakeTimers()
    wrap(<CreateOpenButton />)
    act(() => {
      vi.advanceTimersByTime(5000)
    })
    expect(screen.getByTestId('create-open').hasAttribute('data-open')).toBe(false)
  })
})

describe('the Create box on Home', () => {
  it('opens the pop-up with the words', () => {
    render(
      <>
        <CreateDoor source="home" />
        <Probe />
      </>,
    )
    fireEvent.change(screen.getByPlaceholderText('What do you want to learn?'), {
      target: { value: '  Why the sky is blue ' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Make It' }))
    expect(screen.getByTestId('probe').textContent).toBe('home:Why the sky is blue')
  })
})

describe('the Create pop-up and moving between pages', () => {
  it('closes when the page changes', async () => {
    const { openCreate, useCreateSheet } = await import('../create/createSheetState')
    const { CreateSheetHost } = await import('../create/CreateSheetHost')
    const { Router } = await import('wouter')
    const { memoryLocation } = await import('wouter/memory-location')
    const { render, act } = await import('@testing-library/react')
    const loc = memoryLocation({ path: '/' })
    let seen: unknown = 'unset'
    function Probe() {
      seen = useCreateSheet()
      return null
    }
    render(
      <Router hook={loc.hook}>
        <CreateSheetHost onNavigate={() => {}} />
        <Probe />
      </Router>,
    )
    act(() => openCreate('test'))
    expect(seen).not.toBeNull()
    act(() => loc.navigate('/library'))
    expect(seen).toBeNull()
  })
})
