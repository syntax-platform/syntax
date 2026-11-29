// Captures deterministic screenshots of every parity target.
//
//   node tests/parity/capture.mjs --url http://127.0.0.1:5190/ --out .parity/run-a [--targets tests/parity/targets.json] [--only home]
//
// Determinism: reduced motion, all CSS animations and transitions disabled, a frozen clock and
// seeded Math.random, fonts loaded, and the target screen verified. Output: <out>/<target>.<viewport>.<scheme>.png
// plus <out>/capture.json describing what was captured.
import fs from 'node:fs'
import path from 'node:path'
import { parseArgs } from 'node:util'
import { chromium } from 'playwright-core'
import { resolveBrowserExecutable } from '../e2e/harness.mjs'

const { values: args } = parseArgs({
  options: {
    url: { type: 'string' },
    out: { type: 'string' },
    targets: { type: 'string', default: path.join(import.meta.dirname, 'targets.json') },
    only: { type: 'string' },
  },
})
if (!args.url || !args.out) {
  console.error('Usage: node tests/parity/capture.mjs --url <app url> --out <folder> [--targets <file>] [--only <target>]')
  process.exit(2)
}

const config = JSON.parse(fs.readFileSync(args.targets, 'utf8'))
const targets = config.targets.filter(t => !args.only || t.name === args.only)
if (targets.length === 0) throw new Error('No matching parity targets.')
if (fs.existsSync(args.out) && fs.readdirSync(args.out).length) throw new Error(`${args.out} is not empty. Capture into a new folder so old screenshots cannot mix in.`)
fs.mkdirSync(args.out, { recursive: true })

const FREEZE_SCRIPT = `
  (() => {
    let seed = 42
    Math.random = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646 }
    localStorage.setItem('syntax.mpm2d.prefs.v1', '{"onboarded":true}')
    // Use the original app's reduced-motion artwork on Home.
    const reduceMotion = () => { document.documentElement.dataset.reducedMotion = 'true' }
    if (document.documentElement) reduceMotion()
    else document.addEventListener('DOMContentLoaded', reduceMotion, { once: true })
  })()
`
const NO_MOTION_CSS = `*, *::before, *::after {
  animation: none !important; transition: none !important; caret-color: transparent !important;
  scroll-behavior: auto !important;
}`

const browser = await chromium.launch({
  executablePath: resolveBrowserExecutable(),
  headless: true,
  args: ['--disable-gpu'],
})
const results = []
try {
  for (const vp of config.viewports) {
    for (const scheme of config.schemes) {
      for (const t of targets) {
        const ctx = await browser.newContext({
          viewport: { width: vp.width, height: vp.height },
          deviceScaleFactor: 1,
          colorScheme: scheme,
          reducedMotion: 'reduce',
          locale: 'en-US',
          timezoneId: 'America/Toronto',
        })
        await ctx.addInitScript(FREEZE_SCRIPT)
        const page = await ctx.newPage()
        await page.clock.install({ time: new Date('2026-01-15T15:00:00Z') })
        await page.clock.pauseAt(new Date('2026-01-15T15:00:01Z'))
        const errors = []
        page.on('pageerror', e => errors.push(e.message))
        const url = new URL(args.url)
        url.hash = t.hash
        await page.goto(url.toString(), { waitUntil: 'load', timeout: 60000 })
        await page.addStyleTag({ content: NO_MOTION_CSS })
        await page.locator(t.ready).first().waitFor({ state: 'visible' })
        await page.locator(`html[data-theme="${scheme}"]`).waitFor({ state: 'attached' })
        await page.evaluate(() => document.fonts.ready)
        if (new URL(page.url()).hash !== url.hash) throw new Error(`Unexpected route for ${t.name}: ${page.url()}`)
        if (errors.length) throw new Error(`${t.name} produced page errors:\n${errors.join('\n')}`)
        const file = `${t.name}.${vp.name}.${scheme}.png`
        await page.screenshot({ path: path.join(args.out, file), fullPage: true, animations: 'disabled', caret: 'hide' })
        if (errors.length) throw new Error(`${t.name} produced page errors:\n${errors.join('\n')}`)
        results.push({ target: t.name, viewport: vp.name, scheme, file, errors: errors.splice(0) })
        await ctx.close()
      }
    }
  }
} finally {
  await browser.close()
}
// complete is false when --only limited the capture, so a comparison cannot mistake it for a full one.
fs.writeFileSync(path.join(args.out, 'capture.json'), JSON.stringify({ url: args.url, complete: !args.only, results }, null, 2))
console.log(JSON.stringify({ event: 'parity.capture.done', out: args.out, images: results.length, pageErrors: results.reduce((n, r) => n + r.errors.length, 0) }))
