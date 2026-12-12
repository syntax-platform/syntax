import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { LazyMotion, domAnimation } from 'framer-motion'
import type { ReactNode } from 'react'
import { ConnectPanel } from '../create/connect/ConnectPanel'
import { CreateDoor } from '../create/CreateDoor'
import { CreateOpenButton } from '../create/CreateBar'
import { closeCreate, useCreateSheet } from '../create/createSheetState'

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

/** Choosing an AI slides its steps in once the list has slid out. */
async function choose(ai: string) {
  fireEvent.click(screen.getByTestId(`create-ai-${ai}`))
  await screen.findByTestId(`create-route-${ai}`)
}

function Probe() {
  const request = useCreateSheet()
  return <output data-testid="probe">{request ? `${request.from}:${request.topic}` : 'closed'}</output>
}

beforeEach(() => {
  mockMatchMedia()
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
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})

describe('how to connect your AI', () => {
  it('lists the three AIs, and choosing one shows its steps without opening it', async () => {
    wrap(<ConnectPanel topic="" />)
    expect(screen.getByTestId('create-ai-gemini')).toBeTruthy()
    expect(screen.getByTestId('create-ai-claude')).toBeTruthy()
    await choose('chatgpt')
    expect(screen.getByText('Add it to ChatGPT')).toBeTruthy()
    expect(window.open).not.toHaveBeenCalled()
  })

  it.each([
    ['chatgpt', 'https://chatgpt.com/plugins'],
    ['gemini', 'https://gemini.google.com/apps'],
    ['claude', 'https://claude.ai/customize/connectors'],
  ])('opens %s from its own button, where the link is added', async (ai, href) => {
    wrap(<ConnectPanel topic="" />)
    await choose(ai)
    const open = screen.getByTestId('create-open-ai')
    expect(open.getAttribute('href')).toBe(href)
    expect(open.getAttribute('target')).toBe('_blank')
  })

  it("copies Syntax's link and nothing else", async () => {
    vi.stubEnv('VITE_SYNTAX_CONNECT_URL', 'https://syntax.test/connect')
    vi.stubGlobal('isSecureContext', true)
    wrap(<ConnectPanel topic="How loans really work" />)
    await choose('claude')
    fireEvent.click(screen.getByTestId('create-copy-link'))
    await screen.findByText('Copied')
    expect(navigator.clipboard.writeText).toHaveBeenCalledWith('https://syntax.test/connect')
  })

  it('shows the link to copy by hand when the browser will not copy', async () => {
    vi.stubEnv('VITE_SYNTAX_CONNECT_URL', 'https://syntax.test/connect')
    wrap(<ConnectPanel topic="" />)
    await choose('chatgpt')
    fireEvent.click(screen.getByTestId('create-copy-link'))
    await screen.findByText('The browser did not copy it, so it is selected below.')
  })

  it('says the link is not switched on when this build has none', async () => {
    vi.stubEnv('VITE_SYNTAX_CONNECT_URL', '')
    wrap(<ConnectPanel topic="" />)
    await choose('gemini')
    expect(screen.getByText('It is not switched on yet. You can read the steps now.')).toBeTruthy()
    expect((screen.getByTestId('create-copy-link') as HTMLButtonElement).disabled).toBe(true)
  })

  it('says what to ask for when a door brought words in', async () => {
    wrap(<ConnectPanel topic="How loans really work" />)
    await choose('chatgpt')
    expect(screen.getByText('In a new chat, type @ and choose Syntax. Then ask for: How loans really work')).toBeTruthy()
  })

  it('goes back to all the AIs, with the keyboard on the one it came from', async () => {
    wrap(<ConnectPanel topic="" />)
    await choose('claude')
    fireEvent.click(screen.getByRole('button', { name: 'All AIs' }))
    const claude = await screen.findByTestId('create-ai-claude')
    expect(document.activeElement).toBe(claude)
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
        <CreateSheetHost />
        <Probe />
      </Router>,
    )
    act(() => openCreate('test'))
    expect(seen).not.toBeNull()
    act(() => loc.navigate('/library'))
    expect(seen).toBeNull()
  })
})
