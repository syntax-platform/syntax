import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { LazyMotion, domAnimation } from 'framer-motion'
import type { ReactNode } from 'react'
import { ConnectPanel } from '../create/connect/ConnectPanel'
import { CreateOpenButton } from '../create/CreateBar'
import { closeCreate, useCreateSheet } from '../create/createSheetState'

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

  it('plays by itself once a visit, then stays still', async () => {
    const { act } = await import('@testing-library/react')
    sessionStorage.removeItem('syntax.create.teased.v1')
    vi.useFakeTimers()
    // jsdom lays nothing out, so it calls every button hidden.
    const inSight = vi.spyOn(HTMLElement.prototype, 'offsetParent', 'get').mockReturnValue(document.body)
    try {
      const first = wrap(<CreateOpenButton />)
      const playing = () => screen.getByTestId('create-open').hasAttribute('data-tease')
      expect(playing()).toBe(false)
      act(() => vi.advanceTimersByTime(9_100))
      expect(playing()).toBe(true)
      act(() => vi.advanceTimersByTime(3_000))
      expect(playing()).toBe(false)
      first.unmount()
      wrap(<CreateOpenButton />)
      for (let i = 0; i < 12; i += 1) {
        act(() => vi.advanceTimersByTime(10_000))
        expect(playing()).toBe(false)
      }
    } finally {
      inSight.mockRestore()
      vi.useRealTimers()
    }
  })

  it('wiggles the AIs only once they have gone and come home, never on first paint', async () => {
    const { act } = await import('@testing-library/react')
    vi.useFakeTimers()
    try {
      wrap(<CreateOpenButton />)
      const button = screen.getByTestId('create-open')
      const wiggling = () => button.hasAttribute('data-wiggle')
      const [left, middle] = button.querySelectorAll('.sx-create-open-ais > img')
      // jsdom reads no CSS, so say by hand whether "Create" is showing (create.css, --shown).
      let shown = '0'
      const realStyle = window.getComputedStyle.bind(window)
      vi.spyOn(window, 'getComputedStyle').mockImplementation((element, pseudo) => {
        if (element !== button) return realStyle(element, pseudo)
        return { getPropertyValue: (name: string) => (name === '--shown' ? shown : '') } as CSSStyleDeclaration
      })
      const move = (img: Element, type: 'transitionstart' | 'transitionend', propertyName = 'transform') => {
        const event = new Event(type, { bubbles: true })
        Object.defineProperty(event, 'propertyName', { value: propertyName })
        act(() => {
          img.dispatchEvent(event)
        })
      }
      act(() => vi.advanceTimersByTime(2_000))
      expect(wiggling()).toBe(false)
      // A pass too quick for the AIs to go: the browser may still end a transition, but nothing went.
      move(left, 'transitionend')
      expect(wiggling()).toBe(false)
      shown = '1'
      move(left, 'transitionstart')
      move(left, 'transitionend')
      expect(wiggling()).toBe(false)
      shown = '0'
      // The left one is the last home; the others and its fade are not the cue.
      move(middle, 'transitionend')
      move(left, 'transitionend', 'opacity')
      expect(wiggling()).toBe(false)
      move(left, 'transitionend')
      expect(wiggling()).toBe(true)
      act(() => vi.advanceTimersByTime(1_000))
      expect(wiggling()).toBe(false)
      // Once per return.
      move(left, 'transitionend')
      expect(wiggling()).toBe(false)
    } finally {
      vi.useRealTimers()
    }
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
