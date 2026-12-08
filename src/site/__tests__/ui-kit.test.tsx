import { readFile } from 'node:fs/promises'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import { memoryLocation } from 'wouter/memory-location'
import { SiteApp } from '../SiteApp'
import { TARGETS, defineMod, registerMod, tokens, wrap } from '../slots'
import { resetPartsRegistry } from '../slots/registry'
import { CountMark } from '../ui/countMark'
import { Island, IslandHeader, NotchedIsland, buildNotchedIslandPath } from '../ui/island'

async function readSiteFile(relPath: string): Promise<string> {
  return readFile(new URL(relPath, import.meta.url), 'utf8')
}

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

beforeEach(() => {
  mockMatchMedia()
  localStorage.clear()
  sessionStorage.clear()
  resetPartsRegistry()
  window.scrollTo = vi.fn()
  vi.spyOn(console, 'info').mockImplementation(() => {})
  vi.spyOn(console, 'warn').mockImplementation(() => {})
  vi.spyOn(console, 'error').mockImplementation(() => {})
})

afterEach(() => {
  cleanup()
  resetPartsRegistry()
  vi.restoreAllMocks()
})

describe('U1 Thick tab tokens and stylesheet rules', () => {
  it('defines --sx-tab-line (light and dark) and --sx-radius-tab in tokens.css', async () => {
    const tokensCss = await readSiteFile('../theme/tokens.css')
    expect(tokensCss).toMatch(/--sx-radius-tab:\s*22px/)
    expect(tokensCss).toMatch(/--sx-tab-line:\s*rgba\(0,\s*0,\s*0,\s*0\.1\)/)
    expect(tokensCss).toMatch(
      /:root\[data-theme='dark'\][\s\S]*?--sx-tab-line:\s*rgba\(255,\s*255,\s*255,\s*0\.12\)/,
    )
  })

  it('keeps Thick tab styles in island.css and removes old .sx-island rules from progressDonut.css', async () => {
    const islandCss = await readSiteFile('../ui/island/island.css')
    const donutCss = await readSiteFile('../components/progressDonut.css')

    expect(islandCss).toMatch(/\.sx-island\s*\{[\s\S]*?border:\s*2px solid var\(--sx-tab-line\)/)
    expect(islandCss).toMatch(/\.sx-island\s*\{[\s\S]*?border-radius:\s*var\(--sx-radius-tab\)/)
    expect(islandCss).toMatch(/\.sx-island\s*\{[\s\S]*?padding:\s*24px/)
    expect(islandCss).toMatch(/\.sx-island\s*\{[\s\S]*?background-color:\s*var\(--sx-bg\)/)
    expect(islandCss).toMatch(/\.sx-island\s*\{[\s\S]*?box-shadow:\s*none/)
    expect(islandCss).toMatch(
      /@media\s*\(max-width:\s*639px\)[\s\S]*?\.sx-island\s*\{[\s\S]*?padding:\s*18px/,
    )
    expect(donutCss).not.toMatch(/\.sx-island\s*\{/)
    expect(donutCss).not.toMatch(/\.sx-island-header\s*\{/)
  })

  it('defines Count mark outline styling in countMark.css (not a pill)', async () => {
    const countCss = await readSiteFile('../ui/countMark/countMark.css')
    expect(countCss).toMatch(/border:\s*1\.5px solid var\(--sx-tab-line\)/)
    expect(countCss).toMatch(/border-radius:\s*7px/)
    expect(countCss).toMatch(/height:\s*20px/)
    expect(countCss).toMatch(/padding:\s*0 6px/)
    expect(countCss).toMatch(/font-size:\s*12px/)
    expect(countCss).toMatch(/font-variant-numeric:\s*tabular-nums/)
    expect(countCss).toMatch(/color:\s*var\(--sx-ink-muted\)/)
  })
})

describe('buildNotchedIslandPath geometry', () => {
  it('computes a centred top-edge circular notch with rounded joins', () => {
    const result = buildNotchedIslandPath({
      width: 600,
      height: 260,
      notchSize: 144,
      notchGap: 10,
      notchAlign: 'center',
    })

    expect(result.hasNotch).toBe(true)
    expect(result.cx).toBe(300)
    expect(result.cy).toBe(1)
    expect(result.notchRadius).toBe(82)
    expect(result.path).toContain('A 10 10 0 0 1')
    expect(result.path).toContain('A 82 82 0 0 0')
    expect(result.path.endsWith('Z')).toBe(true)
  })

  it('aligns start notches near the left edge without colliding with the top-left corner', () => {
    const result = buildNotchedIslandPath({
      width: 520,
      height: 220,
      notchSize: 96,
      notchGap: 10,
      notchAlign: 'start',
    })

    expect(result.hasNotch).toBe(true)
    expect(result.cx).toBeLessThan(260)
    expect(result.cx).toBeGreaterThan(80)
  })

  it('falls back to a plain rounded rectangle when the box is too narrow', () => {
    const result = buildNotchedIslandPath({
      width: 120,
      height: 200,
      notchSize: 144,
      notchGap: 10,
      notchAlign: 'center',
    })

    expect(result.hasNotch).toBe(false)
    expect(result.path).toMatch(/^M /)
    expect(result.path.endsWith('Z')).toBe(true)
  })

  it('returns an empty path for zero dimensions', () => {
    const result = buildNotchedIslandPath({ width: 0, height: 0, notchSize: 120 })
    expect(result.path).toBe('')
    expect(result.hasNotch).toBe(false)
  })
})

describe('Island, NotchedIsland, and CountMark components + part targets', () => {
  it('renders Island and IslandHeader with interactive and flush flags', () => {
    render(
      <Island interactive={true} data-testid="test-island">
        <IslandHeader title="Section" subtitle="Quiet copy" count={<CountMark>12</CountMark>} />
        <p>Body</p>
      </Island>,
    )

    const el = screen.getByTestId('test-island')
    expect(el.className).toContain('sx-island')
    expect(el.className).toContain('is-interactive')
    expect(screen.getByText('Section')).toBeTruthy()
    expect(screen.getByText('12').className).toContain('sx-count-mark')
  })

  it('renders NotchedIsland with an SVG path using non-scaling-stroke', () => {
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({
      width: 480,
      height: 240,
      top: 0,
      left: 0,
      right: 480,
      bottom: 240,
      x: 0,
      y: 0,
      toJSON: () => ({}),
    })

    render(
      <NotchedIsland
        notchSize={120}
        notchGap={10}
        notchAlign="center"
        notch={<span>Avatar</span>}
        data-testid="test-notched"
      >
        <p>Profile hero</p>
      </NotchedIsland>,
    )

    const svg = screen.getByTestId('notched-island-svg')
    const path = svg.querySelector('path')
    expect(path).toBeTruthy()
    expect(path?.getAttribute('vector-effect')).toBe('non-scaling-stroke')
    expect(path?.getAttribute('d')).toContain('A 70 70 0 0 0')
    expect(screen.getByTestId('notched-island-notch').textContent).toBe('Avatar')
  })

  it('registers ui.island@1 and ui.count-mark@1 as moddable part targets', () => {
    expect(TARGETS['ui.island@1']).toBeDefined()
    expect(TARGETS['ui.island@1'].kind).toBe('part')
    expect(TARGETS['ui.island@1'].allowTokens).toBe(true)
    expect(TARGETS['ui.count-mark@1']).toBeDefined()
    expect(TARGETS['ui.count-mark@1'].kind).toBe('part')
    expect(TARGETS['ui.count-mark@1'].allowTokens).toBe(true)

    registerMod(
      defineMod({
        id: 'mod.ui-restyle',
        name: 'UI Restyle',
        contributions: [
          tokens('ui.island@1', { '--sx-tab-line': 'rgb(20, 40, 80)' }),
          wrap('ui.count-mark@1', ({ children }) => (
            <span data-testid="wrapped-count">{children}</span>
          )),
        ],
      }),
    )

    render(
      <Island data-testid="modded-island">
        <CountMark>39</CountMark>
      </Island>,
    )

    const partScope = screen.getByTestId('modded-island').closest('[data-part-id="ui.island@1"]')
    expect(partScope).toBeTruthy()
    expect(screen.getByTestId('wrapped-count').textContent).toBe('39')
  })
})

describe('Dev-only #/dev/ui route', () => {
  it('renders the UI kit showcase on dev channel', async () => {
    const { hook } = memoryLocation({ path: '/dev/ui' })
    render(<SiteApp routerHook={hook} channelOverride="dev" samplesOverride={true} />)

    const page = await screen.findByTestId('page-dev-ui')
    expect(page).toBeTruthy()
    expect(screen.getByTestId('uikit-island-plain')).toBeTruthy()
    expect(screen.getByTestId('uikit-island-interactive')).toBeTruthy()
    expect(screen.getByTestId('uikit-notched-center-144')).toBeTruthy()
    expect(screen.getByTestId('uikit-notched-center-120')).toBeTruthy()
    expect(screen.getByTestId('uikit-notched-start-96')).toBeTruthy()
    expect(screen.getByTestId('uikit-notched-start-72')).toBeTruthy()
    expect(screen.getByTestId('uikit-count-library').textContent).toBe('39')
    expect(screen.getByTestId('uikit-count-extensions').textContent).toBe('15')
    expect(screen.getByTestId('uikit-switch-year')).toBeTruthy()
  })
})
