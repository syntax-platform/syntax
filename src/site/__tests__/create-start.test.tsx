import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { LazyMotion, domAnimation } from 'framer-motion'
import { useState } from 'react'
import { ConnectPanel } from '../create/connect/ConnectPanel'
import { connectPath, parseCreateLocation, type ConnectAi } from '../create/createPlace'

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

function Panel() {
  const [path, go] = useState(connectPath())
  const place = parseCreateLocation(path)
  return (
    <LazyMotion features={domAnimation}>
      <ConnectPanel ai={place.kind === 'connect' ? place.ai as ConnectAi : null} onNavigate={go} />
    </LazyMotion>
  )
}

/** Choosing an AI slides its steps in once the list has slid out. */
async function choose(ai: string) {
  fireEvent.click(screen.getByTestId(`create-ai-${ai}`))
  await screen.findByTestId(`create-route-${ai}`)
}

beforeEach(() => {
  mockMatchMedia()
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
  it('lists the AIs, and choosing one shows its steps without opening it', async () => {
    render(<Panel />)
    expect(screen.getByTestId('create-ai-gemini')).toBeTruthy()
    expect(screen.getByTestId('create-ai-claude')).toBeTruthy()
    await choose('chatgpt')
    expect(screen.getByText('Add it to ChatGPT')).toBeTruthy()
    expect(window.open).not.toHaveBeenCalled()
  })

  it.each([
    ['chatgpt', 'https://chatgpt.com/plugins'],
    ['gemini', 'https://gemini.google.com/customize/connectors'],
    ['claude', 'https://claude.ai/customize/connectors'],
  ])('opens %s from its own button, where the link is added', async (ai, href) => {
    render(<Panel />)
    await choose(ai)
    const open = screen.getByTestId('create-open-ai')
    expect(open.getAttribute('href')?.startsWith(href)).toBe(true)
    expect(open.getAttribute('target')).toBe('_blank')
  })

  it("pre-fills Claude's add-a-connector form with Syntax's MCP address", async () => {
    vi.stubEnv('VITE_SYNTAX_SERVER_URL', 'https://syntax.test')
    render(<Panel />)
    await choose('claude')
    const open = screen.getByTestId('create-open-ai')
    expect(open.getAttribute('href')).toBe(
      'https://claude.ai/customize/connectors?modal=add-custom-connector&connectorName=Syntax&connectorUrl=https%3A%2F%2Fsyntax.test%2Fmcp',
    )
  })

  it("opens Gemini's custom app form with Syntax's MCP address filled in", async () => {
    vi.stubEnv('VITE_SYNTAX_SERVER_URL', 'https://syntax.test')
    render(<Panel />)
    await choose('gemini')
    expect(screen.getByTestId('create-open-ai').getAttribute('href')).toBe('https://gemini.google.com/customize/connectors?mcp_url=https%3A%2F%2Fsyntax.test%2Fmcp')
  })

  it("copies Syntax's link and nothing else", async () => {
    vi.stubEnv('VITE_SYNTAX_SERVER_URL', 'https://syntax.test')
    vi.stubGlobal('isSecureContext', true)
    render(<Panel />)
    await choose('claude')
    fireEvent.click(screen.getByTestId('create-copy-link'))
    await screen.findByText('Copied')
    expect(navigator.clipboard.writeText).toHaveBeenCalledWith('https://syntax.test/mcp')
  })

  it('shows the link to copy by hand when the browser will not copy', async () => {
    vi.stubEnv('VITE_SYNTAX_SERVER_URL', 'https://syntax.test')
    render(<Panel />)
    await choose('chatgpt')
    fireEvent.click(screen.getByTestId('create-copy-link'))
    await screen.findByText('The browser did not copy it, so it is selected below.')
  })

  it("is never off: a build with no course server of its own gives this site's own /mcp", async () => {
    vi.stubEnv('VITE_SYNTAX_SERVER_URL', '')
    vi.stubGlobal('isSecureContext', true)
    render(<Panel />)
    await choose('gemini')
    expect(screen.queryByText(/not switched on/i)).toBeNull()
    fireEvent.click(screen.getByTestId('create-copy-link'))
    await vi.waitFor(() => expect(navigator.clipboard.writeText).toHaveBeenCalledWith(`${window.location.origin}/mcp`))
  })

  it('goes back to all the AIs, with the keyboard on the one it came from', async () => {
    render(<Panel />)
    await choose('claude')
    fireEvent.click(screen.getByRole('button', { name: 'All AIs' }))
    const claude = await screen.findByTestId('create-ai-claude')
    expect(document.activeElement).toBe(claude)
  })
})
