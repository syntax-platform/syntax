// Checks the States panel inside the Agentation toolbar, in Chromium and Firefox.
// Every state is pressed twice in a shuffled order; each press must land on the right screen,
// from whatever state came before, with no page errors. Saved states are saved, loaded and
// deleted, and a state is switched while the Accolades sheet is open.
//
//   node scripts/verify-dev-states.mjs                  starts a Dev server on port 5190
//   BASE_URL=<preview url> node scripts/verify-dev-states.mjs
//   BROWSERS=chromium VIEWPORTS=390x844 SEED=7 ROUNDS=1 node scripts/verify-dev-states.mjs
import { spawn } from 'node:child_process'
import path from 'node:path'
import { chromium, firefox } from 'playwright-core'

const ENGINES = { chromium, firefox }
const BROWSERS = (process.env.BROWSERS || 'chromium,firefox').split(',').map(s => s.trim()).filter(Boolean)
const VIEWPORTS = (process.env.VIEWPORTS || '1440x900').split(',').map(v => {
  const [width, height] = v.split('x').map(Number)
  return { width, height }
})
const ROUNDS = Number(process.env.ROUNDS || 2)
// School and classes are put away unless the server was started with VITE_SYNTAX_SCHOOL=1 (DECISIONS N87).
const SCHOOL = process.env.VITE_SYNTAX_SCHOOL === '1'
const SCHOOL_STATES = new Set(['onboarding-class-link', 'onboarding-school', 'onboarding-expired', 'onboarding-step-school-search', 'onboarding-step-circle-join', 'onboarding-step-grade', 'onboarding-step-classes', 'with-my-school', 'class-stream', 'class-classwork', 'settings-classes'])
const SEED = Number(process.env.SEED || Date.now() % 100000)

const welcome = tab => async page => {
  await page.waitForSelector('[data-testid="welcome-not-available"], [data-testid="welcome-tabs"]', { timeout: 20000 })
  if (await page.locator('[data-testid="desktop-bar"]').count()) throw new Error('the site is showing, not the sign-in screen')
  const kept = await page.evaluate(() => sessionStorage.getItem('syntax.welcome.tab.v1'))
  if (tab && kept !== tab) throw new Error(`welcome tab is ${kept}, wanted ${tab}`)
  const tabs = page.locator('[data-testid="welcome-tabs"] [aria-pressed="true"]')
  if (tab && (await tabs.count())) {
    const text = (await tabs.first().textContent())?.trim()
    const want = tab === 'sign-up' ? 'Sign Up' : 'Sign In'
    if (text !== want) throw new Error(`welcome shows ${text}, wanted ${want}`)
  }
}
const visible = (...selectors) => async page => {
  for (const selector of selectors) await page.locator(selector).first().waitFor({ state: 'visible', timeout: 20000 })
}
const onboarding = (pathName, stepTestId) => async page => {
  await visible(`[data-testid="v3-onboarding"][data-path="${pathName}"]`, `[data-testid="${stepTestId}"]`)(page)
}
const step = stepTestId => onboarding('general', stepTestId)
const homeWithLessons = async page => {
  await visible('[data-testid="page-home"]')(page)
  if (await page.locator('[data-testid="home-first-step"]').count()) throw new Error('home shows the first step')
}
const settings = section => visible(`[data-testid="page-settings"][data-section="${section}"]`)

const STATES = {
  'signed-out': welcome('sign-in'),
  'sign-up': welcome('sign-up'),
  'onboarding-general': onboarding('general', 'onboarding-scene-0'),
  'onboarding-class-link': onboarding('class-link', 'onboarding-invitation'),
  'onboarding-school': onboarding('school', 'onboarding-invitation'),
  'onboarding-friend': onboarding('friend', 'onboarding-friend-start'),
  'onboarding-expired': onboarding('expired', 'onboarding-expired'),
  'onboarding-step-welcome': step('onboarding-welcome'),
  'onboarding-step-school-search': step('onboarding-school-search'),
  'onboarding-step-circle-join': step('onboarding-circle-join'),
  'onboarding-step-grade': step('onboarding-grade'),
  'onboarding-step-classes': step('onboarding-classes'),
  'onboarding-step-starters': step('onboarding-starters'),
  'onboarding-step-all-set': step('onboarding-all-set'),
  'new-account-empty': visible('[data-testid="page-home"]', SCHOOL ? '[data-testid="home-first-step"]' : '[data-testid="home-pick"]'),
  'first-visit-home': visible('[data-testid="page-home"]', SCHOOL ? '[data-testid="home-your-classes"]' : '[data-testid="home-pick"]'),
  'home-with-lessons': homeWithLessons,
  'with-my-school': visible('[data-testid="page-class"]'),
  'installed-lessons': visible('[data-testid="page-library"][data-place="installed"]', '[data-testid="library-installed-list"]'),
  'installed-empty': visible('[data-testid="page-library"][data-place="installed"]', '[data-testid="library-empty"]'),
  'on-my-own': visible('[data-testid="page-library"][data-place="library"]'),
  'class-stream': visible('[data-testid="page-class"]', '[data-testid="class-stream"]'),
  'class-classwork': visible('[data-testid="page-class"]', '[data-testid="class-classwork"]'),
  'settings-general': settings('general'),
  'settings-classes': settings('classes'),
  'settings-courses': settings('courses'),
  'accolades-open': visible('[data-testid="accolades-sheet"]'),
  'reset-everything': welcome(null),
}

function shuffled(list, seed) {
  const out = [...list]
  let s = seed || 1
  const rand = () => ((s = (s * 1103515245 + 12345) % 2147483648) / 2147483648)
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rand() * (i + 1))
    ;[out[i], out[j]] = [out[j], out[i]]
  }
  return out
}

async function openStates(page) {
  const panel = page.locator('[data-testid="dev-states-panel"]')
  if (await panel.isVisible()) return panel
  const statesButton = page.locator('[data-testid="agentation-states-button"]')
  await page.locator('agentation-toolbar button[aria-label="Start feedback mode"], [data-testid="agentation-states-button"]').first().waitFor({ state: 'attached', timeout: 30000 })
  const rowOpen = await page.evaluate(() => {
    const shadow = document.querySelector('agentation-toolbar')?.shadowRoot
    const row = shadow?.querySelector('button[aria-label="Settings"]')?.parentElement?.parentElement
    return Boolean(row && row.getAttribute('aria-hidden') !== 'true')
  })
  if (!rowOpen) await page.locator('agentation-toolbar button[aria-label="Start feedback mode"]').click()
  await statesButton.waitFor({ state: 'visible', timeout: 10000 })
  await statesButton.click()
  await panel.waitFor({ state: 'visible', timeout: 10000 })
  return panel
}

async function pressAndWait(page, testId) {
  await openStates(page)
  const nav = page.waitForEvent('load', { timeout: 30000 })
  await page.locator(`[data-testid="${testId}"]`).click()
  await nav
}

const RESIZES = [
  { width: 1440, height: 900 },
  { width: 1024, height: 768 },
  { width: 390, height: 844 },
  { width: 340, height: 700 },
  { width: 1440, height: 900 },
]

/** Where the toolbar, its button row and the panel are, measured in the page. */
function measure(page) {
  return page.evaluate(() => {
    const shadow = document.querySelector('agentation-toolbar')?.shadowRoot
    const bar = shadow?.querySelector('[data-agentation-toolbar] > [class*="toolbarContainer___"]')
    const row = shadow?.querySelector('button[aria-label="Settings"]')?.parentElement?.parentElement
    const panel = document.querySelector('[data-testid="dev-states-panel"]')
    const box = el => {
      if (!el) return null
      const r = el.getBoundingClientRect()
      return { left: r.left, top: r.top, right: innerWidth - r.right, bottom: innerHeight - r.bottom, width: r.width }
    }
    return {
      bar: box(bar),
      panel: box(panel),
      expanded: Boolean(bar && /expanded___/.test(bar.className)),
      rowOverflow: row ? row.scrollWidth - row.clientWidth : 0,
      moreRight: Boolean(shadow?.host.hasAttribute('data-sx-more-right')),
      bottomBar: Boolean(document.querySelector('[data-testid="phone-bottom-bar"]')),
    }
  })
}

/**
 * Resizes between desk and phone sizes with the toolbar closed, open, and open with the
 * States panel, then again after dragging it away. Each time the toolbar must sit in its
 * corner (20px from the right; 20px from the bottom, or 96px above a phone bottom bar), every
 * button must fit or scroll with an arrow, and the panel must stay on screen above it.
 */
async function checkCorner(page, where) {
  let checks = 0
  await pressAndWait(page, 'dev-state-home-with-lessons')
  await homeWithLessons(page)
  await page.keyboard.press('Escape')
  const toggle = page.locator('agentation-toolbar button[aria-label="Start feedback mode"]')
  const settle = () => page.waitForTimeout(700)
  // The toolbar arrives at the first calm moment after load and grows in.
  await toggle.waitFor({ timeout: 30000 })
  await page.waitForTimeout(1200)
  const assertCorner = async (mode, size) => {
    const m = await measure(page)
    const label = `${where}: ${mode} at ${size.width}x${size.height}`
    if (!m.bar) throw new Error(`${label}: no toolbar`)
    const wantBottom = size.width <= 768 && m.bottomBar ? 96 : 20
    if (Math.abs(m.bar.right - 20) > 1.5 || Math.abs(m.bar.bottom - wantBottom) > 1.5) {
      throw new Error(`${label}: toolbar is ${Math.round(m.bar.right)}px from the right and ${Math.round(m.bar.bottom)}px from the bottom, not in its corner`)
    }
    if (m.bar.left < 0) throw new Error(`${label}: toolbar runs off the left edge`)
    if (m.expanded && m.rowOverflow > 1 && !m.moreRight) {
      // At the far end the right arrow hides; the row starts at its beginning after a resize.
      throw new Error(`${label}: buttons do not fit and there is no arrow to reach them`)
    }
    if (mode === 'panel') {
      if (!m.panel) throw new Error(`${label}: the panel closed`)
      if (m.panel.top < 0 || m.panel.left < 0 || m.panel.bottom < m.bar.bottom) {
        throw new Error(`${label}: the panel is off screen or over the toolbar`)
      }
    }
    checks += 1
  }
  for (const mode of ['collapsed', 'expanded', 'panel']) {
    if (mode === 'expanded') await toggle.click()
    if (mode === 'panel') await openStates(page)
    for (const size of RESIZES) {
      await page.setViewportSize(size)
      await settle()
      await assertCorner(mode, size)
    }
  }
  await page.keyboard.press('Escape')
  // Close the toolbar, drag it away, and resize: it must come back to its corner.
  if ((await measure(page)).expanded) await page.locator('agentation-toolbar [class*="toggleWrapper___"] > button').click()
  await settle()
  const start = await page.locator('agentation-toolbar [data-agentation-toolbar] > div').first().boundingBox()
  await page.mouse.move(start.x + start.width / 2, start.y + start.height / 2)
  await page.mouse.down()
  await page.mouse.move(start.x - 300, start.y - 250, { steps: 12 })
  await page.mouse.up()
  await settle()
  const dragged = await measure(page)
  if (Math.abs(dragged.bar.right - 20) < 2) throw new Error(`${where}: the drag did not move the toolbar, so the check proves nothing`)
  for (const size of RESIZES.slice(1)) {
    await page.setViewportSize(size)
    await settle()
    await assertCorner('after a drag', size)
  }
  return checks
}

async function run(engineName, viewport) {
  const browser = await ENGINES[engineName].launch()
  const context = await browser.newContext({ viewport })
  const page = await context.newPage()
  const errors = []
  page.on('pageerror', err => errors.push(err.message))
  if (process.env.DEBUG) {
    await page.addInitScript(() => document.addEventListener('click', e => console.log('CLICK', e.composedPath()[0]?.closest?.('[data-testid]')?.dataset.testid), true))
    page.on('console', m => { if (/CLICK|switched/.test(m.text())) console.log(m.text().slice(0, 120)) })
  }
  const where = `${engineName} ${viewport.width}x${viewport.height}`
  let checks = 0
  try {
    await page.goto(BASE_URL)
    const order = shuffled(Array.from({ length: ROUNDS }, () => Object.keys(STATES).filter(id => SCHOOL || !SCHOOL_STATES.has(id))).flat(), SEED)
    // A switch made while a sheet covers the page.
    order.unshift('accolades-open', 'home-with-lessons')
    const done = []
    for (const id of order) {
      const testId = id === 'reset-everything' ? 'dev-state-reset-everything' : `dev-state-${id}`
      await pressAndWait(page, testId)
      try {
        await STATES[id](page)
      } catch (err) {
        const seen = await page.evaluate(() => [...document.querySelectorAll('[data-testid]')].map(e => e.getAttribute('data-testid')).filter(t => /^(page-|onboarding-|v3-|welcome|home-|accolades|class-|library-)/.test(t)).slice(0, 12).join(','))
        throw new Error(`${where}: ${id} (after ${done.at(-1) ?? 'start'}) did not show its screen: ${err.message.split('\n')[0]} | seen: ${seen} | ${await page.evaluate(() => location.hash)}`)
      }
      checks += 1
      done.push(id)
    }

    // Saved states: save Settings > Courses, go elsewhere, load it, then delete it.
    await pressAndWait(page, 'dev-state-settings-courses')
    await settings('courses')(page)
    const panel = await openStates(page)
    await panel.locator('[data-testid="dev-states-custom-input"]').fill('My Courses View')
    await panel.locator('[data-testid="dev-states-save-current"]').click()
    const load = panel.locator('[data-testid^="dev-custom-load-"]', { hasText: 'My Courses View' })
    await load.waitFor()
    await pressAndWait(page, 'dev-state-on-my-own')
    await STATES['on-my-own'](page)
    await openStates(page)
    const nav = page.waitForEvent('load', { timeout: 30000 })
    await page.locator('[data-testid^="dev-custom-load-"]', { hasText: 'My Courses View' }).click()
    await nav
    await settings('courses')(page)
    const mode = await page.evaluate(() => JSON.parse(localStorage.getItem('syntax.v3.student.v1') || '{}').mode ?? null)
    if (mode !== null && mode !== 'school') throw new Error(`${where}: loaded saved state has mode ${mode}`)
    await openStates(page)
    await page.locator('[data-testid^="dev-custom-delete-"]').first().click()
    await page.locator('[data-testid="dev-states-custom-empty"]').waitFor()
    checks += 1

    // Closed, the panel is gone and nothing of it covers the page.
    await page.keyboard.press('Escape')
    if (await page.locator('[data-testid="dev-states-panel"]').count()) throw new Error(`${where}: panel stayed after Escape`)
    if (await page.locator('[data-testid="dev-states-trigger"]').count()) throw new Error(`${where}: the old States pill is back`)

    checks += await checkCorner(page, where)

    if (errors.length) throw new Error(`${where}: ${errors.length} page errors: ${errors.slice(0, 3).join(' | ')}`)
    console.log(`PASS ${where}: ${checks} checks, 0 page errors (seed ${SEED})`)
  } finally {
    await browser.close()
  }
}

async function startVite(port) {
  const viteBin = path.resolve(process.cwd(), 'node_modules/vite/bin/vite.js')
  const child = spawn(process.execPath, [viteBin, '--port', String(port), '--strictPort', '--host', '127.0.0.1'], {
    env: { ...process.env, VITE_SYNTAX_CHANNEL: 'dev' },
    stdio: 'ignore',
  })
  const url = `http://127.0.0.1:${port}/`
  const started = Date.now()
  for (;;) {
    try {
      if ((await fetch(url)).ok) break
    } catch {
      // not up yet
    }
    if (Date.now() - started > 30000) throw new Error('Dev server did not start')
    await new Promise(r => setTimeout(r, 300))
  }
  return { url, stop: () => child.kill() }
}

let BASE_URL = process.env.BASE_URL
let server = null
if (!BASE_URL) {
  server = await startVite(5190)
  BASE_URL = server.url
}
let failed = false
try {
  for (const engineName of BROWSERS) {
    for (const viewport of VIEWPORTS) {
      try {
        await run(engineName, viewport)
      } catch (err) {
        failed = true
        console.error(`FAIL ${err.message}`)
      }
    }
  }
} finally {
  server?.stop()
}
process.exit(failed ? 1 : 0)
