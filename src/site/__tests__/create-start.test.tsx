import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { LazyMotion, domAnimation } from 'framer-motion'
import type { ReactNode } from 'react'
import type { Draft, DraftStore, MessageWriter } from '../create/contract'
import { StartPanel } from '../create/StartPanel'
import { CreateDoor } from '../create/CreateDoor'
import { CreateOpenButton } from '../create/CreateBar'
import { closeCreate, useCreateSheet } from '../create/createSheetState'
import { resetRememberedAiForTest } from '../create/ai'
import { messageWriter } from '../create/message'

function mockMatchMedia(reduce: boolean) {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: vi.fn().mockImplementation((query: string) => ({
      matches: reduce && query.includes('reduce'),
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

function setup(topic = '') {
  const first = vi.fn(() => 'the message')
  const writer: MessageWriter = { first, change: () => '', read: vi.fn() }
  const draft = { id: 'd1', ask: { words: '', who: 'me', length: 'half-hour' }, ai: 'chatgpt', marks: {}, past: [], createdAt: 1, changedAt: 1 } as Draft
  const store = {
    start: vi.fn(() => draft),
    save: vi.fn(() => ({ ok: true as const })),
  } as unknown as DraftStore
  const onNavigate = vi.fn()
  const onStarted = vi.fn()
  wrap(<StartPanel topic={topic} writer={writer} store={store} onNavigate={onNavigate} onStarted={onStarted} />)
  return { onNavigate, onStarted, store, first }
}

function Probe() {
  const request = useCreateSheet()
  return <output data-testid="probe">{request ? `${request.from}:${request.topic}` : 'closed'}</output>
}

beforeEach(() => {
  mockMatchMedia(false)
  resetRememberedAiForTest()
  closeCreate()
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

describe('the way into Create', () => {
  it('leads with the three AIs and asks for no typing', () => {
    setup()
    expect(screen.getByTestId('create-ai-chatgpt')).toBeTruthy()
    expect(screen.getByTestId('create-ai-gemini')).toBeTruthy()
    expect(screen.getByTestId('create-ai-claude')).toBeTruthy()
    expect(screen.queryByTestId('create-topic')).toBeNull()
    expect(screen.getByText('Your AI asks what you want to learn, then writes the course.')).toBeTruthy()
  })

  it('starts a course from one press, with nothing typed', async () => {
    const { onNavigate, onStarted, store, first } = setup()
    fireEvent.click(screen.getByTestId('create-ai-gemini'))
    await vi.waitFor(() => expect(onNavigate).toHaveBeenCalledWith('/create/waiting/d1'))
    expect(first).toHaveBeenCalledWith({ words: '', who: 'me', length: 'half-hour' })
    expect(store.start).toHaveBeenCalledWith({ words: '', who: 'me', length: 'half-hour' }, 'gemini')
    expect(onStarted).toHaveBeenCalled()
  })

  it('shows the words a door brought in, and they go into the message', async () => {
    const { onNavigate, first } = setup('How loans really work')
    expect(screen.getByTestId('create-about').textContent).toContain('How loans really work')
    fireEvent.click(screen.getByTestId('create-ai-chatgpt'))
    await vi.waitFor(() => expect(onNavigate).toHaveBeenCalled())
    expect(first).toHaveBeenCalledWith({ words: 'How loans really work', who: 'me', length: 'half-hour' })
  })

  it('lets a learner say what it is about, and Enter uses the chosen AI', async () => {
    const { onNavigate, store } = setup()
    fireEvent.click(screen.getByTestId('create-topic-open'))
    const field = screen.getByTestId('create-topic')
    fireEvent.change(field, { target: { value: 'Chess openings' } })
    fireEvent.keyDown(field, { key: 'Enter' })
    await vi.waitFor(() => expect(onNavigate).toHaveBeenCalled())
    expect(store.start).toHaveBeenCalledWith({ words: 'Chess openings', who: 'me', length: 'half-hour' }, 'chatgpt')
  })
})

describe('the message with nothing typed', () => {
  it('asks the AI to ask the learner first', () => {
    const message = messageWriter.first({ words: '', who: 'me', length: 'half-hour' })
    expect(message.startsWith('I want a course I can do, for me, in about half an hour.')).toBe(true)
    expect(message).toContain('First ask me, in one short friendly question, what I want to learn.')
    expect(message).not.toMatch(/—|–/)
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

  it('slides from Create to the three AIs and back', () => {
    vi.useFakeTimers()
    wrap(<CreateOpenButton />)
    const button = screen.getByTestId('create-open')
    expect(button.getAttribute('data-face')).toBe('word')
    act(() => {
      vi.advanceTimersByTime(3300)
    })
    expect(button.getAttribute('data-face')).toBe('ais')
    act(() => {
      vi.advanceTimersByTime(2700)
    })
    expect(button.getAttribute('data-face')).toBe('word')
  })

  it('stays on Create when motion is reduced', () => {
    mockMatchMedia(true)
    vi.useFakeTimers()
    wrap(<CreateOpenButton />)
    act(() => {
      vi.advanceTimersByTime(10000)
    })
    expect(screen.getByTestId('create-open').getAttribute('data-face')).toBe('word')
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
