// Measures the course page against plan/design/in-course.md (PR 3): the panel, the page frame and the journey's slot.
// Every number comes from getBoundingClientRect, never by eye.
//
//   node scripts/verify-in-course.mjs                 starts Vite on 5391 and checks Chromium and Firefox
//   BASE_URL=http://127.0.0.1:5189/ node scripts/...  uses a server that is already running
//   BROWSERS=chromium SHOTS=out/dir node scripts/...  one browser; pictures go to SHOTS (default: verify-in-course-shots)
//   LAYOUT=board node scripts/...                     one layout; by default runs all four
//   ONLY=proof|measure|press node scripts/...         one part; by default all three
//
// proof:   breaks the page on purpose, one thing at a time, and fails if the matching check stays quiet.
// measure: every check in every layout, size, theme and case.
// press:   every button on the page, the locks, and the way back from a finished lesson.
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
const parts = process.env.ONLY ? [process.env.ONLY] : ['proof', 'measure', 'press']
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
  const child = spawn(process.execPath, [vite, '--port', '5391', '--strictPort', '--host', '127.0.0.1'], {
    stdio: 'ignore',
    env: { ...process.env, VITE_SYNTAX_SAMPLES: '1' },
  })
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
  // The page scrolls under these, which is fine where they fade it out and a hard cut where they do not.
  const fades = el => {
    for (let at = el, up = 0; at && up < 3; at = at.parentElement, up++) {
      for (const pseudo of [null, '::before', '::after']) {
        const style = getComputedStyle(at, pseudo)
        if (pseudo && style.content === 'none') continue
        if (style.backgroundImage.includes('gradient') || style.maskImage.includes('gradient')) return true
      }
    }
    return false
  }
  const topBarEl = [...document.querySelectorAll('.sx-desk-bar, .sx-phone-header-shell')].find(el => el.getBoundingClientRect().height > 0)
  const bars = [
    ['site bar', topBarEl && (fades(topBarEl) || fades(course.querySelector('.sx-cp-map'))) ? null : topBar],
    ['course dock', dock && fades(dock) ? null : dockBox],
    ['tab bar', barTop === null || fades(document.querySelector('.sx-phone-bottom-fade')) ? null : { left: 0, right: innerWidth, top: barTop, bottom: innerHeight }],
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
  // The saved state is written from a page where the app is not running, or the app could write over it.
  await page.goto(`${base}package.json`)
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
  await page.waitForSelector('[data-testid="page-course"]', { timeout: 20000 })
  await page.evaluate(t => { document.documentElement.dataset.theme = t }, theme)
  await page.evaluate(() => document.fonts?.ready)
  await page.waitForTimeout(200)
  // The page slides in as it opens. Measure it once it is still.
  await page.waitForFunction(() => document.getAnimations().every(a =>
    a.playState !== 'running' || a.effect.getComputedTiming().iterations === Infinity), null, { timeout: 5000 })
}

/** Every measured check on the course page as it stands now. `report` gets each result. */
async function checkPage(page, report, { layout, at, w, h, lessons, state }) {
  const barTop = await page.evaluate(phoneBarTop)
  const m = await page.evaluate(measure, { layout, barTop })
  const wantTop = w >= 992 ? 88 : 64
  report(layout, at, 'Top of the panel at scroll 0', `${wantTop}`, Math.abs(m.aboutTop - wantTop) <= 1, m.aboutTop)
  if (w < 992) report(layout, at, 'Course name visible at scroll 0', 'yes', m.titleVisible, m.titleVisible)
  report(layout, at, 'Sideways scroll', '0 px', m.sideways === 0, `${m.sideways} px`)
  report(layout, at, 'Layout as chosen', layout, m.layouts.every(x => x === layout), m.layouts.join(', '))
  report(layout, at, 'Every lesson, then the card last', `${lessons} + card`, m.stops.length === lessons + 1 && m.stops.at(-1) === 'card', `${m.stops.length - 1} + ${m.stops.at(-1)}`)
  report(layout, at, 'Names crossing a picture, tick or name', 'none', m.crossings === 0, m.crossings)
  report(layout, at, 'Names cut off', 'none', m.clipped === 0, m.clipped)
  if (m.edge !== null) report(layout, at, 'Stops 16 px or more from the edge', '16 px', m.edge >= 15.5, `${m.edge.toFixed(1)} px`)
  report(layout, at, 'One button', '1', m.keys === 1, m.keys)
  if (w < 992 && h >= 640 && state !== 'done') report(layout, at, 'Button whole above the tab bar, first view', 'yes', m.keyAboveBar, m.keyRect ? `bottom ${m.keyRect.bottom.toFixed(0)}, bar ${m.barTop?.toFixed(0)}` : 'none')
  report(layout, at, 'No "Level", "Lessons 1 to" or spinning ring', 'none', !m.words.level && !m.words.lessonsTo && m.spinning === 0, JSON.stringify({ ...m.words, spinning: m.spinning }))
  if (m.keyColours) report(layout, at, 'Button label contrast', '4.5 : 1', contrast(...m.keyColours) >= 4.5, contrast(...m.keyColours).toFixed(2))
  if (layout === 'map') {
    const g = await page.evaluate(mapGeometry)
    const steps = g.errors.slice(0, -1).map(e => e.step ?? 99)
    const lines = g.errors.map(e => e.line ?? 99)
    report(layout, at, 'Map: stops on the sideways step', '1 px', Math.max(...steps) <= 1, `${Math.max(...steps).toFixed(1)} px`)
    report(layout, at, 'Map: line through every centre to the card', '1 px', Math.max(...lines) <= 1, `${Math.max(...lines).toFixed(1)} px`)
  }
  if (layout === 'shelf' && m.shelfOffset !== null) {
    report(layout, at, 'Shelf: current card in the middle', '2 px', m.shelfOffset <= 2, `${m.shelfOffset.toFixed(1)} px`)
    if (w < 992 && m.hasShelfNeighbours) report(layout, at, 'Shelf: even peek both sides', '1 px', Math.abs(m.shelfPeek[0] - m.shelfPeek[1]) <= 1, m.shelfPeek.map(x => x?.toFixed(1)).join(' and '))
    if (m.shelfHeights) report(layout, at, 'Shelf: course card as tall as a lesson card', '1 px', Math.abs(m.shelfHeights[0] - m.shelfHeights[1]) <= 1, m.shelfHeights.map(x => x.toFixed(0)).join(' and '))
  }
  const clipsTop = await page.evaluate(hardClips, { layout, barTop })
  await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight))
  await page.waitForTimeout(80)
  const clipsEnd = await page.evaluate(hardClips, { layout, barTop })
  const cut = [...clipsTop.ancestors, ...clipsTop.bars, ...clipsEnd.ancestors, ...clipsEnd.bars]
  report(layout, at, 'Nothing clipped hard', 'none', cut.length === 0, cut.slice(0, 2).join('; ') || 'none')
  // At the bottom of the page the last stop is clear of everything that floats.
  const clear = await page.evaluate(barTop => {
    const card = document.querySelector('[data-stop="card"]').getBoundingClientRect().bottom
    const dock = document.querySelector('[data-testid="course-dock"]')?.getBoundingClientRect().top
    return Math.min(dock ?? Infinity, barTop ?? Infinity, innerHeight) - card
  }, barTop)
  report(layout, at, 'Card at the end clear of the dock and the tab bar', '0 px or more', clear >= 0, `${clear.toFixed(1)} px`)
  const locks = await page.evaluate(() => {
    const stops = [...document.querySelectorAll('[data-stop]')].filter(stop => stop.dataset.standing)
    return {
      wrong: stops.filter((stop, i) => {
        const before = stops[i - 1]
        const shouldLock = i > 0 && before.dataset.standing !== 'finished' && !['finished', 'current', 'opened'].includes(stop.dataset.standing)
        return shouldLock !== (stop.dataset.standing === 'locked')
      }).length,
      bare: stops.filter(stop => stop.dataset.standing === 'locked' && !stop.querySelector('[data-face] svg')).length,
      locked: stops.filter(stop => stop.dataset.standing === 'locked').length,
    }
  })
  report(layout, at, 'Locked until the one before is finished, and shows a lock', 'all', locks.wrong === 0 && locks.bare === 0, `${locks.locked} locked, ${locks.wrong} wrong, ${locks.bare} without a lock`)
}

// ---- Proof: a check that cannot fail proves nothing ----
// Each entry breaks one thing. The check must pass before and fail after.
const SABOTAGE = [
  ['Top of the panel at scroll 0', 'board', 390, '[data-testid="course-about"] { top: 88px !important }'],
  ['Course name visible at scroll 0', 'board', 390, '[data-testid="course-title"] { transform: translateY(-120px) }'],
  ['Sideways scroll', 'board', 390, '[data-testid="course-journey"] { width: 150vw !important }'],
  ['One button', 'board', 390, null, () => {
    const key = document.querySelector('[data-testid="course-primary-action"]')
    key.after(key.cloneNode(true))
  }],
  ['Every lesson, then the card last', 'board', 390, null, () => document.querySelector('[data-stop="card"]').parentElement.prepend(document.querySelector('[data-stop="card"]'))],
  ['Names crossing a picture, tick or name', 'map', 1440, '[data-name] { transform: translateY(-70px) }'],
  ['Names cut off', 'board', 390, '[data-name] { overflow: hidden; height: 12px }'],
  ['Stops 16 px or more from the edge', 'board', 390, '[data-testid="course-journey"] { margin-left: -12px !important }'],
  ['Button whole above the tab bar, first view', 'board', 390, '[data-testid="course-primary-action"] { transform: translateY(420px) }'],
  ['Button label contrast', 'board', 1440, '[data-testid="course-primary-action"] > span { color: #d08040 !important }'],
  ['No "Level", "Lessons 1 to" or spinning ring', 'board', 1440, null, () => document.querySelector('[data-testid="course-title"]').append(' Level 1')],
  ['Map: stops on the sideways step', 'map', 1440, '[data-testid="course-journey"] li:nth-child(2) { translate: 60px 0 !important }'],
  ['Map: line through every centre to the card', 'map', 1440, '.sx-cp-map-line { transform: translateY(9px) }'],
  ['Shelf: current card in the middle', 'shelf', 390, null, () => {
    const row = document.querySelector('.sx-cp-shelf-row')
    row.style.scrollSnapType = 'none'
    row.scrollLeft += 25
  }],
  ['Shelf: even peek both sides', 'shelf', 390, '.sx-cp-shelf-card.is-current { margin-right: 14px }'],
  ['Shelf: course card as tall as a lesson card', 'shelf', 1440, '[data-stop="card"] { min-height: 340px !important }'],
  ['Nothing clipped hard', 'board', 1440, '[data-testid="course-journey"] { overflow: hidden }'],
  ['Nothing clipped hard', 'shelf', 390, '.sx-cp-shelf-row { mask-image: none !important }'],
  ['Nothing clipped hard', 'map', 390, '.sx-cp-dock::before, .sx-cp-dock::after { content: none !important }'],
  ['Card at the end clear of the dock and the tab bar', 'map', 390, '.sx-cp-map ol { padding-bottom: 0 !important }'],
  ['Locked until the one before is finished, and shows a lock', 'board', 1440, '', () => { document.querySelector('[data-standing="locked"]').dataset.standing = 'new' }],
]
async function prove(browser, which) {
  for (const [label, layout, w, css, act] of SABOTAGE) {
    const h = w === 1440 ? 900 : 844
    const context = await browser.newContext({ viewport: { width: w, height: h } })
    const page = await context.newPage()
    const read = async () => {
      const seen = []
      await checkPage(page, (_, __, name, ___, pass, measured) => { if (name === label) seen.push({ pass: Boolean(pass), measured }) }, { layout, at: '', w, h, lessons: 4, state: 'mid' })
      return seen[0] ?? { pass: null, measured: 'not run' }
    }
    await openCase(page, server.url, { doc: makeDoc('check-proof', 4), state: 'mid', theme: 'light', layout })
    const before = await read()
    await page.evaluate(() => scrollTo(0, 0))
    if (css) await page.addStyleTag({ content: css })
    if (act) await page.evaluate(act)
    await page.waitForTimeout(150)
    const after = await read()
    const caught = before.pass === true && after.pass === false
    proofs.push({ label, how: css || 'changed in the page', which, layout, before: before.measured, after: after.measured, caught })
    if (!caught) fail.push(`proof: "${label}" in ${which} ${layout} ${w}: before ${before.measured}, after ${after.measured}`)
    await context.close()
  }
}

// ---- Press: every button, as a person would ----
async function press(browser, which) {
  for (const layout of layouts) for (const [w, h] of [[1440, 900], [390, 844]]) {
    const context = await browser.newContext({ viewport: { width: w, height: h } })
    const page = await context.newPage()
    const errors = []
    page.on('pageerror', error => { if (!/dynamically imported module/.test(error.message)) errors.push(error.message) })
    const at = `${which} ${w}`
    const t = id => `[data-testid="${id}"]`
    const doc = makeDoc('check-press', 4)
    const open = (state = 'mid', extra = {}) => openCase(page, server.url, { doc, state, theme: 'light', layout, extra })
    const hash = () => page.evaluate(() => decodeURIComponent(location.hash))
    const notice = async () => (await page.waitForSelector(t('site-notice'), { timeout: 3000 }).catch(() => null))?.innerText() ?? 'no notice'
    const step = async (label, plan, run) => {
      let pass = false
      let measured
      try {
        const result = await run()
        pass = result[0]
        measured = result[1]
      } catch (error) {
        measured = error.message.split('\n')[0]
      }
      ok(layout, at, label, plan, pass, measured)
    }
    const goes = async (selector, to) => {
      await page.click(selector)
      await page.waitForFunction(to => decodeURIComponent(location.hash).endsWith(to), to, { timeout: 4000 }).catch(() => {})
      const now = await hash()
      return [now.endsWith(to), now]
    }

    await step('Press: the dots open a whole menu right under them', 'yes', async () => {
      await open()
      await page.click(t('course-more'))
      await page.waitForTimeout(350)
      const menu = await page.evaluate(() => {
        const dots = document.querySelector('[data-testid="course-more"]').getBoundingClientRect()
        const panel = document.querySelector('[data-testid="course-more-menu"]')
        const box = panel.getBoundingClientRect()
        const seen = [...panel.querySelectorAll('[role="menuitem"]')].every(item => {
          const r = item.getBoundingClientRect()
          const y = r.top + r.height / 2
          return [r.left + 3, r.left + r.width / 2, r.right - 3].every(x => item.contains(document.elementFromPoint(x, y)))
        })
        return { gap: box.top - dots.bottom, seen, inside: box.left >= 0 && box.right <= innerWidth && box.bottom <= innerHeight }
      })
      return [menu.gap >= 0 && menu.gap <= 12 && menu.seen && menu.inside, `${menu.gap.toFixed(0)} px under, ${menu.seen ? 'whole' : 'cut'}`]
    })
    await step('Press: Escape closes the menu and the dots keep the focus', 'yes', async () => {
      await page.keyboard.press('Escape')
      await page.waitForTimeout(350)
      const now = await page.evaluate(() => [Boolean(document.querySelector('[data-testid="course-more-menu"]')), document.activeElement.dataset.testid])
      return [!now[0] && now[1] === 'course-more', now.join(', ')]
    })
    await step('Press: Remove from Library asks first, then removes', 'Library', async () => {
      await page.click(t('course-more'))
      await page.click(t('course-remove-from-library'))
      const dialog = page.locator(t('course-remove-dialog'))
      await dialog.getByRole('button', { name: 'Cancel' }).click()
      await dialog.waitFor({ state: 'detached', timeout: 3000 })
      await page.click(t('course-more'))
      await page.click(t('course-remove-from-library'))
      await dialog.getByRole('button', { name: 'Remove' }).click()
      await page.waitForFunction(() => location.hash.endsWith('/library'), null, { timeout: 4000 })
      return [true, await notice()]
    })
    await step('Press: a locked lesson says what opens it', 'stays, with a message', async () => {
      await open()
      await page.click(t('course-lesson-lesson-3'))
      const said = await notice()
      return [said.includes('Finish Lesson 2') && !(await hash()).includes('/lesson/'), said]
    })
    await step('Press: Enter on a locked lesson says the same', 'stays, with a message', async () => {
      await open()
      await page.focus(t('course-lesson-lesson-4'))
      await page.keyboard.press('Enter')
      const said = await notice()
      return [said.includes('Finish Lesson 3') && !(await hash()).includes('/lesson/'), said]
    })
    await step("Press: a locked lesson's address is refused, and opens nothing", 'a page with a way back', async () => {
      await open()
      await page.goto(`${server.url}#/course/${doc.id}/lesson/lesson-4`)
      await page.reload()
      await page.waitForSelector(t('page-lesson-locked'), { timeout: 8000 })
      const words = (await page.innerText(t('page-lesson-locked'))).replace(/\s+/g, ' ')
      const last = await page.evaluate(id => JSON.parse(localStorage.getItem('syntax.site.progress.v1'))[id].lastOpenedLessonId, doc.id)
      await page.click(t('lesson-locked-back'))
      await page.waitForSelector(t('page-course'), { timeout: 4000 })
      const still = await page.getAttribute(t('course-lesson-lesson-4'), 'data-standing')
      return [last === 'lesson-2' && still === 'locked', `"${words}" then ${still}`]
    })
    await step('Press: later progress made before the locks is kept open', 'opens', async () => {
      const later = { version: 2, spent: 0, visits: { 'page-1': { phase: 'passed', answer: null, misses: 0, repeat: 0, note: '' }, 'page-2': { phase: 'read', answer: null, misses: 0, repeat: 0, note: '' } } }
      await open('new', { 'syntax.lesson.loop.v1': JSON.stringify({ [`${doc.id}/lesson-4`]: later }) })
      return goes(t('course-lesson-lesson-4'), '/lesson/lesson-4')
    })
    await step('Press: a finished lesson opens again', '1 press', async () => { await open(); return goes(t('course-lesson-lesson-1'), '/lesson/lesson-1') })
    await step('Press: the current lesson opens', '1 press', async () => { await open(); return goes(t('course-lesson-lesson-2'), '/lesson/lesson-2') })
    await step('Press: Continue', '1 press', async () => { await open(); return goes(t('course-primary-action'), '/lesson/lesson-2') })
    await step('Press: Start', '1 press', async () => { await open('new'); return goes(t('course-primary-action'), '/lesson/lesson-1') })
    await step('Press: the card before it is earned', 'stays, with a message', async () => {
      await open()
      await page.click(t('course-card'))
      const said = await notice()
      return [said.includes('Finish all 4 lessons'), said]
    })
    await step('Press: the earned card', 'Library', async () => { await open('done'); return goes(t('course-card'), '/library') })
    await step('Press: See Your Card', 'Library', async () => { await open('done'); return goes(t('course-primary-action'), '/library') })
    await step('Press: Go Through It Again', 'lesson 1', async () => { await open('done'); return goes(t('course-again'), '/lesson/lesson-1') })
    await step('Press: Turn On', 'the lessons come back', async () => {
      await open('mid', { enabled: 'false' })
      await page.click(t('course-primary-action'))
      await page.waitForSelector(t('course-journey'), { timeout: 4000 })
      return [true, await notice()]
    })
    await step('Press: Back to Library, with no lessons', 'Library', async () => {
      await openCase(page, server.url, { doc: makeDoc('check-none', 0), state: 'new', theme: 'light', layout })
      return goes(t('course-empty-back'), '/library')
    })
    const sample = 'sample-springs-and-pendulums'
    const openSample = async () => {
      await open()
      await page.goto(`${server.url}#/course/${sample}`)
      await page.waitForSelector(`${t('page-course')}[data-standing="not-added"]`, { timeout: 8000 })
    }
    await step('Press: Add to Library', 'added, with a message', async () => {
      await openSample()
      await page.click(t('course-more'))
      await page.click(t('course-add-to-library'))
      await page.waitForSelector(`${t('page-course')}[data-standing="not-started"]`, { timeout: 4000 })
      return [true, (await notice()).replace(/\s+/g, ' ')]
    })
    await step('Press: Add and Start', '1 press', async () => { await openSample(); return goes(t('course-primary-action'), `/course/${sample}/lesson/${await page.evaluate(() => document.querySelector('[data-stop]').dataset.stop)}`) })
    if (layout === 'shelf' && w === 1440) {
      await step('Press: Next and Back slide the shelf by a card', 'there and back', async () => {
        await open()
        const left = () => page.evaluate(() => Math.round(document.querySelector('.sx-cp-shelf-row').scrollLeft))
        const start = await left()
        await page.getByRole('button', { name: 'Next', exact: true }).click()
        await page.waitForTimeout(900)
        const there = await left()
        await page.locator('.sx-cp-shelf-nav').getByRole('button', { name: 'Back' }).click()
        await page.waitForTimeout(900)
        const back = await left()
        return [there > start + 100 && Math.abs(back - start) <= 2, `${start}, ${there}, ${back}`]
      })
    }
    for (const motion of ['no-preference', 'reduce']) {
      await step(`Back from a finished lesson${motion === 'reduce' ? ', motion reduced' : ''}`, motion === 'reduce' ? 'simply there' : 'tick lands, next one opens, once', async () => {
        await page.emulateMedia({ reducedMotion: motion })
        await open()
        await goes(t('course-primary-action'), '/lesson/lesson-2')
        await page.waitForTimeout(300)
        await page.evaluate(async id => {
          const store = await import('/src/site/courses/deviceStore.ts')
          store.markCourseLessonFinished(id, 'lesson-2', 4)
        }, doc.id)
        await page.evaluate(id => { location.hash = `#/course/${id}` }, doc.id)
        await page.waitForSelector(t('page-course'), { timeout: 4000 })
        await page.waitForTimeout(60)
        const moving = await page.evaluate(() => {
          const own = document.getAnimations().filter(a => /^sx-cp-/.test(a.animationName ?? ''))
          const props = new Set(own.flatMap(a => a.effect.getKeyframes().flatMap(f => Object.keys(f))))
          for (const k of ['offset', 'computedOffset', 'easing', 'composite']) props.delete(k)
          return { n: own.length, props: [...props].sort(), endless: own.some(a => a.effect.getComputedTiming().iterations === Infinity) }
        })
        if (motion === 'no-preference' && SHOTS) for (const ms of [0, 250, 250, 250, 250, 250, 600]) {
          await page.waitForTimeout(ms)
          frames[`${which}-${layout}-${w}`] = (frames[`${which}-${layout}-${w}`] ?? 0) + 1
          await page.screenshot({ path: path.join(SHOTS, `back-${which}-${layout}-${w}-${frames[`${which}-${layout}-${w}`]}.png`) })
        }
        await page.waitForTimeout(1200)
        const end = await page.evaluate(() => ({
          standing: [...document.querySelectorAll('[data-stop]')].map(x => x.dataset.standing).filter(Boolean).join(' '),
          left: document.getAnimations().filter(a => /^sx-cp-/.test(a.animationName ?? '') && a.playState === 'running').length,
        }))
        const allowed = moving.props.every(x => ['transform', 'opacity', 'scale', 'strokeDashoffset', 'outlineColor'].includes(x))
        const played = motion === 'reduce' ? moving.n === 0 : moving.n >= 4 && !moving.endless && allowed
        return [played && end.left === 0 && end.standing === 'finished finished current locked', `${moving.n} moves (${moving.props.join(', ')}), then ${end.standing}`]
      })
    }
    ok(layout, at, 'Errors on the page while pressing', 'none', errors.length === 0, errors[0] ?? 'none')
    await context.close()
  }
}

const server = await startServer()
const fail = []
const proofs = []
const frames = {}
const ok = (layout, scenario, label, plan, pass, measured) => {
  check(results[layout], scenario, label, plan, pass, measured)
  if (pass === false) fail.push(`${layout}: ${label} (${scenario}): ${measured}`)
}
try {
  for (const which of BROWSERS) {
    const browser = await (which === 'firefox' ? firefox : chromium).launch()
    if (parts.includes('proof')) await prove(browser, which)
    if (parts.includes('press')) await press(browser, which)
    if (parts.includes('measure')) for (const layout of layouts) {
      for (const [w, h] of SIZES) {
        for (const theme of ['light', 'dark']) {
          const context = await browser.newContext({ viewport: { width: w, height: h } })
          const page = await context.newPage()
          for (const c of cases()) {
            const at = `${which} ${w} ${theme} ${c.name}`
            await openCase(page, server.url, { doc: c.doc, state: c.state, theme, layout })
            await checkPage(page, ok, { layout, at, w, h, lessons: c.lessons, state: c.state })
            if (w !== 320 && (c.name === '4-mid' || c.name === '4-done')) {
              await page.evaluate(() => scrollTo(0, 0))
              await page.screenshot({ path: path.join(SHOTS, `${which}-${layout}-${w}-${theme}-${c.name}-top.png`) })
              await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight))
              await page.waitForTimeout(80)
              await page.screenshot({ path: path.join(SHOTS, `${which}-${layout}-${w}-${theme}-${c.name}-end.png`) })
            }
          }
          if (theme === 'light' && w === 1440) {
            for (const width of [768, 991, 992]) {
              await page.setViewportSize({ width, height: 900 })
              await openCase(page, server.url, { doc: makeDoc('check-wide', 8, { long: true }), state: 'mid', theme, layout })
              const sw = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)
              ok(layout, `${which} ${width}`, 'Sideways scroll', '0 px', sw <= 0, `${sw} px`)
            }
          }
          await context.close()
        }
      }
    }
    // The setting: changes the layout with no reload, keeps the standings, survives a reload.
    if (parts.includes('measure') && layouts.length === 4) {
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
      settings.push({ which, label: 'Changing the setting: same lessons and standing, no reload', pass: after === before && marker === 1, measured: `${after === before ? 'same' : 'different'}, marker ${marker}` })
      await page.reload()
      await page.waitForSelector('[data-testid="page-course"]', { timeout: 20000 })
      const kept = await page.evaluate(() => document.querySelector('[data-testid="page-course"]').dataset.layout)
      settings.push({ which, label: 'Changing the setting: kept after a reload', pass: kept === 'board', measured: kept })
      await page.evaluate(() => localStorage.setItem('syntax.site.prefs.v1', JSON.stringify({ courseLayout: 'spiral' })))
      await page.reload()
      await page.waitForSelector('[data-testid="page-course"]', { timeout: 20000 })
      const fallback = await page.evaluate(() => document.querySelector('[data-testid="page-course"]').dataset.layout)
      settings.push({ which, label: 'A saved layout this version does not know shows the Map', pass: fallback === 'map', measured: fallback })
      for (const s of settings.filter(s => s.which === which)) if (!s.pass) fail.push(`setting ${which}: ${s.label}: ${s.measured}`)
      await context.close()
    }
    await browser.close()
  }
} finally {
  await server.stop()
}

// ---- Report ----
const lines = []
if (proofs.length) lines.push('\n### Proof: each check notices a page broken on purpose\n', '| Check | Where | Before | Broken | Noticed |', '|---|---|---|---|---|', ...proofs.map(x => `| ${x.label} | ${x.which} ${x.layout} | ${x.before} | ${x.after} | ${x.caught ? 'yes' : 'NO'} |`))
for (const layout of layouts) {
  if (!results[layout].length) continue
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
if (settings.length) lines.push('\n### The setting\n', '| Check | Measured |', '|---|---|', ...settings.map(s => `| ${s.which}: ${s.label} | ${s.pass ? 'pass' : 'FAIL'}: ${s.measured} |`))
const report = lines.join('\n')
writeFileSync(path.join(SHOTS, 'report.md'), report + '\n')
writeFileSync(path.join(SHOTS, 'results.json'), JSON.stringify({ results, settings, proofs, fail }, null, 2))
console.log(report)
console.log(fail.length ? `\n${fail.length} checks failed.` : '\nEvery check passed.')
process.exit(fail.length ? 1 : 0)
