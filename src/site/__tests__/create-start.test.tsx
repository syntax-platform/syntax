import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { LazyMotion, domAnimation } from 'framer-motion'
import type { ReactNode } from 'react'
import { ConnectPanel } from '../create/connect/ConnectPanel'
import { CreateMoreButton } from '../create/CreateMoreButton'
import { CreateOpenButton } from '../create/CreateOpenButton'
import { closeCreate, useCreateSheet } from '../create/createSheetState'
import { notify } from '../notice/notify'

// What the person is told is checked here; the notice itself is drawn by the site frame, which is not in these tests.
vi.mock('../notice/notify', async actual => ({ ...(await actual<typeof import('../notice/notify')>()), notify: vi.fn() }))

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
  return <output data-testid="probe">{request ? request.from : 'closed'}</output>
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
    wrap(<ConnectPanel />)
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
    wrap(<ConnectPanel />)
    await choose(ai)
    const open = screen.getByTestId('create-open-ai')
    expect(open.getAttribute('href')?.startsWith(href)).toBe(true)
    expect(open.getAttribute('target')).toBe('_blank')
  })

  it("pre-fills Claude's add-a-connector form with Syntax's MCP address", async () => {
    vi.stubEnv('VITE_SYNTAX_SERVER_URL', 'https://syntax.test')
    wrap(<ConnectPanel />)
    await choose('claude')
    const open = screen.getByTestId('create-open-ai')
    expect(open.getAttribute('href')).toBe(
      'https://claude.ai/customize/connectors?modal=add-custom-connector&connectorName=Syntax&connectorUrl=https%3A%2F%2Fsyntax.test%2Fmcp',
    )
  })

  it("copies Syntax's link and nothing else", async () => {
    vi.stubEnv('VITE_SYNTAX_SERVER_URL', 'https://syntax.test')
    vi.stubGlobal('isSecureContext', true)
    wrap(<ConnectPanel />)
    await choose('claude')
    fireEvent.click(screen.getByTestId('create-copy-link'))
    await screen.findByText('Copied')
    expect(navigator.clipboard.writeText).toHaveBeenCalledWith('https://syntax.test/mcp')
  })

  it('shows the link to copy by hand when the browser will not copy', async () => {
    vi.stubEnv('VITE_SYNTAX_SERVER_URL', 'https://syntax.test')
    wrap(<ConnectPanel />)
    await choose('chatgpt')
    fireEvent.click(screen.getByTestId('create-copy-link'))
    await screen.findByText('The browser did not copy it, so it is selected below.')
  })

  it("is never off: a build with no course server of its own gives this site's own /mcp", async () => {
    vi.stubEnv('VITE_SYNTAX_SERVER_URL', '')
    vi.stubGlobal('isSecureContext', true)
    wrap(<ConnectPanel />)
    await choose('gemini')
    expect(screen.queryByText(/not switched on/i)).toBeNull()
    fireEvent.click(screen.getByTestId('create-copy-link'))
    await vi.waitFor(() => expect(navigator.clipboard.writeText).toHaveBeenCalledWith(`${window.location.origin}/mcp`))
  })

  it('goes back to all the AIs, with the keyboard on the one it came from', async () => {
    wrap(<ConnectPanel />)
    await choose('claude')
    fireEvent.click(screen.getByRole('button', { name: 'All AIs' }))
    const claude = await screen.findByTestId('create-ai-claude')
    expect(document.activeElement).toBe(claude)
  })
})

describe("the ⋮ in the Create pop-up's head", () => {
  it('copies Syntax\'s MCP URL, says Copied in place, then closes by itself', async () => {
    vi.stubEnv('VITE_SYNTAX_SERVER_URL', 'https://syntax.test')
    vi.stubGlobal('isSecureContext', true)
    wrap(<CreateMoreButton />)
    const more = screen.getByTestId('create-ai-more')
    expect(more.getAttribute('aria-expanded')).toBe('false')
    fireEvent.click(more)
    expect(more.getAttribute('aria-expanded')).toBe('true')
    const item = await screen.findByTestId('create-copy-mcp-url')
    expect(item.textContent).toContain('Copy MCP URL')
    fireEvent.click(item)
    await vi.waitFor(() => expect(navigator.clipboard.writeText).toHaveBeenCalledWith('https://syntax.test/mcp'))
    await vi.waitFor(() => expect(screen.getByTestId('create-copy-mcp-url').textContent).toContain('Copied'))
    await vi.waitFor(() => expect(more.getAttribute('aria-expanded')).toBe('false'), { timeout: 2000 })
  })

  it('says so when the browser will not copy', async () => {
    vi.stubEnv('VITE_SYNTAX_SERVER_URL', 'https://syntax.test')
    wrap(<CreateMoreButton />)
    fireEvent.click(screen.getByTestId('create-ai-more'))
    fireEvent.click(await screen.findByTestId('create-copy-mcp-url'))
    await vi.waitFor(() =>
      expect(notify).toHaveBeenCalledWith('The browser did not copy it. Try again, or use Add to Claude.', expect.objectContaining({ tone: 'error' })),
    )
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
    expect(screen.getByTestId('probe').textContent).toBe('top-bar')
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
