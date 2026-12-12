import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { LazyMotion, domAnimation } from 'framer-motion'
import type { ReactNode } from 'react'
import type { Draft, DraftStore, MessageWriter } from '../create/contract'
import { StartScreen } from '../create/StartScreen'
import { CreateDoor } from '../create/CreateDoor'
import { resetRememberedAiForTest } from '../create/ai'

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
  const writer: MessageWriter = { first: () => 'the message', change: () => '', read: vi.fn() }
  const draft = { id: 'd1', ask: { words: '', who: 'me', length: 'half-hour' }, ai: 'chatgpt', marks: {}, past: [], createdAt: 1, changedAt: 1 } as Draft
  const store = {
    start: vi.fn(() => draft),
    save: vi.fn(() => ({ ok: true as const })),
  } as unknown as DraftStore
  const onNavigate = vi.fn()
  wrap(<StartScreen topic={topic} writer={writer} store={store} onNavigate={onNavigate} onTyping={() => {}} />)
  return { onNavigate, store }
}

beforeEach(() => {
  mockMatchMedia(true)
  resetRememberedAiForTest()
  vi.spyOn(window, 'open').mockReturnValue(null)
  Object.defineProperty(navigator, 'clipboard', {
    configurable: true,
    value: { writeText: vi.fn(() => Promise.resolve()) },
  })
})

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

describe('the start screen', () => {
  it('shows only the title, the box and three examples while the box is empty', () => {
    setup()
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('What Do You Want to Learn?')
    expect(screen.getAllByTestId('create-example')).toHaveLength(3)
    expect(screen.queryByTestId('create-ai-chatgpt')).toBeNull()
    expect(screen.queryByText("It's For")).toBeNull()
  })

  it('writes an example into the box and then shows the choices', async () => {
    setup()
    fireEvent.click(screen.getAllByTestId('create-example')[1]!)
    const box = screen.getByLabelText('What do you want to learn') as HTMLTextAreaElement
    expect(box.value).toBe('Beat my friend at chess')
    expect((await screen.findByTestId('create-ai-chatgpt')).getAttribute('aria-pressed')).toBe('true')
    expect(screen.getByText("It's For")).toBeTruthy()
  })

  it('opens with the words a door brought in, and Enter makes it with the chosen AI', async () => {
    const { onNavigate, store } = setup('How loans really work')
    const box = screen.getByLabelText('What do you want to learn') as HTMLTextAreaElement
    expect(box.value).toBe('How loans really work')
    expect(screen.getByText('Press Enter to make it with ChatGPT, or choose below.')).toBeTruthy()
    fireEvent.keyDown(box, { key: 'Enter' })
    await vi.waitFor(() => expect(onNavigate).toHaveBeenCalledWith('/create/waiting/d1'))
    expect(store.start).toHaveBeenCalledWith({ words: 'How loans really work', who: 'me', length: 'half-hour' }, 'chatgpt')
  })

  it('keeps Shift Enter as a new line', () => {
    const { onNavigate } = setup('Chess')
    fireEvent.keyDown(screen.getByLabelText('What do you want to learn'), { key: 'Enter', shiftKey: true })
    expect(onNavigate).not.toHaveBeenCalled()
  })
})

describe('the Create door on Home', () => {
  it('carries the words into New', () => {
    const onNavigate = vi.fn()
    render(<CreateDoor onNavigate={onNavigate} source="test" />)
    fireEvent.change(screen.getByPlaceholderText('What do you want to learn?'), {
      target: { value: '  Why the sky is blue ' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Make It' }))
    expect(onNavigate).toHaveBeenCalledWith('/create?topic=Why%20the%20sky%20is%20blue')
  })

  it('still opens New when the box is empty', () => {
    const onNavigate = vi.fn()
    render(<CreateDoor onNavigate={onNavigate} source="test" />)
    fireEvent.click(screen.getByRole('button', { name: 'Make It' }))
    expect(onNavigate).toHaveBeenCalledWith('/create')
  })
})
