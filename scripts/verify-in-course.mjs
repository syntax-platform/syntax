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
  const out = [['1-mid', 1, 'mid'], ['4-new', 4, 'new'], ['4-mid', 4, 'mid'], ['4-done', 4, 'done'], ['8-mid', 8, 'mid'], ['24-mid', 24, 'mid']]
    .map(([name, n, state]) => ({ name, lessons: n, doc: makeDoc(`check-${name}`, n), state }))
  return [...out, { name: '8-long', lessons: 8, doc: makeDoc('check-long', 8, { long: true }), state: 'mid' }]
}

// ---- What the page measures in itself ----
function phoneBarTop() {
  const bar = document.querySelector('.sx-phone-bottom-bar')
  const box = bar?.getBoundingClientRect()
  return box && box.height > 0 ? box.top : null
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
  // A plain lesson card: the current one is larger on purpose.
  const lessonCard = shelfCard(rows.find(row => row.dataset.standing && row.dataset.standing !== 'current'))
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
    shelfHeights: endCard && lessonCard && card !== current ? [r(endCard).height, r(lessonCard).height] : null,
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
const fail = []
const ok = (layout, scenario, label, plan, pass, measured) => {
  check(results[layout], scenario, label, plan, pass, measured)
  if (pass === false) fail.push(`${layout}: ${label} (${scenario}): ${measured}`)
}
try {
  for (const which of BROWSERS) {
    const browser = await (which === 'firefox' ? firefox : chromium).launch()
    for (const layout of layouts) {
      for (const [w, h] of SIZES) {
        for (const theme of ['light', 'dark']) {
          const context = await browser.newContext({ viewport: { width: w, height: h } })
          const page = await context.newPage()
          for (const c of cases()) {
            const at = `${which} ${w} ${theme} ${c.name}`
            await openCase(page, server.url, { doc: c.doc, state: c.state, theme, layout })
            const barTop = await page.evaluate(phoneBarTop)
            const m = await page.evaluate(measure, { layout, barTop })
            const wantTop = w >= 992 ? 88 : 64
            ok(layout, at, 'Top of the panel at scroll 0', `${wantTop}`, Math.abs(m.aboutTop - wantTop) <= 1, m.aboutTop)
            if (w < 992) ok(layout, at, 'Course name visible at scroll 0', 'yes', m.titleVisible, m.titleVisible)
            ok(layout, at, 'Sideways scroll', '0 px', m.sideways === 0, `${m.sideways} px`)
            ok(layout, at, 'Layout as chosen', layout, m.layouts.every(x => x === layout), m.layouts.join(', '))
            ok(layout, at, 'Every lesson, then the card last', `${c.lessons} + card`, m.stops.length === c.lessons + 1 && m.stops.at(-1) === 'card', `${m.stops.length - 1} + ${m.stops.at(-1)}`)
            ok(layout, at, 'Names crossing a picture, tick or name', 'none', m.crossings === 0, m.crossings)
            ok(layout, at, 'Names cut off', 'none', m.clipped === 0, m.clipped)
            if (m.edge !== null) ok(layout, at, 'Stops 16 px or more from the edge', '16 px', m.edge >= 15.5, `${m.edge.toFixed(1)} px`)
            ok(layout, at, 'One button', '1', m.keys === 1, m.keys)
            if (w < 992 && h >= 640 && c.state !== 'done') ok(layout, at, 'Button whole above the tab bar, first view', 'yes', m.keyAboveBar, m.keyRect ? `bottom ${m.keyRect.bottom.toFixed(0)}, bar ${m.barTop?.toFixed(0)}` : 'none')
            ok(layout, at, 'No "Level", "Lessons 1 to" or spinning ring', 'none', !m.words.level && !m.words.lessonsTo && m.spinning === 0, JSON.stringify({ ...m.words, spinning: m.spinning }))
            if (m.keyColours) ok(layout, at, 'Button label contrast', '4.5 : 1', contrast(...m.keyColours) >= 4.5, contrast(...m.keyColours).toFixed(2))
            if (layout === 'map') {
              const g = await page.evaluate(mapGeometry)
              const steps = g.errors.slice(0, -1).map(e => e.step ?? 99)
              const lines = g.errors.map(e => e.line ?? 99)
              ok(layout, at, 'Map: stops on the sideways step', '1 px', Math.max(...steps) <= 1, `${Math.max(...steps).toFixed(1)} px`)
              ok(layout, at, 'Map: line through every centre to the card', '1 px', Math.max(...lines) <= 1, `${Math.max(...lines).toFixed(1)} px`)
            }
            if (layout === 'shelf' && m.shelfOffset !== null) {
              ok(layout, at, 'Shelf: current card in the middle', '2 px', m.shelfOffset <= 2, `${m.shelfOffset.toFixed(1)} px`)
              if (w < 992 && m.hasShelfNeighbours) ok(layout, at, 'Shelf: even peek both sides', '1 px', Math.abs(m.shelfPeek[0] - m.shelfPeek[1]) <= 1, m.shelfPeek.map(x => x?.toFixed(1)).join(' and '))
              if (m.shelfHeights) ok(layout, at, 'Shelf: course card as tall as a lesson card', '1 px', Math.abs(m.shelfHeights[0] - m.shelfHeights[1]) <= 1, m.shelfHeights.map(x => x.toFixed(0)).join(' and '))
            }
            const clipsTop = await page.evaluate(hardClips, { layout, barTop })
            await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight))
            await page.waitForTimeout(80)
            const clipsEnd = await page.evaluate(hardClips, { layout, barTop })
            // Scrolled to the end, content passing under the site bar is the page scrolling, not a cut;
            // under the Map's dock it fades. At scroll 0 nothing may sit under any bar.
            const cut = [...clipsTop.ancestors, ...clipsTop.bars, ...clipsEnd.ancestors,
              ...clipsEnd.bars.filter(x => !/site bar/.test(x) && !(layout === 'map' && /course dock/.test(x)))]
            ok(layout, at, 'Nothing clipped hard', 'none', cut.length === 0, cut.slice(0, 2).join('; ') || 'none')
            if (layout === 'map') {
              const clear = await page.evaluate(() => {
                const card = document.querySelector('[data-stop="card"] [data-face]')
                const dock = document.querySelector('[data-testid="course-dock"]')
                return card && dock ? dock.getBoundingClientRect().top - card.getBoundingClientRect().bottom : null
              })
              if (clear !== null) ok(layout, at, 'Map: card at the end clears the dock', '0 px or more', clear >= 0, `${clear.toFixed(1)} px`)
            }
            if (which === 'chromium' && w !== 320 && (c.name === '4-mid' || c.name === '4-done')) {
              await page.evaluate(() => scrollTo(0, 0))
              await page.screenshot({ path: path.join(SHOTS, `${layout}-${w}-${theme}-${c.name}-top.png`) })
              await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight))
              await page.waitForTimeout(80)
              await page.screenshot({ path: path.join(SHOTS, `${layout}-${w}-${theme}-${c.name}-end.png`) })
            }
          }
          if (theme === 'light' && w === 1440) {
            for (const width of [768, 991, 992]) {
              await page.setViewportSize({ width, height: 900 })
              await openCase(page, server.url, { doc: makeDoc('check-wide', 8, { long: true }), state: 'mid', theme, layout })
              const sw = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)
              ok(layout, `${which} ${width}`, 'Sideways scroll', '0 px', sw <= 0, `${sw} px`)
            }
            await page.setViewportSize({ width: w, height: h })
            await openCase(page, server.url, { doc: makeDoc('check-press', 4), state: 'mid', theme, layout })
            await page.click('[data-testid="course-lesson-lesson-3"]')
            await page.waitForTimeout(300)
            const hash = await page.evaluate(() => location.hash)
            ok(layout, `${which} ${w}`, 'Presses from the course page to a lesson', '1', hash.includes('/lesson/lesson-3'), hash)
          }
          await context.close()
        }
      }
    }
    // The setting: changes the layout with no reload, keeps the standings, survives a reload.
    if (which === 'chromium' && layouts.length === 4) {
      const context = await browser.newContext({ viewport: { width: 1440, height: 900 } })
      const page = await context.newPage()
      const doc = makeDoc('check-setting', 4)
      await openCase(page, server.url, { doc, state: 'mid', theme: 'light', layout: 'map' })
      const before = await page.evaluate(() => [...document.querySelectorAll('[data-stop]')].map(s => `${s.dataset.stop}:${s.dataset.standing ?? ''}`).join(','))
      await page.evaluate(() => { window.__marker = 1; location.hash = '#/settings' })
      await page.waitForSelector('[data-testid="settings-course-layout-board"]', { timeout: 10000 })
      await page.click('[data-testid="settings-course-layout-board"]')
      await page.evaluate(id => { location.hash = `#/course/${id}` }, doc.id)
      await page.waitForSelector('[data-testid="page-course"][data-layout="board"]', { timeout: 10000 })
      const after = await page.evaluate(() => [...document.querySelectorAll('[data-stop]')].map(s => `${s.dataset.stop}:${s.dataset.standing ?? ''}`).join(','))
      const marker = await page.evaluate(() => window.__marker)
      settings.push({ label: 'Changing the setting: same lessons and standing, no reload', pass: after === before && marker === 1, measured: `${after === before ? 'same' : 'different'}, marker ${marker}` })
      await page.reload()
      await page.waitForSelector('[data-testid="page-course"]', { timeout: 20000 })
      const kept = await page.evaluate(() => document.querySelector('[data-testid="page-course"]').dataset.layout)
      settings.push({ label: 'Changing the setting: kept after a reload', pass: kept === 'board', measured: kept })
      await page.evaluate(() => localStorage.setItem('syntax.site.prefs.v1', JSON.stringify({ courseLayout: 'spiral' })))
      await page.reload()
      await page.waitForSelector('[data-testid="page-course"]', { timeout: 20000 })
      const fallback = await page.evaluate(() => document.querySelector('[data-testid="page-course"]').dataset.layout)
      settings.push({ label: 'A saved layout this version does not know shows the Map', pass: fallback === 'map', measured: fallback })
      for (const s of settings) if (!s.pass) fail.push(`setting: ${s.label}: ${s.measured}`)
      await context.close()
    }
    await browser.close()
  }
} finally {
  await server.stop()
}

// ---- Report ----
const lines = []
for (const layout of layouts) {
  const groups = new Map()
  for (const r of results[layout]) {
    const g = groups.get(r.label) ?? { plan: r.plan, runs: 0, failed: [], sample: r.measured }
    g.runs++
    if (r.pass === false) g.failed.push(`${r.scenario}: ${r.measured}`)
    groups.set(r.label, g)
  }
  lines.push(`\n### ${layout}\n`, '| Check | Plan | Runs | Measured |', '|---|---|---|---|')
  for (const [label, g] of groups) lines.push(`| ${label} | ${g.plan} | ${g.runs} | ${g.failed.length ? `${g.failed.length} failed: ${g.failed.slice(0, 2).join('; ')}` : `all pass (e.g. ${g.sample})`} |`)
}
if (settings.length) lines.push('\n### The setting\n', '| Check | Measured |', '|---|---|', ...settings.map(s => `| ${s.label} | ${s.pass ? 'pass' : 'FAIL'}: ${s.measured} |`))
const report = lines.join('\n')
writeFileSync(path.join(SHOTS, 'report.md'), report + '\n')
writeFileSync(path.join(SHOTS, 'results.json'), JSON.stringify({ results, settings }, null, 2))
console.log(report)
console.log(fail.length ? `\n${fail.length} checks failed.` : '\nEvery check passed.')
process.exit(fail.length ? 1 : 0)
