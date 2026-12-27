#!/usr/bin/env node
// Films every way between the pages and looks at every picture: `node scripts/film.mjs --at http://localhost:8792/`.
// Timings do not see a flash: a page that lands, is covered again for a moment and comes back misses no frame. So each
// picture is compared with the last one, and coming close to the end and then leaving it again is a fault.
//   --phone, --dark, --slowed 4, --only "Home to Library", --out <dir> for the pictures (a sheet for each way)
import { mkdirSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { parseArgs } from 'node:util'
import { chromium } from 'playwright-core'

const { values: options } = parseArgs({
  options: {
    at: { type: 'string', default: 'http://localhost:8792/' }, out: { type: 'string' }, only: { type: 'string' },
    phone: { type: 'boolean', default: false }, dark: { type: 'boolean', default: false }, slowed: { type: 'string', default: '1' },
    'with-create': { type: 'boolean', default: false },
  },
})
const place = id => ({ press: `[data-testid="place-${id}"]:not([inert], [inert] *)` })
const [home, library, community, create] = ['home', 'library', 'community', 'create'].map(place)
const back = { back: true }
const openProfile = { press: '[data-testid="profile-button"]', then: '[data-testid="profile-menu-profile"]' }
const openNews = { press: '[data-testid="site-menu-trigger"]', then: '[data-testid="shell-menu-whats-new"]' }
const withCreate = process.argv.includes('--with-create')
/** Each: what it is called, what is pressed, and the address it ends at. */
const WAYS = [
  ['S to Home', { press: '[data-testid="home-mark"]' }, '/'],
  ['Home to Library', library, '/library'], ['Library to Home', home, '/'],
  ['Home to Community', community, '/community'], ['Community to Home', home, '/'],
  ['Home to Library 2', library, '/library'], ['Library to Community', community, '/community'], ['Community to Library', library, '/library'],
  ['Library to Community, Back', back, '/community'], ['Community to Home 2', home, '/'],
  ...(withCreate ? [
    ['Home to Create', create, '/create'],
    ['Create Next', { press: '[data-testid="create-next"]' }, '/create/connect'],
    ['Create Claude', { press: '[data-testid="create-ai-claude"]' }, '/create/connect/claude'],
    ['Create All AIs', { press: '[data-testid="create-back"]' }, '/create/connect'],
    ['Create Back', { press: '[data-testid="create-back"]' }, '/create'],
    ['Create to Home', home, '/'],
    ['Home to Library 3', library, '/library'],
    ['Library to Create', create, '/create'],
    ['Create to Library', library, '/library'],
    ['Library to Home 3', home, '/'],
  ] : []),
  ['Home to Profile', openProfile, '/profile'], ['Profile to Home', back, '/'],
  ['Home to News', openNews, '/whats-new'], ['News to Home', back, '/'], ['Home to Library 4', library, '/library'], ['Library to News', openNews, '/whats-new'], ['News to Library', back, '/library'],
]
const WATCHED = 1500
const wait = ms => new Promise(resolve => setTimeout(resolve, ms))

const browser = await chromium.launch({ channel: 'chrome', args: ['--disable-audio-output'] })
const viewport = options.phone ? { width: 390, height: 844 } : { width: 1440, height: 900 }
const context = await browser.newContext({ viewport, hasTouch: options.phone, colorScheme: options.dark ? 'dark' : 'light' })
const page = await context.newPage()
page.setDefaultTimeout(8000)
const cdp = await context.newCDPSession(page)
const looker = await (await browser.newContext({ viewport: { width: 1600, height: 900 } })).newPage()
let frames = []
cdp.on('Page.screencastFrame', event => {
  frames.push({ at: event.metadata.timestamp * 1000, data: event.data })
  cdp.send('Page.screencastFrameAck', { sessionId: event.sessionId }).catch(() => {})
})

/** How far each picture is from the last one: the share of small squares that clearly differ. */
const awayFromEnd = list => looker.evaluate(async list => {
  const read = async data => {
    const image = await createImageBitmap(await (await fetch(`data:image/jpeg;base64,${data}`)).blob())
    const canvas = new OffscreenCanvas(96, Math.round((96 * image.height) / image.width))
    const context = canvas.getContext('2d', { willReadFrequently: true })
    context.drawImage(image, 0, 0, canvas.width, canvas.height)
    return context.getImageData(0, 0, canvas.width, canvas.height).data
  }
  const all = []
  for (const data of list) all.push(await read(data))
  const end = all.at(-1)
  return all.map(one => {
    let differ = 0
    for (let i = 0; i < one.length; i += 4) if (Math.abs(one[i] - end[i]) + Math.abs(one[i + 1] - end[i + 1]) + Math.abs(one[i + 2] - end[i + 2]) > 60) differ += 1
    return differ / (one.length / 4)
  })
}, list)

let faults = 0
try {
  await page.goto(options.at)
  await wait(4000)
  if (await page.locator('[data-testid="whats-new"]').count()) {
    await page.keyboard.press('Escape')
    await wait(1000)
  }
  const wantTheme = options.dark ? 'dark' : 'light'
  await page.evaluate(theme => {
    document.documentElement.dataset.theme = theme
    document.documentElement.style.colorScheme = theme
  }, wantTheme)
  await wait(300)
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: Number(options.slowed) })
  const ways = options.phone
    ? WAYS.filter(([name]) => !['Library to Community', 'Community to Library', 'Library to Community, Back', 'Library to Create', 'Create to Library', 'Home to Library 3', 'Library to Home 3'].includes(name))
    : WAYS
  for (const [name, how, ends] of ways) {
    if (how.then) {
      await page.locator(how.press).first().click()
      await wait(700)
    }
    const sel = how.then ?? how.press
    if (!how.back && sel && (await page.locator(sel).count()) === 0) {
      console.log(`${name.padEnd(28)} skipped (missing ${sel})`)
      continue
    }
    frames = []
    await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 70, everyNthFrame: 1 })
    await wait(150)
    const pressed = Date.now()
    if (how.back) await page.evaluate(() => history.back())
    else await page.locator(sel).first().click()
    await wait(WATCHED * Math.max(1, Number(options.slowed) / 2))
    await cdp.send('Page.stopScreencast')
    const at = new URL(page.url()).pathname
    const seen = frames.map(frame => ({ ...frame, ms: Math.round(frame.at - pressed) }))
    const away = await awayFromEnd(seen.map(frame => frame.data))
    let nearest = 1
    let landed = null
    const returns = []
    away.forEach((far, i) => {
      if (seen[i].ms < 0) return
      if (far < 0.04 && landed === null) landed = seen[i].ms
      if (landed !== null && far > nearest + 0.05) returns.push(`${seen[i].ms}:${Math.round(far * 100)}%`)
      nearest = Math.min(nearest, far)
    })
    const lost = at !== ends
    if (returns.length || lost) faults += 1
    console.log(`${name.padEnd(28)} ${String(seen.length).padStart(3)} pictures  landed ${String(landed).padStart(4)} ms  ${lost ? `ENDED AT ${at}` : returns.length ? `LEAVES THE END AGAIN at ${returns.join(' ')}` : 'steady'}`)
    if (options.out && (!options.only || name.startsWith(options.only))) {
      mkdirSync(options.out, { recursive: true })
      const wide = options.phone ? 150 : 310
      await looker.setContent(`<body style="margin:0;background:#888;font:11px sans-serif">${seen.filter(frame => frame.ms > -40 && frame.ms < 700).map(frame => `<div style="display:inline-block;margin:2px">${frame.ms}<br><img width="${wide}" src="data:image/jpeg;base64,${frame.data}"></div>`).join('')}`)
      await wait(200)
      writeFileSync(path.join(options.out, `${name.replaceAll(/[ ,]+/g, '-')}.png`), await looker.screenshot({ fullPage: true }))
    }
  }
} finally {
  await browser.close()
}
console.log(faults ? `${faults} ways are not clean.` : 'Every way is clean.')
process.exitCode = faults ? 1 : 0
