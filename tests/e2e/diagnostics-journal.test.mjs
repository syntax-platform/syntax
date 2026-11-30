import assert from 'node:assert/strict'
import { test } from 'node:test'
import { startE2EHarness } from './harness.mjs'

// The boot journal must survive a page that dies without closing cleanly, and the next start
// must find it. Two deaths in a row with nobody to blame enter Safe Mode. A page that is still
// open in another tab is never counted as dead.

// Stops the diagnostics pagehide and visibilitychange handlers, so closing the page looks like a
// kill to the journal: a killed page writes neither "closed" nor "hidden".
const NO_CLEAN_CLOSE = `
  window.addEventListener('pagehide', event => event.stopImmediatePropagation(), true)
  document.addEventListener('visibilitychange', event => event.stopImmediatePropagation(), true)
`

const TIMEOUT_MS = 30_000

async function withTimeout(description, operation) {
  let timeout
  try {
    return await Promise.race([
      operation,
      new Promise((_, reject) => {
        timeout = setTimeout(() => reject(new Error(`Timed out ${description}`)), TIMEOUT_MS)
      }),
    ])
  } finally {
    clearTimeout(timeout)
  }
}

async function settledSnapshot(page) {
  await page.waitForFunction(() => {
    const s = window.__syntax?.diagnostics()
    return s && s.startDecision && s.journal.current.phase === 'ready'
  }, null, { timeout: TIMEOUT_MS })
  return page.evaluate(() => window.__syntax.diagnostics())
}

test('the boot journal survives pages that die and drives the next start', async t => {
  const harness = await startE2EHarness()
  t.after(() => harness.close())
  const context = await harness.browser.newContext()
  t.after(() => context.close().catch(() => {}))
  const open = async ({ kill } = {}) => {
    const page = await context.newPage()
    if (kill) await page.addInitScript(NO_CLEAN_CLOSE)
    await page.goto(harness.appBase, { waitUntil: 'load' })
    return { page, snapshot: await settledSnapshot(page) }
  }

  await t.test('a clean start and close leaves nothing to report', async () => {
    const first = await open()
    assert.equal(first.snapshot.locks, 'held')
    assert.equal(first.snapshot.journal.durable, true)
    assert.equal(first.snapshot.startDecision.mode, 'normal')
    await first.page.close()
  })

  await t.test('a page that dies is found by the next start', async () => {
    const dying = await open({ kill: true })
    const deadId = dying.snapshot.session
    await dying.page.close({ runBeforeUnload: false })
    // This page dies too, for the Safe Mode step below.
    const next = await open({ kill: true })
    const dead = next.snapshot.journal.previous.find(s => s.id === deadId)
    assert.ok(dead, 'the dead session is still in the journal')
    assert.equal(dead.phase, 'ready', 'it never wrote closed')
    assert.equal(next.snapshot.startDecision.failedStarts, 1)
    assert.equal(next.snapshot.startDecision.mode, 'normal')
    assert.ok(next.snapshot.events.some(e => e.event === 'boot.previous-start.found' && e.code === 'BOOT_PREVIOUS_START_DIED'))
    await next.page.close({ runBeforeUnload: false })
  })

  await t.test('another death in a row enters Safe Mode', async () => {
    // The previous step's last page closed without a clean close too, so this is the second death.
    const next = await open()
    assert.equal(next.snapshot.startDecision.failedStarts, 2)
    assert.equal(next.snapshot.startDecision.mode, 'safe')
    assert.equal(next.snapshot.startDecision.reason, 'unattributed')
    assert.equal(next.snapshot.journal.current.mode, 'safe')
    assert.ok(next.snapshot.events.some(e => e.event === 'safe-mode.entered' && e.level === 'fatal'))
    await next.page.close()
    const later = await open()
    assert.equal(later.snapshot.startDecision.mode, 'safe', 'Safe Mode lasts until the person leaves it')
    await later.page.close()
  })
})

test('a page still open in another tab is not counted as dead', async t => {
  const harness = await startE2EHarness()
  t.after(() => harness.close())
  const context = await harness.browser.newContext()
  t.after(() => context.close().catch(() => {}))
  const stillOpen = await context.newPage()
  await stillOpen.addInitScript(NO_CLEAN_CLOSE)
  await stillOpen.goto(harness.appBase, { waitUntil: 'load' })
  const openSnapshot = await settledSnapshot(stillOpen)
  const other = await context.newPage()
  await other.goto(harness.appBase, { waitUntil: 'load' })
  const snapshot = await settledSnapshot(other)
  assert.ok(snapshot.journal.previous.some(s => s.id === openSnapshot.session && s.phase !== 'closed'), 'the open tab has not finished')
  assert.equal(snapshot.startDecision.failedStarts, 0, 'its lock is held, so it is another tab, not a dead start')
  assert.equal(snapshot.startDecision.mode, 'normal')
})

test('the boot journal records a renderer crash', {
  skip: process.env.SYNTAX_E2E_ENGINE === 'firefox' && 'Playwright has no renderer crash API for Firefox',
}, async t => {
  const startup = startE2EHarness()
  t.after(() => withTimeout('closing the browser and test servers', startup.then(harness => harness.close(), () => {})))
  const { browser, appBase } = await withTimeout('starting the browser and test servers', startup)
  const context = await withTimeout('creating the browser context', browser.newContext())

  const open = async () => {
    const page = await withTimeout('opening a tab', context.newPage())
    await page.goto(appBase, { waitUntil: 'load', timeout: TIMEOUT_MS })
    const snapshot = await withTimeout('waiting for the boot journal to reach ready', settledSnapshot(page))
    return { page, snapshot }
  }

  const first = await open()
  assert.equal(first.snapshot.locks, 'held')
  const session = await withTimeout('attaching to the renderer', context.newCDPSession(first.page))
  const crashed = first.page.waitForEvent('crash', { timeout: TIMEOUT_MS })
  // Chromium signals the crash before the command settles. Closing the browser also closes this session.
  void session.send('Page.crash').catch(() => {})
  await crashed

  const { snapshot } = await open()
  const dead = snapshot.journal.previous.find(entry => entry.id === first.snapshot.session)
  assert.ok(dead, 'the crashed session is still in the journal')
  assert.notEqual(dead.phase, 'closed', 'the crashed session never wrote closed')
  assert.equal(snapshot.startDecision.failedStarts, 1)
  assert.equal(snapshot.startDecision.mode, 'normal')
})


test('startup still honors Safe Mode after an asynchronous lock query changes the URL', async t => {
  const harness = await startE2EHarness()
  t.after(() => harness.close())
  const page = await harness.browser.newPage()
  await page.addInitScript(() => {
    const query = navigator.locks.query.bind(navigator.locks)
    navigator.locks.query = async () => {
      const state = await query()
      history.replaceState(null, '', location.pathname + location.hash)
      return state
    }
  })
  await page.goto(harness.appBase + '?safeMode=1#/library')
  assert.equal((await settledSnapshot(page)).startDecision.mode, 'safe')
})

test('a session published after the lock snapshot is outside the startup decision', async t => {
  const harness = await startE2EHarness()
  t.after(() => harness.close())
  const page = await harness.browser.newPage()
  await page.addInitScript(() => {
    const query = navigator.locks.query.bind(navigator.locks)
    navigator.locks.query = async () => {
      const state = await query()
      const key = Object.keys(localStorage).find(key => key.includes('syntax.boot.v1:'))
      const current = JSON.parse(localStorage[key])
      localStorage[key.replace(current.id, 's_late')] = JSON.stringify({ ...current, id: 's_late' })
      return state
    }
  })
  await page.goto(harness.appBase)
  const snapshot = await settledSnapshot(page)
  assert.ok(snapshot.journal.previous.some(entry => entry.id === 's_late'))
  assert.equal(snapshot.startDecision.failedStarts, 0)
})

for (const safe of [false, true]) {
  test(`automatic recovery opens the static page and can start ${safe ? 'in Safe Mode' : 'normally'}`, async t => {
    const harness = await startE2EHarness()
    t.after(() => harness.close())
    const context = await harness.browser.newContext()
    const dead = await context.newPage()
    await dead.addInitScript(NO_CLEAN_CLOSE)
    await dead.goto(harness.appBase + '?safeMode=1#/library')
    assert.equal((await settledSnapshot(dead)).startDecision.mode, 'safe')
    await dead.close()
    const page = await context.newPage()
    await page.goto(harness.appBase + '#/library')
    await page.getByRole('heading', { name: 'Syntax recovery' }).waitFor({ timeout: 8000 })
    assert.equal(await page.evaluate(() => window.__syntax.diagnostics().startDecision.mode), 'recovery')
    await page.getByRole('button', { name: safe ? 'Start in Safe Mode' : 'Start normally' }).click()
    const snapshot = await settledSnapshot(page)
    assert.equal(snapshot.startDecision.mode, safe ? 'safe' : 'normal')
  })
}

test('a root shell crash after the readiness frame is scheduled never reaches ready', async t => {
  const harness = await startE2EHarness()
  t.after(() => harness.close())
  const page = await harness.browser.newPage()
  await page.addInitScript(() => {
    const frame = window.requestAnimationFrame
    window.requestAnimationFrame = function (callback) {
      if (String(callback).includes('diagnostics.markReady()')) {
        window.__crashRoot = true
        window.dispatchEvent(new Event('syntax:test-crash-root'))
      }
      return frame.call(window, callback)
    }
  })
  await page.route('**/src/shell/AppShell.tsx', async route => {
    const response = await route.fetch()
    const body = (await response.text()).replace('const isDev = isDevEnvironment();', `const [, setCrash] = useState(false);
        useEffect(() => {
          const crash = () => setCrash(true);
          window.addEventListener('syntax:test-crash-root', crash);
          if (window.__crashRoot) crash();
          return () => window.removeEventListener('syntax:test-crash-root', crash);
        }, []);
        if (window.__crashRoot) throw new Error('Shell crash fixture');
        const isDev = isDevEnvironment();`)
    await route.fulfill({ response, body })
  })
  await page.goto(harness.appBase)
  await page.getByRole('heading', { name: 'Something broke inside this view' }).waitFor({ timeout: 8000 })
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))))
  assert.equal(await page.evaluate(() => window.__syntax.diagnostics().journal.current.phase), 'booting')
})
