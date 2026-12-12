// Run from the repository root after a Dev build in .after. Only loopback traffic.
import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { dirname, join } from 'node:path'
import { serve } from '@hono/node-server'
import { serveStatic } from '@hono/node-server/serve-static'
import { chromium, firefox } from 'playwright-core'
import { build } from 'vite'
import { createApp } from '../src/app.ts'
import { openDb } from '../src/db/index.ts'

const origin = 'http://127.0.0.1:18149'
process.env.SYNTAX_REPORT_ORIGIN = process.env.SYNTAX_SERVER_URL = origin
process.env.SYNTAX_REPORT_READ_KEY = randomBytes(32).toString('hex')
process.env.SYNTAX_LOG_QUIET = '1'
const { db, close } = await openDb()
const app = createApp(db, { origins: [origin] }, { server: origin, site: origin })
const fixture = await build({ configFile: false, logLevel: 'error',
  define: { 'import.meta.env.VITE_SYNTAX_SERVER_URL': '""' },
  build: { write: false, rollupOptions: { output: { inlineDynamicImports: true } },
    lib: { entry: 'src/site/core/dev/reports/record.ts', formats: ['es'] } } })
app.get('/fixture.js', c => c.body(fixture[0].output[0].code, 200, { 'Content-Type': 'text/javascript' }))
app.get('/fixture', c => c.html(`<button>First</button> <button>Second</button>
<input value="private@example.invalid">
<script type="module">import {record} from '/fixture.js';record()</script>`))
app.get('/missing', c => c.body(null, 503))
app.use('*', serveStatic({ root: process.argv[2] || '.devbuild' }))
const server = serve({ fetch: app.fetch, hostname: '127.0.0.1', port: 18149 })

async function cli(...args) {
  const windows = process.platform === 'win32'
  const npm = join(dirname(process.execPath), 'node_modules/npm/bin/npm-cli.js')
  const { stdout } = await promisify(execFile)(windows ? process.execPath : 'npm',
    [...(windows ? [npm] : []), 'run','--silent','reports','--', ...args])
  return JSON.parse(stdout)
}

async function prove(browser) {
  for (const kind of ['layout-jump','animation-skip','overlap','window-error','request-failed']) {
    const page = await browser.newPage()
    await page.goto(origin + '/fixture?token=private-canary')
    await page.waitForTimeout(700)
    const received = page.waitForResponse(r => r.url().endsWith('/api/reports') &&
      r.request().postDataJSON().lines.some(line => line.kind === kind), { timeout: 16000 })
    await page.evaluate(kind => {
      const [a,b] = document.querySelectorAll('button')
      if (kind === 'layout-jump') a.style.marginTop = '120px'
      if (kind === 'overlap') b.style.transform = 'translateX(-35px)'
      if (kind === 'window-error') setTimeout(() => { throw Error('private-canary') })
      if (kind === 'request-failed') void fetch('/missing?token=private-canary')
      if (kind === 'animation-skip') {
        a.animate([{ opacity: 1 }, { opacity: 0.5 }], 2000)
        requestAnimationFrame(() => {
          const end = performance.now() + 230
          while (performance.now() < end) {}
        })
      }
    }, kind)
    const response = await received
    assert.equal(response.status(), 201)
    const { id } = await response.json()
    const report = await cli('show', id)
    assert.ok(report.frames.length)
    assert.doesNotMatch(JSON.stringify(report), /private|@|token/)
    assert.ok(report.lines.some(line => line.kind === kind), JSON.stringify(report.lines.map(line => line.kind)))
    console.log(browser.browserType().name(), kind, id, report.frames.length, report.lines.map(l => [l.kind,l.target,l.value].join('/')).join(' '))
    await page.close()
  }
  const page = await browser.newPage()
  await page.route('**/api/reports', route => route.abort())
  await page.goto(origin + '/fixture')
  page.on('dialog', dialog => dialog.accept(dialog.type() === 'prompt' ? 'page jumps private-canary' : undefined))
  await page.waitForTimeout(500)
  await page.evaluate(() => window.dispatchEvent(new Event('syntax-report')))
  await page.getByText(/Report waiting/).waitFor()
  await page.unroute('**/api/reports')
  await page.reload()
  await page.getByText('Report sent.').waitFor()
  await page.goto(origin + '/#/dev/reports')
  await page.getByLabel('Read key').fill(process.env.SYNTAX_REPORT_READ_KEY)
  await page.getByText('List Reports').click()
  await page.getByRole('button', { name: /manual/ }).first().click()
  await page.getByText('page jumps *', { exact: true }).waitFor()
  await page.getByText('Play', { exact: true }).click()
  console.log(browser.browserType().name(), 'offline retry and viewer passed')
  await page.close()
}
try {
  for (const engine of [chromium, firefox]) {
    const browser = await engine.launch()
    try {
      if (process.argv[2]) await (await import('./report-survey.mjs')).survey(browser, origin)
      else await prove(browser)
    } finally { await browser.close() }
  }
  console.log('CLI list count', (await cli('list')).length)
} finally {
  server.close()
  await close()
}
