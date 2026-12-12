// Measures the course page against plan/design/in-course.md (PR 3): the panel, the page frame and the journey's slot.
// Every number comes from getBoundingClientRect, never by eye.
//
//   node scripts/verify-in-course.mjs                 starts Vite on 5391 and checks Chromium and Firefox
//   BASE_URL=http://127.0.0.1:5189/ node scripts/...  uses a server that is already running
//   BROWSERS=chromium SHOTS=out/dir node scripts/...  one browser; pictures go to SHOTS (default: verify-in-course-shots)
//   LAYOUT=board node scripts/...                     one layout; by default runs all four
//
// It exits 1 when any check fails and prints a table for the pull request.
import { spawn } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { chromium, firefox } from 'playwright-core'

const BROWSERS = (process.env.BROWSERS || 'chromium,firefox').split(',')
const SHOTS = process.env.SHOTS || 'verify-in-course-shots'
const LAYOUTS = ['map', 'board', 'shelf', 'next']
if (process.env.LAYOUT && !LAYOUTS.includes(process.env.LAYOUT)) {
  throw new Error(`Unknown LAYOUT: ${process.env.LAYOUT}`)
}
const layouts = process.env.LAYOUT ? [process.env.LAYOUT] : LAYOUTS
mkdirSync(SHOTS, { recursive: true })

// ---- Server ----
async function waitFor(url, ms = 30000) {
  const start = Date.now()
  for (;;) {
    try {
      if ((await fetch(url)).ok) return
    } catch {}
    if (Date.now() - start > ms) throw new Error(`Timed out waiting for ${url}`)
    await new Promise(r => setTimeout(r, 250))
  }
}
async function startServer() {
  if (process.env.BASE_URL) return { url: process.env.BASE_URL, stop: async () => {} }
  const vite = path.resolve('node_modules/vite/bin/vite.js')
  const child = spawn(process.execPath, [vite, '--port', '5391', '--strictPort', '--host', '127.0.0.1'], { stdio: 'ignore' })
  const url = 'http://127.0.0.1:5391/'
  await waitFor(url)
  return { url, stop: async () => child.kill() }
}

// ---- Courses made for the checks ----
const HUES = ['blue', 'violet', 'amber', 'rose', 'green', 'teal', 'indigo', 'emerald', 'sky', 'orange', 'coral', 'plum', 'neutral']
const LONG = 'What Happens to the Energy of a Heavy Pendulum When You Let It Swing for an Hour?'.padEnd(80, '?').slice(0, 80)
const SHORT = ['How Far Does a Spring Stretch?', 'Where Does the Energy Go?', 'What Sets the Speed of a Bounce?', "What Changes a Pendulum's Swing?"]

function makeDoc(id, n, { long = false, colour = 'orange', name } = {}) {
  return {
    schemaVersion: 1,
    kind: 'course',
    id,
    name: name ?? `Check ${n} Lessons`,
    description: 'A course made by the checking script, to measure the course page.',
    subject: 'Science',
    author: 'Syntax',
    colour,
    levelSize: 4,
    lessons: Array.from({ length: n }, (_, i) => ({
      id: `lesson-${i + 1}`,
      name: long && i % 2 === 1 ? LONG : SHORT[i % SHORT.length],
      pages: Array.from({ length: 9 }, (_, p) => ({ id: `page-${p + 1}`, kind: 'text', input: { title: `Page ${p + 1}`, body: 'A page.' } })),
    })),
  }
}
function record(doc, enabled = true) {
  return {
    id: doc.id, kind: 'course', name: doc.name, subject: doc.subject, author: doc.author, quietLine: doc.description,
    enabled, installedAt: 1, source: 'device', isSample: false, doc,
  }
}
/** Progress for a standing: new, mid (one finished, the next opened at page 3) or done. */
function progressFor(doc, state) {
  const ids = doc.lessons.map(l => l.id)
  if (state === 'new') return { progress: null, place: null }
  if (state === 'done') return { progress: { completedLessonIds: ids, lastOpenedLessonId: ids.at(-1), lastOpenedAt: 1, finishedAt: 1 }, place: null }
  const at = Math.min(ids.length - 1, ids.length >= 8 ? 4 : 1)
  const done = ids.slice(0, at)
  const pages = doc.lessons[at].pages.map(p => p.id)
  return {
    progress: { completedLessonIds: done, lastOpenedLessonId: ids[at], lastOpenedAt: 1, finishedAt: null },
    // The lesson engine's save: two pages passed, the learner on page 3.
    place: {
      key: `${doc.id}/${ids[at]}`,
      value: {
        version: 2,
        spent: 0,
        visits: Object.fromEntries(pages.map((id, i) => [id, { phase: i < 2 ? 'passed' : 'read', answer: null, misses: 0, repeat: 0, note: '' }])),
      },
    },
  }
}

function cases() {
  const out = []
  for (const n of [1, 3, 4, 8, 24]) {
    for (const state of ['new', 'mid', 'done']) {
      out.push({ name: `${n}-${state}`, doc: makeDoc(`check-${n}-${state}`, n), state })
    }
  }
  return [...out, { name: '8-long', doc: makeDoc('check-long', 8, { long: true }), state: 'mid' }]
}

// ---- What the page measures in itself ----
function phoneBarTop() {
  const dock = document.querySelector('.sx-phone-bottom-dock')
  const bar = [...(dock?.children ?? [])].find(el =>
    !el.matches('.sx-phone-bottom-fade') &&
    getComputedStyle(el).visibility === 'visible' &&
    el.getBoundingClientRect().height > 0)
  return bar?.getBoundingClientRect().top ?? null
}

function measure({ layout, barTop }) {
  const r = el => {
    const b = el.getBoundingClientRect()
    return { left: b.left, top: b.top, right: b.right, bottom: b.bottom, width: b.width, height: b.height }
  }
  const overlap = (a, b, tolerance) =>
    Math.min(a.right, b.right) - Math.max(a.left, b.left) > tolerance &&
    Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > tolerance
  const course = document.querySelector('[data-testid="page-course"]')
  const journey = course.querySelector('[data-testid="course-journey"]')
  const about = document.querySelector('[data-testid="course-about"]')
  const title = document.querySelector('[data-testid="course-title"]')
  const keys = course.querySelectorAll('[data-testid="course-primary-action"]')
  const key = keys[0]
  const slot = document.querySelector('[data-testid="course-journey-slot"]')
  const rows = [...(journey?.querySelectorAll('[data-stop]') ?? [])]
  const names = [...course.querySelectorAll('[data-name]')]
  const scrollingRow = el => {
    for (let parent = el.parentElement; parent && parent !== course; parent = parent.parentElement) {
      if (getComputedStyle(parent).overflowX === 'auto') return parent
    }
    return null
  }
  const scrollers = [...new Set(rows.map(scrollingRow).filter(Boolean))]
  const missingFade = scrollers.filter(row => {
    const style = getComputedStyle(row)
    return !style.maskImage.includes('gradient')
  }).length
  const card = rows.find(row => row.dataset.stop === 'card')
  const current = rows.find(row => row.dataset.standing === 'current') ?? card
  const shelfRow = current && scrollingRow(current)
  const shelfCard = stop => {
    if (!stop || !shelfRow) return null
    while (stop.parentElement && stop.parentElement !== shelfRow) stop = stop.parentElement
    return stop.parentElement === shelfRow ? stop : null
  }
  const currentCard = shelfCard(current)
  const endCard = shelfCard(card)
  const lessonCard = shelfCard(current === card ? rows.at(-2) : current)
  const centreX = el => (r(el).left + r(el).right) / 2
  let crossings = 0
  let rowCrossings = 0
  rows.forEach((a, i) => rows.forEach((b, j) => { if (j > i && overlap(r(a), r(b), 0.5)) rowCrossings++ }))
  const obstacles = [...course.querySelectorAll('[data-face], .sx-cp-tick')]
  names.forEach((name, i) => {
    const cardOnly = layout === 'shelf' || (layout === 'next' && scrollingRow(name))
    for (const other of [...obstacles, ...names.slice(i + 1)]) {
      if (cardOnly && name.closest('[data-stop]') !== other.closest('[data-stop]')) continue
      if (overlap(r(name), r(other), 1)) crossings++
    }
  })
  const clipped = names.filter(n => n.scrollHeight > n.clientHeight + 1 ||
    n.scrollWidth > n.clientWidth + 1 || getComputedStyle(n).textOverflow === 'ellipsis').length
  const edges = rows.filter(row => !scrollingRow(row)).map(row => Math.min(r(row).left, innerWidth - r(row).right))
  const text = course.innerText
  const spinning = document.getAnimations().filter(a => {
    const t = a.effect?.target
    return t && t.closest?.('[data-testid="page-course"]') && a.effect.getComputedTiming().iterations === Infinity
  }).length
  const keyStyle = key?.firstElementChild ? getComputedStyle(key.firstElementChild) : null
  const keyRect = key ? r(key) : null
  return {
    aboutTop: about ? Math.round(r(about).top) : null,
    slotTop: slot ? Math.round(r(slot).top) : null,
    titleVisible: title ? r(title).top >= 0 && r(title).bottom <= (barTop ?? innerHeight) : false,
    keyAboveBar: keyRect && barTop !== null && keyRect.left >= 0 && keyRect.right <= innerWidth &&
      keyRect.top >= 0 && keyRect.bottom <= Math.min(barTop, innerHeight),
    keyRect, barTop, keys: keys.length, scrollY,
    sideways: document.documentElement.scrollWidth - innerWidth,
    layouts: [course.dataset.layout, journey?.dataset.layout],
    stops: rows.map(row => row.dataset.stop),
    names: names.length,
    faces: rows.filter(row => row.querySelector('[data-face]')).length,
    rowCrossings, crossings, clipped,
    edge: edges.length ? Math.min(...edges) : null,
    scrollers: scrollers.length, missingFade,
    shelfOffset: currentCard ? Math.abs(centreX(currentCard) - centreX(shelfRow)) : null,
    shelfPeek: [-1, 1].map(direction => {
      const neighbour = shelfCard(rows[rows.indexOf(current) + direction])
      return neighbour ? Math.max(0, Math.min(r(neighbour).right, r(shelfRow).right) -
        Math.max(r(neighbour).left, r(shelfRow).left)) : null
    }),
    hasShelfNeighbours: rows.indexOf(current) > 0 && rows.indexOf(current) < rows.length - 1,
    shelfHeights: endCard && lessonCard ? [r(endCard).height, r(lessonCard).height] : null,
    words: { level: /\bLevel\b/.test(text), lessonsTo: /Lessons \d+ to/.test(text) },
    spinning,
    keyColours: keyStyle ? [keyStyle.backgroundColor, keyStyle.color] : null,
  }
}

function mapGeometry() {
  const journey = document.querySelector('[data-testid="course-journey"]')
  const stops = [...(journey?.querySelectorAll('[data-stop]') ?? [])]
  const centre = el => {
    const box = el.getBoundingClientRect()
    return { x: box.left + box.width / 2, y: box.top + box.height / 2 }
  }
  const faces = stops.map(stop => stop.querySelector('[data-face]'))
  const amplitude = innerWidth < 360 ? 30 : innerWidth < 992 ? 52 : 72
  const list = stops[0]?.closest('ol, ul') ?? journey
  const points = []
  const sizes = { M: 2, L: 2, H: 1, V: 1, C: 6, S: 4, Q: 4, T: 2, A: 7 }
  for (const segment of journey?.querySelectorAll('svg.sx-cp-map-line path') ?? []) {
    if (segment.closest('defs, mask, clipPath')) continue
    const matrix = segment.getScreenCTM()
    if (!matrix) continue
    let x = 0
    let y = 0
    let start = [0, 0]
    for (const [, command, args] of (segment.getAttribute('d') ?? '').matchAll(/([MLHVCSQTAZ])([^MLHVCSQTAZ]*)/gi)) {
      const upper = command.toUpperCase()
      if (upper === 'Z') {
        [x, y] = start
        continue
      }
      const values = (args.match(/[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?/gi) ?? []).map(Number)
      const size = sizes[upper]
      const relative = command !== upper
      for (let i = 0; i + size <= values.length; i += size) {
        if (upper !== 'V') x = (relative ? x : 0) + values[i + size - (upper === 'H' ? 1 : 2)]
        if (upper !== 'H') y = (relative ? y : 0) + values[i + size - 1]
        if (upper === 'M' && i === 0) start = [x, y]
        points.push(new DOMPoint(x, y).matrixTransform(matrix))
      }
    }
  }
  const errors = faces.map((face, i) => {
    if (!face) return { step: null, line: null }
    const { x, y } = centre(face)
    return {
      step: Math.abs(x - centre(list).x - amplitude * [0, 1, 0, -1][i % 4]),
      line: points.length ? Math.min(...points.map(p => Math.hypot(x - p.x, y - p.y))) : null,
    }
  })
  return { amplitude, errors }
}

function hardClips({ layout, barTop }) {
  const course = document.querySelector('[data-testid="page-course"]')
  const elements = [...course.querySelectorAll('[data-stop], [data-face], .sx-cp-tick, [data-name]')]
  const topBar = [...document.querySelectorAll('.sx-desk-bar, .sx-phone-header-shell')]
    .find(el => el.getBoundingClientRect().height > 0)?.getBoundingClientRect()
  const dock = course.querySelector('[data-testid="course-dock"]')
  const dockBox = dock?.getBoundingClientRect()
  const bars = [
    ['site bar', topBar],
    ['course dock', dockBox],
    ['tab bar', barTop === null ? null : { left: 0, right: innerWidth, top: barTop, bottom: innerHeight }],
  ]
  const hits = (a, b) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 &&
    Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1
  const clips = { bars: [], ancestors: [] }
  for (const el of elements) {
    const rect = el.getBoundingClientRect()
    if (!rect.width || !rect.height) continue
    const css = getComputedStyle(el)
    const halo = css.outlineStyle === 'none' ? 0 : Math.max(0, parseFloat(css.outlineWidth) + parseFloat(css.outlineOffset))
    const shadowY = [...css.boxShadow.matchAll(/(-?[\d.]+)px\s+(-?[\d.]+)px/g)].map(m => Number(m[2]))
    const box = {
      left: rect.left - halo, right: rect.right + halo,
      top: rect.top + Math.min(-halo, ...shadowY), bottom: rect.bottom + Math.max(halo, ...shadowY),
    }
    const label = `${el.closest('[data-stop]')?.dataset.stop ?? 'outside stops'} ${el.matches('[data-name]') ? 'name' : el.matches('[data-face]') ? 'face' : el.matches('.sx-cp-tick') ? 'tick' : 'stop'}`
    let visible = box
    for (let parent = el.parentElement; parent && parent !== document.body; parent = parent.parentElement) {
      const style = getComputedStyle(parent)
      const clipX = /^(hidden|auto|clip)$/.test(style.overflowX)
      const clipY = /^(hidden|auto|clip)$/.test(style.overflowY)
      if (!clipX && !clipY) continue
      const bounds = parent.getBoundingClientRect()
      const left = clipX && visible.left < bounds.left - 1
      const right = clipX && visible.right > bounds.right + 1
      const vertical = clipY && (visible.top < bounds.top - 1 || visible.bottom > bounds.bottom + 1)
      const horizontalRow = style.overflowX === 'auto' && (layout === 'shelf' || layout === 'next')
      const fade = layout === 'shelf' ? (innerWidth < 992 ? 28 : 120) : 32
      const mask = style.maskImage
      const fades = horizontalRow && mask.includes('gradient') && mask.includes(`${fade}px`)
      const nextBox = {
        left: clipX ? Math.max(visible.left, bounds.left) : visible.left,
        right: clipX ? Math.min(visible.right, bounds.right) : visible.right,
        top: clipY ? Math.max(visible.top, bounds.top) : visible.top,
        bottom: clipY ? Math.min(visible.bottom, bounds.bottom) : visible.bottom,
      }
      const outside = nextBox.left >= nextBox.right || nextBox.top >= nextBox.bottom
      if (vertical || (left && !(fades && layout === 'shelf')) ||
          (right && !fades)) {
        if (!(outside && horizontalRow && !vertical)) clips.ancestors.push(`${label} at ${parent.className || parent.tagName}`)
      }
      visible = nextBox
      if (outside) break
    }
    const viewport = { left: 0, right: innerWidth, top: 0, bottom: innerHeight }
    if (!hits(visible, viewport)) continue
    for (const [name, bar] of bars) {
      if (!bar || (name === 'course dock' && dock.contains(el))) continue
      if (hits(visible, bar) && !(visible.left >= bar.left - 1 && visible.right <= bar.right + 1 &&
          visible.top >= bar.top - 1 && visible.bottom <= bar.bottom + 1)) clips.bars.push(`${label} at ${name}`)
    }
  }
  return clips
}

// ---- Colour ----
const toRgb = s => s.match(/[\d.]+/g).slice(0, 3).map(Number)
const lum = ([r, g, b]) => [r, g, b].map(c => c / 255).map(c => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)).reduce((s, c, i) => s + c * [0.2126, 0.7152, 0.0722][i], 0)
const contrast = (a, b) => { const x = lum(toRgb(a)), y = lum(toRgb(b)); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05) }

// ---- Run ----
const SIZES = [[1440, 900], [390, 844], [320, 640]]
const results = Object.fromEntries(layouts.map(layout => [layout, []]))
const settings = []
const comparisons = []
const check = (group, scenario, label, plan, ok, measured) => {
  group.push({ scenario, label, plan, measured, pass: ok === null ? null : Boolean(ok) })
}

async function openCase(page, base, { doc, state, theme, layout, extra = {} }) {
  const { progress, place } = progressFor(doc, state)
  if (!page.url().startsWith(base)) await page.goto(base)
  await page.evaluate(({ rec, progress, place, theme, layout, extra }) => {
    localStorage.clear()
    sessionStorage.clear()
    // Dev starts a demo on a first visit, which sets this device's courses aside. Say it was left.
    localStorage.setItem('syntax.demo.left.v1', '1')
    localStorage.setItem('syntax.site.extensions.v1', JSON.stringify([rec]))
    if (progress) localStorage.setItem('syntax.site.progress.v1', JSON.stringify({ [rec.id]: progress }))
    if (place) localStorage.setItem('syntax.lesson.loop.v1', JSON.stringify({ [place.key]: place.value }))
    localStorage.setItem('syntax.color-mode.v1', theme)
    localStorage.setItem('syntax.site.prefs.v1', JSON.stringify({ courseLayout: layout }))
    for (const [k, v] of Object.entries(extra)) localStorage.setItem(k, v)
  }, { rec: record(doc, extra.enabled !== 'false'), progress, place, theme, layout, extra: Object.fromEntries(Object.entries(extra).filter(([k]) => k !== 'enabled')) })
  await page.goto(`${base}#/course/${doc.id}`)
  await page.reload()
  await page.waitForSelector('[data-testid="page-course"]', { timeout: 20000 })
  await page.evaluate(t => { document.documentElement.dataset.theme = t }, theme)
  await page.evaluate(() => document.fonts?.ready)
  await page.waitForTimeout(200)
}

const server = await startServer()
try {
  for (const which of BROWSERS) {
    const browser = await (which === 'firefox' ? firefox : chromium).launch()
    for (const [w, h] of SIZES) {
      for (const theme of ['light', 'dark']) {
        const context = await browser.newContext({ viewport: { width: w, height: h } })
        const page = await context.newPage()
        for (const c of cases()) {
          await openCase(page, server.url, { doc: c.doc, state: c.state, theme })
          const m = await page.evaluate(measure)
          const at = `${which} ${w} ${theme} ${c.name}`
          const wantTop = w >= 992 ? 88 : 64
          check(`Panel top at scroll 0 (${at})`, Math.abs(m.aboutTop - wantTop) <= 1, `${m.aboutTop} (plan ${wantTop})`)
          if (w < 992) check(`Course name visible at scroll 0 (${at})`, m.titleVisible, String(m.titleVisible))
          check(`Sideways scroll (${at})`, m.sideways === 0, `${m.sideways}px`)
          check(`Every lesson in the slot (${at})`, m.rows === c.lessons, `${m.rows} of ${c.lessons}`)
          if (w >= 992) check(`Panel and slot start together (${at})`, Math.abs(m.slotTop - m.aboutTop) <= 1, `${m.aboutTop} and ${m.slotTop}`)
          check(`Nothing crossing (${at})`, m.crossings === 0, `${m.crossings} crossings`)
          check(`No name cut off (${at})`, m.clipped === 0, `${m.clipped} cut`)
          check(`16px from the screen edge (${at})`, m.edge >= 16 - 0.5, `${m.edge.toFixed(1)}px`)
          check(`No "Level" or "Lessons 1 to" (${at})`, !m.words.level && !m.words.lessonsTo, JSON.stringify(m.words))
          check(`No spinning ring (${at})`, m.spinning === 0, `${m.spinning}`)
          if (w < 992 && c.state !== 'done' && m.keyAboveBar !== null) {
            check(`Button above the tab bar, first view (${at})`, m.keyAboveBar, String(m.keyAboveBar))
          }
          if (m.keyColours) check(`Button label contrast (${at})`, contrast(...m.keyColours) >= 4.5, contrast(...m.keyColours).toFixed(2))
          // The end of the page is never under the tab bar.
          await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight))
          await page.waitForTimeout(80)
          const end = await page.evaluate(() => {
            const rows = document.querySelectorAll('[data-testid="course-journey"] [data-stop]')
            const last = rows[rows.length - 1]
            const bar = document.querySelector('.sx-phone-bottom-bar')
            const top = bar && bar.getBoundingClientRect().height > 0 ? bar.getBoundingClientRect().top : innerHeight
            return last ? top - last.getBoundingClientRect().bottom : 0
          })
          check(`Last row clear of the tab bar (${at})`, end >= 0, `${end.toFixed(1)}px clear`)
          if (c.state === 'mid' && (c.lessons === 4 || c.lessons === 24)) {
            await page.evaluate(() => scrollTo(0, 0))
            await page.screenshot({ path: path.join(SHOTS, `${which}-${w}-${theme}-${c.name}.png`), fullPage: true })
          }
        }
        // Sideways scroll at the in-between widths.
        if (theme === 'light' && w === 1440) {
          for (const width of [768, 991, 992]) {
            await page.setViewportSize({ width, height: 900 })
            await openCase(page, server.url, { doc: makeDoc('check-wide', 8, { long: true }), state: 'mid', theme })
            const s = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
            check(`Sideways scroll (${which} ${width})`, s === 0, `${s}px`)
          }
          await page.setViewportSize({ width: w, height: h })
        }
        // Label contrast in all 13 hues.
        if (w === 1440) {
          for (const hue of HUES) {
            await openCase(page, server.url, { doc: makeDoc(`check-${hue}`, 4, { colour: hue }), state: 'mid', theme })
            const colours = await page.evaluate(() => {
              const s = getComputedStyle(document.querySelector('[data-testid="course-primary-action"] > span'))
              return [s.backgroundColor, s.color]
            })
            const ratio = contrast(...colours)
            check(`Label contrast, ${hue} (${which} ${theme})`, ratio >= 4.5, ratio.toFixed(2))
          }
        }
        // One press from the course page to a lesson.
        if (theme === 'light') {
          await openCase(page, server.url, { doc: makeDoc('check-press', 4), state: 'mid', theme })
          await page.click('[data-testid="course-lesson-lesson-3"]')
          await page.waitForTimeout(300)
          const hash = await page.evaluate(() => location.hash)
          check(`One press to a lesson (${which} ${w})`, hash.includes('/lesson/lesson-3'), hash)
        }
        // The six standings, as pictures.
        if (which === 'chromium') {
          const six = [
            ['not-added', null],
            ['not-started', { state: 'new' }],
            ['part-way', { state: 'mid' }],
            ['finished', { state: 'done' }],
            ['turned-off', { state: 'mid', extra: { enabled: 'false' } }],
            ['no-lessons', { state: 'new', doc: makeDoc('check-empty', 0) }],
          ]
          for (const [standing, opts] of six) {
            if (standing === 'not-added') {
              await page.goto(server.url)
              await page.evaluate(theme => {
                // Nothing installed: Syntax's own courses wait on the list, not yet added.
                localStorage.clear()
                localStorage.setItem('syntax.demo.left.v1', '1')
                localStorage.setItem('syntax.color-mode.v1', theme)
              }, theme)
              await page.goto(`${server.url}#/course/sample-springs-and-pendulums`)
              await page.reload()
              await page.waitForSelector('[data-testid="page-course"]', { timeout: 20000 })
              await page.evaluate(t => { document.documentElement.dataset.theme = t }, theme)
              await page.waitForTimeout(250)
            } else {
              await openCase(page, server.url, { doc: opts.doc ?? makeDoc('check-standing', 4), state: opts.state, theme, extra: opts.extra })
            }
            const got = await page.evaluate(() => document.querySelector('[data-testid="page-course"]')?.dataset.standing)
            check(`Standing ${standing} (${which} ${w} ${theme})`, got === standing, String(got))
            await page.screenshot({ path: path.join(SHOTS, `standing-${standing}-${w}-${theme}.png`), fullPage: false })
          }
        }
        await context.close()
      }
    }
    await browser.close()
  }
} finally {
  await server.stop()
}

// ---- Report ----
const groups = new Map()
for (const { label, ok, detail } of results) {
  const key = label.replace(/ \(.*\)$/, '')
  const g = groups.get(key) ?? { runs: 0, failed: 0, worst: [] }
  g.runs++
  if (!ok) { g.failed++; g.worst.push(`${label.match(/\((.*)\)$/)?.[1]}: ${detail}`) }
  else if (g.worst.length === 0) g.sample = detail
  groups.set(key, g)
}
const lines = ['| Check | Runs | Failed | Measured |', '|---|---|---|---|']
for (const [key, g] of groups) lines.push(`| ${key} | ${g.runs} | ${g.failed} | ${g.failed ? g.worst.slice(0, 3).join('; ') : `all pass (e.g. ${g.sample})`} |`)
const report = lines.join('\n')
writeFileSync(path.join(SHOTS, 'report.md'), report + '\n')
writeFileSync(path.join(SHOTS, 'results.json'), JSON.stringify(results, null, 2))
console.log(report)
console.log(fail.length ? `\n${fail.length} checks failed.` : '\nEvery check passed.')
process.exit(fail.length ? 1 : 0)
