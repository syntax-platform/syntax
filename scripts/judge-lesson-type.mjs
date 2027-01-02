#!/usr/bin/env node
// Measures a lesson type as it stands in a real lesson, at the sizes the owner looks at, and says what is wrong with it in
// numbers: what .claude/skills/judge-lesson-type asks for. It answers the page once, to see what moves. What it cannot see is
// whether it is good: for that there are the pictures.
//   node scripts/judge-lesson-type.mjs <address of Dev> <id> [more ids] [--pictures <folder>] [--dark]
// An id is one in /dev/parts, as in run, graph or order, or a whole path that starts with /.
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { chromium } from 'playwright-core'

const given = process.argv.slice(2)
const flag = name => { const at = given.indexOf(name); return at < 0 ? undefined : given.splice(at, name === '--dark' ? 1 : 2)[1] ?? true }
const dark = flag('--dark')
const pictures = flag('--pictures')
const [address, ...ids] = given
if (!address || !ids.length) { console.error('Say where and which: node scripts/judge-lesson-type.mjs http://localhost:5189 run order'); process.exit(2) }
if (pictures) mkdirSync(pictures, { recursive: true })

/** A computer, two phones, and last what Safari leaves of the owner's phone, where it is answered too. */
const SCREENS = [
  { touch: false, sizes: [['computer', 1440, 900]] },
  { touch: true, sizes: [['phone', 390, 844], ['phone-small', 375, 553], ['phone-safari', 414, 714]] },
]
const PATIENCE_MS = 45_000
const ENDS_MS = 100_000
/** The numbers of a graph are small on purpose (N229), and so are the numbers of lines. */
const LEAST = { words: 14, inPicture: 11, press: 44, picture: { computer: 0.5, phone: 0.3 }, asked: 14, before: 30 }

/** Runs in the page. */
function look(LEAST) {
  const stage = document.querySelector('.sx-lesson-stage[data-stand="here"]') ?? document
  const root = stage.querySelector('[data-testid="lesson-page"]') ?? stage.querySelector('.sx-lesson-page')
  const box = element => { const { left, top, width, height } = element.getBoundingClientRect(); return { left, top, width, height } }
  const seen = element => {
    const { width, height } = element.getBoundingClientRect()
    return width > 1 && height > 1 && element.checkVisibility({ opacityProperty: true, visibilityProperty: true })
  }
  const PRESS = 'button, [role="radio"], [role="checkbox"], [role="button"], [role="slider"], input, textarea, [contenteditable="true"]'
  const PICTURE = 'iframe, canvas, [data-picture], .sx-plot-canvas, .sx-lesson-view, .sx-console-body, .sx-code-panel, .sx-code-edit, .sx-work'
  const question = root.querySelector('.sx-question')
  const words = []
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
  while (walker.nextNode()) {
    const node = walker.currentNode
    const parent = node.parentElement
    if (!node.data.trim() || !seen(parent) || parent.closest('.katex-mathml, style, script')) continue
    const range = document.createRange()
    range.selectNodeContents(node)
    const line = range.getBoundingClientRect()
    if (line.width < 1) continue
    const scale = parent.ownerSVGElement ? Math.abs(parent.getScreenCTM()?.a ?? 1) : 1
    words.push({ text: node.data.trim(), drawn: scale !== 1 || Boolean(parent.ownerSVGElement), size: parseFloat(getComputedStyle(parent).fontSize) * scale, parent, line })
  }
  const largest = list => Math.max(0, ...list.map(word => word.size))
  const count = list => list.map(word => word.text).join(' ').split(/\s+/).filter(word => /[\p{L}\p{N}]/u.test(word)).length
  const asked = words.filter(word => question?.contains(word.parent))
  const answers = words.filter(word => !question?.contains(word.parent) && word.parent.closest('[role="radio"], [role="checkbox"], .sx-order-item, .sx-tile'))
  const told = words.filter(word => !word.parent.closest(`${PRESS}, ${PICTURE}, .sx-order-item`))
  const pictures = [...root.querySelectorAll(PICTURE)].filter(seen).map(element => ({ element, ...box(element) })).sort((a, b) => b.width * b.height - a.width * a.height)
  const shelf = document.querySelector('.sx-lesson-shelf')
  const top = Math.max(0, document.querySelector('.sx-lesson-bar')?.getBoundingClientRect().bottom ?? 0)
  const room = Math.max(1, (shelf?.getBoundingClientRect().top ?? innerHeight) - top)
  const faults = []
  const say = text => faults.push(text)
  const phone = innerWidth < 640
  const [picture] = pictures
  const askedSize = largest(asked)
  const askedWords = count(asked)

  if (question && askedSize <= largest(answers)) say(`The question is ${askedSize.toFixed(0)} px and an answer is ${largest(answers).toFixed(0)}. The question is the largest.`)
  if (askedWords > LEAST.asked) say(`The question has ${askedWords} words. Aim for 4 to 12.`)
  if (count(told) > LEAST.before) say(`${count(told)} words stand on the page before anything is done. ${LEAST.before} at most.`)
  const small = words.filter(word => word.size < (word.drawn ? LEAST.inPicture : LEAST.words) - 0.2 && !word.parent.closest('sup, sub, .msupsub, .vlist-t, .cm-gutters, .sx-code-number, .sx-program-number'))
  if (small.length) say(`${small.length} words are too small to read, the smallest ${Math.min(...small.map(word => word.size)).toFixed(0)} px: ${[...new Set(small.map(word => `"${word.text.slice(0, 24)}"`))].slice(0, 4).join(', ')}.`)

  if (picture) {
    const share = picture.height / room
    const least = phone ? LEAST.picture.phone : LEAST.picture.computer
    if (share < least) say(`What the page is about is ${Math.round(share * 100)}% of the height there is. ${least * 100}% at least.`)
    if (!phone && question && !root.contains(document.querySelector('.sx-rover'))) {
      const at = box(question)
      if (at.left + at.width / 2 > picture.left + picture.width / 2 + 8) say('The question is at the right of its picture. It is on the left.')
    }
  }

  const tight = !phone ? [] : [...root.querySelectorAll(PRESS)].filter(element => seen(element) && !element.disabled && getComputedStyle(element).pointerEvents !== 'none').filter(element => {
    const { left, top, width, height } = element.getBoundingClientRect()
    const [x, y] = [left + width / 2, top + height / 2]
    if (x < 0 || y < 0 || x > innerWidth || y > innerHeight) return false
    const mine = (at, to) => { const hit = document.elementFromPoint(at, to); return hit && (element.contains(hit) || hit.contains(element) && hit.closest('button, [role]') === element) }
    if (!mine(x, y)) return false
    const reach = LEAST.press / 2 - 1
    return width < LEAST.press && !(mine(x - reach, y) && mine(x + reach, y)) || height < LEAST.press && !(mine(x, y - reach) && mine(x, y + reach))
  })
  if (tight.length) say(`${tight.length} things to press are under ${LEAST.press} px: ${[...new Set(tight.map(element => `"${(element.getAttribute('aria-label') || element.textContent.trim() || element.tagName).slice(0, 24)}" ${Math.round(element.getBoundingClientRect().width)}x${Math.round(element.getBoundingClientRect().height)}`))].slice(0, 4).join(', ')}.`)

  const edge = shelf?.getBoundingClientRect().top ?? innerHeight
  const under = [...root.querySelectorAll(PRESS)].filter(element => seen(element) && element.getBoundingClientRect().top + element.getBoundingClientRect().height / 2 > edge)
  if (under.length) say(`${under.length} things to press cannot be seen without scrolling: ${under.slice(0, 5).map(element => `"${(element.getAttribute('aria-label') || element.textContent.trim() || element.tagName).slice(0, 18)}"`).join(', ')}.`)

  const nameless = [...root.querySelectorAll('button')].filter(button => seen(button) && !/[\p{L}\p{N}]/u.test(button.textContent) && !button.getAttribute('aria-label') && !button.title)
  if (nameless.length) say(`${nameless.length} buttons with only a picture have no name.`)

  const out = words.filter(({ line }) => line.right > innerWidth + 1 || line.left < -1)
  if (out.length) say(`Words run off the screen: ${out.slice(0, 3).map(word => `"${word.text.slice(0, 24)}"`).join(', ')}.`)
  if (document.documentElement.scrollWidth > innerWidth + 1) say('The page scrolls sideways.')

  return {
    faults,
    numbers: `question ${askedSize.toFixed(0)} px, ${askedWords} words${picture ? `, picture ${Math.round(picture.width)}x${Math.round(picture.height)}, ${Math.round(picture.height / room * 100)}% of the height` : ''}`,
    places: { question: question && box(question), picture: picture && box(picture.element) },
  }
}

/** Does one thing on the page, the way a hand or a key would. */
async function answer(page) {
  const first = name => page.locator(`.sx-lesson-stage[data-stand="here"] ${name}`).first()
  const radio = first('[role="radio"]')
  const slider = first('[role="slider"], input[type="range"]')
  const code = first('.cm-content')
  if (await radio.count()) return radio.click({ timeout: 2000 })
  if (await slider.count()) { await slider.focus(); return page.keyboard.press('ArrowRight') }
  if (await code.count()) { await code.click({ timeout: 2000 }); return page.keyboard.type(' ') }
  await page.keyboard.type('7')
}

const began = Date.now()
const browser = await chromium.launch({ channel: 'chrome', args: ['--disable-audio-output'] })
const stop = setTimeout(() => { console.error(`Stopped after ${ENDS_MS / 1000} seconds. Ask for fewer at once.`); process.exit(2) }, ENDS_MS)

/** Opens it once, measures it at each size, and answers it at the last. */
async function judge(page, id, sizes) {
  const found = []
  const broke = []
  const onError = error => broke.push(`It broke: ${error.message.slice(0, 120)}`)
  page.on('pageerror', onError)
  const shoot = (size, when) => pictures && page.screenshot({ path: join(pictures, `${id.replace(/\W+/g, '-')}.${size}${dark ? '.dark' : ''}.${when}.png`) })
  try {
    await page.setViewportSize({ width: sizes[0][1], height: sizes[0][2] })
    await page.goto(`${address}${id.startsWith('/') ? id : `/dev/parts?lesson=${id}`}`, { timeout: PATIENCE_MS, waitUntil: 'commit' })
    await page.locator('.sx-lesson-stage[data-stand="here"]').waitFor({ timeout: PATIENCE_MS })
    await page.waitForTimeout(1500)
    for (const [size, width, height] of sizes) {
      await page.setViewportSize({ width, height })
      await page.waitForTimeout(500)
      found.push({ size, ...await page.evaluate(look, LEAST) })
      await shoot(size, 'rest')
    }
    const last = found.at(-1)
    const moved = async when => {
      const now = await page.evaluate(look, LEAST)
      for (const [name, was] of Object.entries(last.places)) {
        const is = now.places[name]
        if (!was || !is) continue
        const by = Math.max(Math.abs(was.left - is.left), Math.abs(was.top - is.top))
        if (by > 1.5) last.faults.push(`The ${name} moved ${by.toFixed(0)} px ${when}.`)
      }
    }
    await answer(page).catch(() => last.faults.push('Nothing on the page could be answered with a press or a key.'))
    await page.waitForTimeout(700)
    await moved('when it was answered')
    const check = page.locator('.sx-lesson-shelf button', { hasText: /^(Check|Run)$/ }).first()
    if (await check.count() && await check.isEnabled()) {
      await check.click({ timeout: 2000 }).catch(() => {})
      await page.waitForTimeout(1500)
      await shoot(last.size, 'checked')
      await moved('at Check')
    }
    last.faults.push(...broke)
  } catch (error) {
    found.push({ size: sizes[0][0], numbers: '', faults: [`It did not open: ${error.message.split('\n')[0]}`, ...broke] })
  }
  page.off('pageerror', onError)
  return found
}

const pages = await Promise.all(SCREENS.map(({ touch }) => browser.newPage({ colorScheme: dark ? 'dark' : 'light', hasTouch: touch })))
let wrong = 0
for (const id of ids) {
  const found = (await Promise.all(SCREENS.map(({ sizes }, at) => judge(pages[at], id, sizes)))).flat()
  console.log(`\n${id}`)
  for (const { size, numbers, faults } of found) {
    wrong += faults.length
    console.log(`  ${size}: ${numbers}${[...new Set(faults)].map(fault => `\n    - ${fault}`).join('') || '\n    nothing found'}`)
  }
}
clearTimeout(stop)
await browser.close()
console.log(`\n${wrong} found in ${Math.round((Date.now() - began) / 1000)} seconds. Now look at it: a number cannot say that it is ugly.`)
process.exit(wrong ? 1 : 0)
