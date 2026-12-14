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

/** Page 1 explains Syntax Create; pressing Next slides to the AI list, then choosing an AI slides its steps in. */
async function goToAis() {
  fireEvent.click(screen.getByTestId('create-intro-next'))
  await screen.findByTestId('create-choose')
}

async function choose(ai: string) {
  if (screen.queryByTestId('create-intro-next')) {
    await goToAis()
  }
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
  it('opens on page 1 explaining Syntax Create, slides to the AI list on Next, and slides back on Back', async () => {
    wrap(<ConnectPanel topic="" />)
    const intro = screen.getByTestId('create-intro')
    expect(intro.textContent).toContain('Make Your Own Course')
    expect(intro.textContent).toContain('Just One Extra Step')
    expect(screen.queryByTestId('create-ai-chatgpt')).toBeNull()

    await goToAis()
    expect(screen.getByTestId('create-ai-chatgpt')).toBeTruthy()
    expect(screen.getByTestId('create-ai-gemini')).toBeTruthy()
    expect(screen.getByTestId('create-ai-claude')).toBeTruthy()

    fireEvent.click(screen.getByTestId('create-choose-back'))
    await screen.findByTestId('create-intro')
  })

  it('lists the three AIs, and choosing one shows its steps without opening it', async () => {
    wrap(<ConnectPanel topic="" />)
    await goToAis()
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
  // jsdom has no Element.animate, which the button's sweep uses: a stand-in that counts the parts it animates.
  let animated = 0
  beforeEach(() => {
    animated = 0
    Object.defineProperty(HTMLElement.prototype, 'animate', {
      configurable: true,
      value: () => {
        animated += 1
        return { playbackRate: 1, currentTime: 0, playState: 'running', play() {}, cancel() {}, effect: { getTiming: () => ({ duration: 700 }) } }
      },
    })
  })
  afterEach(() => {
    delete (HTMLElement.prototype as { animate?: unknown }).animate
  })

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
      // One movement: the two panes, what each holds, the streak and its sparkle.
      expect(animated).toBe(6)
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
