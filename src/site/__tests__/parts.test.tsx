import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { memoryLocation } from 'wouter/memory-location'
import { clearLogEntries, getLogEntries } from '../log'
import { SiteApp } from '../SiteApp'
import {
  Badge,
  CoverFrame,
  IslandCard,
  MOD_INFLIGHT_STORAGE_KEY,
  MOD_QUARANTINE_STORAGE_KEY,
  MOD_SAFE_MODE_STORAGE_KEY,
  ModStatusBar,
  Part,
  Portal,
  STABILITY_HEARTBEAT_MS,
  Slot,
  TARGETS,
  TARGET_ID_PATTERN,
  add,
  attributeErrorToMod,
  defineMod,
  demoHomeIslandMod,
  demoLibraryWrapperMod,
  exitSafeMode,
  formatTargetCatalogMarkdown,
  getInflightModStack,
  getModSystemSnapshot,
  getResolvedPart,
  getResolvedSlot,
  hide,
  initPartsBootGuard,
  installDevDemoMods,
  installGlobalModErrorHandlers,
  isDemoModsAllowed,
  isSafeModeUrl,
  listTargets,
  parseDemoModKeys,
  popModInflight,
  pushModInflight,
  reenableMod,
  registerMod,
  replace,
  resetPartsRegistry,
  selectPartWinner,
  tokens,
  wrap,
} from '../slots'
import { setStabilityHeartbeatMsForTest } from '../slots/registry'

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
  clearLogEntries()
  resetPartsRegistry({ includeCore: true })
  window.scrollTo = vi.fn()
  vi.spyOn(console, 'info').mockImplementation(() => {})
  vi.spyOn(console, 'warn').mockImplementation(() => {})
  vi.spyOn(console, 'error').mockImplementation(() => {})
  vi.spyOn(console, 'log').mockImplementation(() => {})
})

afterEach(() => {
  cleanup()
  resetPartsRegistry({ includeCore: true })
  localStorage.clear()
  sessionStorage.clear()
  vi.useRealTimers()
  vi.restoreAllMocks()
})

describe('Target catalog single source of truth', () => {
  it('uses versioned <screen>.<part>@<major> IDs for every target and generates catalog docs from code', () => {
    const all = listTargets()
    expect(all.length).toBe(Object.keys(TARGETS).length)
    expect(all.length).toBeGreaterThan(10)

    for (const spec of all) {
      expect(TARGET_ID_PATTERN.test(spec.id)).toBe(true)
      expect(TARGETS[spec.id]).toBe(spec)
    }

    const md = formatTargetCatalogMarkdown()
    for (const spec of all) {
      expect(md).toContain(`\`${spec.id}\``)
    }
  })
})

describe('Registry operations, deterministic ordering, and validation', () => {
  it('sorts add and wrap contributions deterministically by order then modId', () => {
    registerMod(
      defineMod({
        id: 'mod.z',
        name: 'Mod Z',
        contributions: [
          add('home.end@1', () => <span>Z</span>, { order: 10 }),
          wrap('library.grid@1', ({ children }) => <div data-w="z">{children}</div>, { order: 10 }),
        ],
      }),
    )
    registerMod(
      defineMod({
        id: 'mod.a',
        name: 'Mod A',
        contributions: [
          add('home.end@1', () => <span>A</span>, { order: 10 }),
          wrap('library.grid@1', ({ children }) => <div data-w="a">{children}</div>, { order: 10 }),
        ],
      }),
    )
    registerMod(
      defineMod({
        id: 'mod.early',
        name: 'Mod Early',
        contributions: [
          add('home.end@1', () => <span>Early</span>, { order: 1 }),
          wrap('library.grid@1', ({ children }) => <div data-w="early">{children}</div>, {
            order: 1,
          }),
        ],
      }),
    )

    expect(getResolvedSlot('home.end@1').items.map(i => i.modId)).toEqual([
      'mod.early',
      'mod.a',
      'mod.z',
    ])
    expect(getResolvedPart('library.grid@1').wrappers.map(w => w.modId)).toEqual([
      'mod.early',
      'mod.a',
      'mod.z',
    ])
  })

  it('rejects invalid targets, wrong operations, non-hideable parts, and non---sx-* tokens', () => {
    registerMod(
      defineMod({
        id: 'bad.unknown',
        name: 'Bad Unknown',
        contributions: [{ op: 'add', target: 'unknown.slot@1' as any, render: () => null }],
      }),
    )
    registerMod(
      defineMod({
        id: 'bad.hide',
        name: 'Bad Hide',
        contributions: [{ op: 'hide', target: 'library.grid@1' as any }],
      }),
    )
    registerMod(
      defineMod({
        id: 'bad.token',
        name: 'Bad Token',
        contributions: [tokens('library.strip@1', { '--other-color': '#fff' } as any)],
      }),
    )

    const snapshot = getModSystemSnapshot()
    expect(snapshot.disabledModIds).toContain('bad.unknown')
    expect(snapshot.disabledModIds).toContain('bad.hide')
    expect(snapshot.disabledModIds).toContain('bad.token')
    expect(
      getLogEntries().filter(e => e.scope === 'mods' && e.event === 'mod.invalid_contribution')
        .length,
    ).toBe(3)
  })
})

describe('Unified conflict rule across replace, hide, wrap, and tokens', () => {
  it('resolves replace vs replace with first-registered winning and live switch', () => {
    registerMod(
      defineMod({
        id: 'rep.a',
        name: 'Replace Alpha',
        contributions: [
          replace('library.add-button@1', () => <button data-testid="btn-a">Alpha</button>),
        ],
      }),
    )
    registerMod(
      defineMod({
        id: 'rep.b',
        name: 'Replace Beta',
        contributions: [
          replace('library.add-button@1', () => <button data-testid="btn-b">Beta</button>),
        ],
      }),
    )

    render(
      <>
        <ModStatusBar />
        <Part id="library.add-button@1" model={{ onNavigate: vi.fn() }}>
          <button data-testid="btn-default">Default</button>
        </Part>
      </>,
    )

    expect(screen.getByTestId('btn-a')).toBeTruthy()
    expect(screen.queryByTestId('btn-b')).toBeNull()
    expect(screen.getByTestId('mod-conflict-library.add-button@1').textContent).toContain(
      'Replace Alpha',
    )

    fireEvent.click(screen.getByRole('button', { name: 'Use Replace Beta' }))
    expect(screen.getByTestId('btn-b')).toBeTruthy()
    expect(screen.queryByTestId('btn-a')).toBeNull()
  })

  it('applies the same conflict rule to hide vs replace so hide never silently erases a replacement', () => {
    registerMod(
      defineMod({
        id: 'mod.hide-strip',
        name: 'Hide Strip',
        contributions: [hide('library.strip@1')],
      }),
    )
    registerMod(
      defineMod({
        id: 'mod.replace-strip',
        name: 'Custom Strip',
        contributions: [
          replace('library.strip@1', () => <div data-testid="custom-strip">Custom</div>),
        ],
      }),
    )

    render(
      <>
        <ModStatusBar />
        <Part
          id="library.strip@1"
          model={{ states: ['all'], activeState: 'all', onSelect: vi.fn() }}
        >
          <div data-testid="default-strip">Default</div>
        </Part>
      </>,
    )

    // First-registered (hide) wins initially, conflict is surfaced
    expect(screen.queryByTestId('default-strip')).toBeNull()
    expect(screen.queryByTestId('custom-strip')).toBeNull()
    expect(screen.getByTestId('mod-conflict-library.strip@1').textContent).toContain('Hide Strip')

    // Switching to Custom Strip shows it immediately
    fireEvent.click(screen.getByRole('button', { name: 'Use Custom Strip' }))
    expect(screen.getByTestId('custom-strip')).toBeTruthy()
  })

  it('applies the same conflict rule to hide vs wrap so hide never silently drops a wrapper', () => {
    registerMod(
      defineMod({
        id: 'mod.hide-strip',
        name: 'Hide Strip',
        contributions: [hide('library.strip@1')],
      }),
    )
    registerMod(
      defineMod({
        id: 'mod.wrap-strip',
        name: 'Wrap Strip',
        contributions: [
          wrap('library.strip@1', ({ children }) => (
            <div data-testid="wrapped-strip">{children}</div>
          )),
        ],
      }),
    )

    render(
      <>
        <ModStatusBar />
        <Part
          id="library.strip@1"
          model={{ states: ['all'], activeState: 'all', onSelect: vi.fn() }}
        >
          <div data-testid="default-strip">Default</div>
        </Part>
      </>,
    )

    expect(screen.queryByTestId('wrapped-strip')).toBeNull()
    expect(screen.getByTestId('mod-conflict-library.strip@1')).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: 'Use Wrap Strip' }))
    expect(screen.getByTestId('wrapped-strip')).toBeTruthy()
    expect(screen.getByTestId('default-strip')).toBeTruthy()
  })

  it('resolves colliding --sx-* tokens first-registered-wins with conflict reporting and switch', () => {
    registerMod(
      defineMod({
        id: 'tok.a',
        name: 'Tokens Alpha',
        contributions: [tokens('library.strip@1', { '--sx-pill-bg': '#111111' })],
      }),
    )
    registerMod(
      defineMod({
        id: 'tok.b',
        name: 'Tokens Beta',
        contributions: [tokens('library.strip@1', { '--sx-pill-bg': '#222222' })],
      }),
    )

    expect(getResolvedPart('library.strip@1').tokens['--sx-pill-bg']).toBe('#111111')
    expect(getResolvedPart('library.strip@1').tokenConflict?.winnerId).toBe('tok.a')

    selectPartWinner('library.strip@1', 'tok.b', 'tokens')
    expect(getResolvedPart('library.strip@1').tokens['--sx-pill-bg']).toBe('#222222')
  })

  it('warns in structured logs if a wrap contribution omits children', () => {
    registerMod(
      defineMod({
        id: 'mod.bad-wrap',
        name: 'Bad Wrapper',
        contributions: [
          wrap('library.add-button@1', () => <div data-testid="wrap-only">Oops no children</div>),
        ],
      }),
    )

    render(
      <Part id="library.add-button@1" model={{ onNavigate: vi.fn() }}>
        <button data-testid="btn-default">Default</button>
      </Part>,
    )

    expect(screen.getByTestId('wrap-only')).toBeTruthy()
    expect(
      getLogEntries().some(
        e =>
          e.scope === 'mods' &&
          e.event === 'mod.wrap_dropped_children' &&
          e.details?.modId === 'mod.bad-wrap',
      ),
    ).toBe(true)
  })
})

describe('Auto-disable on render crash and global runtime errors', () => {
  it('auto-disables a crashing mod, restores the default immediately, and lets the user re-enable it', () => {
    let shouldThrow = true
    registerMod(
      defineMod({
        id: 'mod.crasher',
        name: 'Crashing Button',
        contributions: [
          replace('library.add-button@1', () => {
            if (shouldThrow) throw new Error('render exploded')
            return <button data-testid="recovered-btn">Recovered</button>
          }),
        ],
      }),
    )

    render(
      <>
        <ModStatusBar />
        <Part id="library.add-button@1" model={{ onNavigate: vi.fn() }}>
          <button data-testid="default-btn">Default</button>
        </Part>
      </>,
    )

    expect(screen.getByTestId('default-btn')).toBeTruthy()
    expect(screen.getByTestId('mod-fault-mod.crasher').textContent).toContain('Crashing Button')
    expect(
      getLogEntries().some(
        e => e.scope === 'mods' && e.event === 'mod.render_crash' && e.details?.modId === 'mod.crasher',
      ),
    ).toBe(true)

    shouldThrow = false
    fireEvent.click(screen.getByRole('button', { name: 'Turn back on' }))
    expect(screen.getByTestId('recovered-btn')).toBeTruthy()
    expect(screen.queryByTestId('mod-fault-mod.crasher')).toBeNull()
  })

  it('attributes global window error and unhandledrejection events to the offending mod and auto-disables it', () => {
    installGlobalModErrorHandlers()

    registerMod(
      defineMod({
        id: 'mod.async-err',
        name: 'Async Error Mod',
        sourceUrl: 'https://syntax.test/ext/mod.async-err/index.js',
        contributions: [add('home.end@1', () => <div data-testid="async-mod-ui">Hello</div>)],
      }),
    )
    registerMod(
      defineMod({
        id: 'mod.reject-err',
        name: 'Promise Rejection Mod',
        contributions: [add('home.after-lead@1', () => <div data-testid="reject-mod-ui">Hi</div>)],
      }),
    )

    const errWithStack = new Error('click handler boom')
    errWithStack.stack = 'Error: click handler boom\n    at onClick (https://syntax.test/ext/mod.async-err/index.js:12:5)'
    expect(attributeErrorToMod({ error: errWithStack })?.modId).toBe('mod.async-err')

    window.dispatchEvent(
      new ErrorEvent('error', {
        error: errWithStack,
        filename: 'https://syntax.test/ext/mod.async-err/index.js',
        message: 'click handler boom',
      }),
    )

    expect(getModSystemSnapshot().disabledModIds).toContain('mod.async-err')
    expect(
      getLogEntries().some(
        e =>
          e.scope === 'mods' &&
          e.event === 'mod.runtime_error' &&
          e.details?.modId === 'mod.async-err',
      ),
    ).toBe(true)

    const rejErr = new Error('unhandled promise boom')
    rejErr.stack = 'Error: unhandled promise boom\n    at /ext/mod.reject-err/worker.js:8:1'
    const rejEvent = new Event('unhandledrejection') as PromiseRejectionEvent
    Object.defineProperty(rejEvent, 'reason', { value: rejErr })
    window.dispatchEvent(rejEvent)

    expect(getModSystemSnapshot().disabledModIds).toContain('mod.reject-err')
    expect(
      getLogEntries().some(
        e =>
          e.scope === 'mods' &&
          e.event === 'mod.runtime_error' &&
          e.details?.modId === 'mod.reject-err',
      ),
    ).toBe(true)
  })
})

describe('Boot mark in-flight stack and 3-second stability heartbeat', () => {
  it('keeps an outer mod on the in-flight stack when a nested child mod finishes first', () => {
    const outerFrame = pushModInflight('mod.outer', 'Outer Wrapper', '0.1.0', 'library.grid@1')
    const innerFrame = pushModInflight('mod.inner', 'Inner Cover', '0.1.0', 'library.card.cover@1')

    expect(getInflightModStack().map(f => f.modId)).toEqual(['mod.outer', 'mod.inner'])

    // Child finishes first (React bottom-up useEffect order)
    popModInflight(innerFrame)
    expect(getInflightModStack().map(f => f.modId)).toEqual(['mod.outer'])

    // Outer frame is still persisted in localStorage, so if outer's effect freezes, next boot catches Outer Wrapper
    const stored = JSON.parse(localStorage.getItem(MOD_INFLIGHT_STORAGE_KEY) || '{}')
    expect(stored.inflight.map((f: { modId: string }) => f.modId)).toEqual(['mod.outer'])

    // Simulate next load after freeze
    initPartsBootGuard({ search: '', hash: '' })
    expect(getModSystemSnapshot().disabledModIds).toContain('mod.outer')
    expect(getModSystemSnapshot().disabledModIds).not.toContain('mod.inner')
    expect(localStorage.getItem(MOD_QUARANTINE_STORAGE_KEY)).toContain('mod.outer')

    // Clean up reference
    popModInflight(outerFrame)
  })

  it('catches post-mount timer loops via the 3-second stability heartbeat and clears cleanly after 3 seconds', () => {
    vi.useFakeTimers()
    expect(STABILITY_HEARTBEAT_MS).toBe(3000)

    const frame = pushModInflight('mod.timer-loop', 'Timer Loop Mod', '0.1.0', 'library.before-grid@1')
    // Render + useEffect complete cleanly
    popModInflight(frame)
    expect(getInflightModStack()).toEqual([])

    // Before 3 seconds elapse, pendingStability is still armed in localStorage
    vi.advanceTimersByTime(1500)
    const midWindow = JSON.parse(localStorage.getItem(MOD_INFLIGHT_STORAGE_KEY) || '{}')
    expect(midWindow.pendingStability.map((r: { modId: string }) => r.modId)).toEqual([
      'mod.timer-loop',
    ])

    // Simulate reload while frozen inside the 3-second window -> quarantined!
    initPartsBootGuard({ search: '', hash: '' })
    expect(getModSystemSnapshot().disabledModIds).toContain('mod.timer-loop')
    expect(getModSystemSnapshot().faults[0]?.message).toContain('Timer Loop Mod froze the page')
    expect(
      getLogEntries().some(
        e =>
          e.scope === 'mods' &&
          e.event === 'mod.hang_recovered' &&
          e.details?.cause === 'stability_heartbeat_missed',
      ),
    ).toBe(true)

    // Re-enable clears quarantine
    reenableMod('mod.timer-loop')
    expect(localStorage.getItem(MOD_QUARANTINE_STORAGE_KEY)).toBeNull()

    // Quarantine stays intact if a mod is unregistered and re-registered (e.g. StrictMode remount)
    const qFrame = pushModInflight('mod.remount-loop', 'Remount Loop Mod', '0.1.0', 'home.after-lead@1')
    popModInflight(qFrame)
    initPartsBootGuard({ search: '', hash: '' })
    const modDef = defineMod({
      id: 'mod.remount-loop',
      name: 'Remount Loop Mod',
      contributions: [add('home.after-lead@1', () => <span>Should stay off</span>)],
    })
    const unregisterFirst = registerMod(modDef)
    unregisterFirst()
    registerMod(modDef)
    expect(getModSystemSnapshot().disabledModIds).toContain('mod.remount-loop')
    expect(getResolvedSlot('home.after-lead@1').items.length).toBe(0)
    reenableMod('mod.remount-loop')

    // Now simulate a healthy mod that stays responsive past 3 seconds
    setStabilityHeartbeatMsForTest(3000)
    const healthyFrame = pushModInflight('mod.healthy', 'Healthy Mod', '0.1.0', 'home.islands@1')
    popModInflight(healthyFrame)
    expect(localStorage.getItem(MOD_INFLIGHT_STORAGE_KEY)).not.toBeNull()

    vi.advanceTimersByTime(3000)
    expect(localStorage.getItem(MOD_INFLIGHT_STORAGE_KEY)).toBeNull()
  })

  it('clears pending stability on clean pagehide so quick normal reloads do not false-quarantine', () => {
    initPartsBootGuard({ search: '', hash: '' })
    const frame = pushModInflight('mod.fast-reload', 'Fast Reload Mod', '0.1.0', 'home.islands@1')
    popModInflight(frame)
    expect(localStorage.getItem(MOD_INFLIGHT_STORAGE_KEY)).not.toBeNull()

    window.dispatchEvent(new Event('pagehide'))
    expect(localStorage.getItem(MOD_INFLIGHT_STORAGE_KEY)).toBeNull()
  })
})

describe('Safe mode from both URL forms, sessionStorage latch, and visible exit', () => {
  it('recognizes both ?safe=1 and #/?safe URL forms and ignores ?safe=0', () => {
    expect(isSafeModeUrl('?safe=1', '')).toBe(true)
    expect(isSafeModeUrl('?safe', '')).toBe(true)
    expect(isSafeModeUrl('', '#/?safe')).toBe(true)
    expect(isSafeModeUrl('', '#/library?safe=1')).toBe(true)
    expect(isSafeModeUrl('?safe=0', '')).toBe(false)
    expect(isSafeModeUrl('', '#/?safe=false')).toBe(false)
  })

  it('latches safe mode in sessionStorage for the tab and provides a visible way out', () => {
    registerMod(demoHomeIslandMod)

    // Boot via hash form #/?safe
    initPartsBootGuard({ search: '', hash: '#/?safe' })
    expect(getModSystemSnapshot().safeMode).toBe(true)
    expect(sessionStorage.getItem(MOD_SAFE_MODE_STORAGE_KEY)).toBe('1')
    expect(getResolvedSlot('home.islands@1').items.length).toBe(0)

    // Subsequent boot without safe param still stays latched in this tab
    initPartsBootGuard({ search: '', hash: '#/library' })
    expect(getModSystemSnapshot().safeMode).toBe(true)

    render(
      <>
        <ModStatusBar />
        <Slot
          id="home.islands@1"
          model={{
            courseCount: 2,
            inProgressCount: 1,
            signedIn: false,
            firstName: null,
            offline: false,
            isLoading: false,
            onNavigate: vi.fn(),
          }}
        />
      </>,
    )

    expect(screen.getByTestId('mod-safe-mode-notice')).toBeTruthy()
    expect(screen.queryByTestId('demo-home-island')).toBeNull()

    // Visible way out exits safe mode, clears sessionStorage, and restores mods
    fireEvent.click(screen.getByTestId('mod-exit-safe-mode'))
    expect(getModSystemSnapshot().safeMode).toBe(false)
    expect(sessionStorage.getItem(MOD_SAFE_MODE_STORAGE_KEY)).toBeNull()
    expect(screen.getByTestId('demo-home-island')).toBeTruthy()

    exitSafeMode()
  })
})

describe('DOM isolation ([data-extension]), host styled pieces, Portal, and demo mods', () => {
  it('wraps every mod root in data-extension and preserves data-extension inside host Portal', () => {
    registerMod(
      defineMod({
        id: 'mod.portal-demo',
        name: 'Portal Demo',
        contributions: [
          add('home.end@1', () => (
            <div data-testid="portal-mod-inline">
              <span>Inline</span>
              <Portal data-testid="portal-mod-overlay">
                <div role="dialog" aria-label="Mod dialog">
                  Inside portal
                </div>
              </Portal>
            </div>
          )),
        ],
      }),
    )

    render(<Slot id="home.end@1" model={{}} />)

    const inlineRoot = screen.getByTestId('portal-mod-inline').closest('[data-extension]')
    expect(inlineRoot?.getAttribute('data-extension')).toBe('mod.portal-demo')

    const portalRoot = screen.getByTestId('portal-mod-overlay')
    expect(portalRoot.getAttribute('data-extension')).toBe('mod.portal-demo')
    expect(portalRoot.getAttribute('data-extension-portal')).toBe('true')
    expect(portalRoot.parentElement).toBe(document.body)
  })

  it('renders host styled pieces CoverFrame, Badge, and IslandCard with token classes', () => {
    render(
      <div>
        <CoverFrame hue="blue" data-testid="ui-cover">
          Cover
        </CoverFrame>
        <Badge tone="accent" data-testid="ui-badge">
          New
        </Badge>
        <IslandCard
          title="Focus"
          subtitle="Today"
          badge={<Badge tone="subtle">1</Badge>}
          data-testid="ui-island"
        >
          Body
        </IslandCard>
      </div>,
    )

    expect(screen.getByTestId('ui-cover').className).toContain('sx-lib-cover')
    expect(screen.getByTestId('ui-cover').className).toContain('sx-mod-cover-frame')
    expect(screen.getByTestId('ui-badge').className).toContain('sx-mod-badge')
    expect(screen.getByTestId('ui-island').className).toContain('sx-mod-island-card')
  })

  it('gates dev-only demo mods to dev, beta, and local builds and keeps them off on stable', () => {
    expect(isDemoModsAllowed('dev')).toBe(true)
    expect(isDemoModsAllowed('beta')).toBe(true)
    expect(isDemoModsAllowed('local')).toBe(true)
    expect(isDemoModsAllowed('stable')).toBe(false)

    expect(parseDemoModKeys('?mods=demo')).toEqual(['island', 'wrapper'])
    expect(parseDemoModKeys('', '#/?mods=demo,crash')).toEqual(['island', 'wrapper', 'crash'])

    // Stable must be a no-op
    const stableCleanup = installDevDemoMods('stable', { search: '?mods=demo,crash' })
    expect(getResolvedSlot('home.islands@1').items.length).toBe(0)
    expect(getResolvedPart('library.grid@1').wrappers.length).toBe(0)
    stableCleanup()

    // Dev loads demo island + wrapper
    const devCleanup = installDevDemoMods('dev', { search: '?mods=demo' })
    expect(getResolvedSlot('home.islands@1').items.map(i => i.modId)).toEqual(['demo.home-island'])
    expect(getResolvedPart('library.grid@1').wrappers.map(w => w.modId)).toEqual([
      'demo.library-wrapper',
    ])
    devCleanup()
  })

  it('renders Home with inline core layout plus an added demo island in home.islands@1', () => {
    registerMod(demoHomeIslandMod)
    registerMod(demoLibraryWrapperMod)

    const { hook } = memoryLocation({ path: '/' })
    render(<SiteApp channelOverride="dev" routerHook={hook} samplesOverride={true} />)

    expect(screen.getByTestId('page-home')).toBeTruthy()
    expect(screen.getByTestId('home-greeting')).toBeTruthy()
    expect(screen.getByTestId('demo-home-island')).toBeTruthy()
    const modRoot = screen.getByTestId('demo-home-island').closest('[data-extension]')
    expect(modRoot?.getAttribute('data-extension')).toBe('demo.home-island')
  })
})
