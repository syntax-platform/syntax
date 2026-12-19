import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { memoryLocation } from 'wouter/memory-location'
import { SiteApp } from './site-app-warm'
import { TARGETS, defineMod, registerMod, tokens, wrap } from '../slots'
import { resetPartsRegistry } from '../slots/registry'
import { Button, IconButton, Switch, TextInput } from '../ui/action'
import { CourseCard } from '../ui/card'
import { CountMark } from '../ui/countMark'
import { ConfirmDialog } from '../ui/dialog'
import { Island, IslandHeader, NotchedIsland, buildNotchedIslandPath } from '../ui/island'
import { Lane } from '../ui/lane'
import { MenuGroupLabel, MenuItem, MenuPanel, MenuRadioItem, MenuSeparator } from '../ui/menu'
import { LoadingBlock } from '../ui/loading'
import { StateBlock } from '../ui/state'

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
    expect(screen.getByTestId('uikit-count-library').getAttribute('aria-label')).toBe('39 courses')
    expect(screen.getByTestId('uikit-count-extensions').textContent).toBe('15')
    expect(screen.getByTestId('uikit-switch-year')).toBeTruthy()
    expect(screen.getByTestId('uikit-actions')).toBeTruthy()
    expect(screen.getByTestId('uikit-menu-section')).toBeTruthy()
    expect(screen.getByTestId('uikit-lane-section')).toBeTruthy()
    expect(screen.getByTestId('uikit-state-section')).toBeTruthy()
    expect(screen.getByTestId('uikit-overlays-section')).toBeTruthy()
  })
})

describe('UA1 shared parts (action, menu, card, state, lane, countMark, dialog)', () => {
  it('registers all new ui.*@1 part targets with token support', () => {
    for (const id of [
      'ui.action@1',
      'ui.menu@1',
      'ui.card@1',
      'ui.state@1',
      'ui.lane@1',
    ] as const) {
      expect(TARGETS[id]).toBeDefined()
      expect(TARGETS[id].kind).toBe('part')
      expect(TARGETS[id].allowTokens).toBe(true)
    }
  })

  it('renders CountMark with numeric value, accessible label, and 1.5px SVG outline', () => {
    render(<CountMark value={37} label="37 courses" data-testid="cm-37" />)
    const el = screen.getByTestId('cm-37')
    expect(el.textContent).toBe('37')
    expect(el.getAttribute('aria-label')).toBe('37 courses')
    const rect = el.querySelector('svg rect')
    expect(rect).toBeTruthy()
    expect(rect?.getAttribute('vector-effect')).toBe('non-scaling-stroke')
  })

  it('renders Button variants, IconButton, Switch toggle, and TextInput', () => {
    const onToggle = vi.fn()
    render(
      <div>
        <Button variant="primary" data-testid="btn-p">
          Save
        </Button>
        <Button variant="danger-outline" data-testid="btn-d">
          Remove
        </Button>
        <IconButton aria-label="Close" data-testid="btn-i">
          X
        </IconButton>
        <Switch checked={false} onCheckedChange={onToggle} label="Sounds" data-testid="sw-1" />
        <TextInput placeholder="Paste link" data-testid="in-1" />
      </div>,
    )

    expect(screen.getByTestId('btn-p').className).toContain('is-primary')
    expect(screen.getByTestId('btn-d').className).toContain('is-danger-outline')
    expect(screen.getByTestId('btn-i').className).toContain('sx-icon-btn')

    const sw = screen.getByTestId('sw-1')
    expect(sw.getAttribute('role')).toBe('switch')
    expect(sw.getAttribute('aria-checked')).toBe('false')
    fireEvent.click(sw)
    expect(onToggle).toHaveBeenCalledWith(true)

    expect(screen.getByTestId('in-1').className).toContain('sx-input')
  })

  it('supports keyboard navigation, selection, and Escape on MenuPanel', () => {
    const onSelect = vi.fn()
    const onClose = vi.fn()
    render(
      <MenuPanel open={true} onClose={onClose} ariaLabel="Order" testId="m-panel">
        <MenuGroupLabel>Order</MenuGroupLabel>
        <MenuRadioItem checked={true} onSelect={() => onSelect('active')} testId="m-1">
          Active first
        </MenuRadioItem>
        <MenuRadioItem checked={false} onSelect={() => onSelect('name')} testId="m-2">
          Name
        </MenuRadioItem>
        <MenuSeparator />
        <MenuItem onSelect={() => onSelect('settings')} testId="m-3">
          Settings
        </MenuItem>
      </MenuPanel>,
    )

    const panel = screen.getByTestId('m-panel')
    expect(panel.getAttribute('data-sx-portal')).toBe('true')
    const first = screen.getByTestId('m-1')
    const second = screen.getByTestId('m-2')
    first.focus()
    fireEvent.keyDown(panel, { key: 'ArrowDown' })
    expect(document.activeElement).toBe(second)
    fireEvent.click(second)
    expect(onSelect).toHaveBeenCalledWith('name')
    fireEvent.keyDown(document, { key: 'Escape' })
    expect(onClose).toHaveBeenCalledWith(true)
  })

  it('renders CourseCard inside Lane with accessible region and meta caption', () => {
    const onOpen = vi.fn()
    render(
      <Lane ariaLabel="In Progress" size="compact" testId="lane-1">
        <CourseCard
          course={{
            id: 'c1',
            name: 'Analytic Geometry',
            completedLessons: 3,
            totalLessons: 8,
            hasOpenedLesson: true,
            hue: 'blue',
            art: 'slope',
          }}
          meta="3 of 8 lessons"
          onClick={onOpen}
          testId="card-1"
        />
      </Lane>,
    )

    const lane = screen.getByTestId('lane-1')
    expect(lane.getAttribute('role')).toBe('region')
    expect(lane.getAttribute('data-lane-size')).toBe('compact')
    fireEvent.click(screen.getByTestId('card-1'))
    expect(onOpen).toHaveBeenCalledTimes(1)
    expect(screen.getByText('3 of 8 lessons')).toBeTruthy()
  })

  it('renders StateBlock and LoadingBlock with actions and roles', () => {
    const onPrimary = vi.fn()
    render(
      <div>
        <StateBlock
          art="offline"
          title="You are offline"
          description="Reconnect to browse the catalog."
          primaryAction={{ label: 'Try Again', onClick: onPrimary, testId: 'st-retry' }}
          role="alert"
          testId="st-1"
        />
        <LoadingBlock height={64} label="Loading courses" testId="lb-1" />
      </div>,
    )

    expect(screen.getByTestId('st-1').getAttribute('role')).toBe('alert')
    fireEvent.click(screen.getByTestId('st-retry'))
    expect(onPrimary).toHaveBeenCalledTimes(1)
    expect(screen.getByTestId('lb-1').getAttribute('aria-busy')).toBe('true')
  })

  it('marks ConfirmDialog portal with data-sx-portal and supports danger tone', () => {
    render(
      <ConfirmDialog
        open={true}
        title="Remove course?"
        body="Removes it from this device."
        confirmLabel="Remove"
        confirmTone="danger"
        onConfirm={vi.fn()}
        onCancel={vi.fn()}
        testId="cd-1"
      />,
    )

    expect(screen.getByTestId('cd-1-backdrop').getAttribute('data-sx-portal')).toBe('true')
    expect(screen.getByTestId('cd-1-confirm').className).toContain('is-danger-outline')
  })
})
