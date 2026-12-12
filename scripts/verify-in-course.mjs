// Measures the course page against plan/design/in-course.md (PR 3) and the journey's alignment rules.
// Every number comes from getBoundingClientRect, never by eye.
//
//   node scripts/verify-in-course.mjs                 starts Vite on 5391 and checks Chromium and Firefox
//   BASE_URL=http://127.0.0.1:5189/ node scripts/...  uses a server that is already running
//   BROWSERS=chromium SHOTS=out/dir node scripts/...  one browser; pictures go to SHOTS (default: verify-in-course-shots)
//
// It exits 1 when any check fails and prints a table for the pull request.
import { spawn } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { chromium, firefox } from 'playwright-core'

const BROWSERS = (process.env.BROWSERS || 'chromium,firefox').split(',')
const SHOTS = process.env.SHOTS || 'verify-in-course-shots'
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
const LONG = 'What Happens to the Energy of a Heavy Pendulum When You Let It Swing for an Hour?'.slice(0, 80)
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
    place: { key: `${doc.id}/${ids[at]}`, value: { state: { order: pages, script: pages, index: 2 }, answers: {} } },
  }
}

function cases() {
  const out = []
  for (const n of [1, 3, 4, 8, 24]) {
    for (const state of ['new', 'mid', 'done']) {
      out.push({ name: `${n}-${state}`, doc: makeDoc(`check-${n}-${state}`, n, { long: true }), state, lessons: n })
    }
  }
  return out
}

// ---- What the page measures in itself ----
function measure() {
  const r = el => {
    const b = el.getBoundingClientRect()
    return { left: b.left, top: b.top, right: b.right, bottom: b.bottom, width: b.width, height: b.height }
  }
  const overlap = (a, b) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > 0.5 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 0.5
  const about = document.querySelector('[data-testid="course-about"]')
  const title = document.querySelector('[data-testid="course-title"]')
  const key = document.querySelector('[data-testid="course-primary-action"]')
  const bar = document.querySelector('.sx-phone-bottom-bar')
  const barTop = bar && getComputedStyle(bar).display !== 'none' && bar.getBoundingClientRect().height > 0 ? bar.getBoundingClientRect().top : innerHeight
  const tiles = [...document.querySelectorAll('[data-testid="course-journey"] [data-tile]')]
  const zones = [...document.querySelectorAll('[data-testid="course-journey"] .sx-jr-zone')]
  const words = [...document.querySelectorAll('[data-testid="course-journey"] .sx-jr-words')]
  const names = [...document.querySelectorAll('[data-testid="course-journey"] .sx-jr-name')]
  const marks = [...document.querySelectorAll('[data-testid="course-journey"] .sx-jr-halo')]
  const journey = document.querySelector('[data-testid="course-journey"]')
  const swing = journey ? parseFloat(getComputedStyle(journey).getPropertyValue('--jr-amp')) : 0
  // A plate's centre sideways; its face's centre up and down (the card has no face, so its plate).
  const centres = tiles.map(t => {
    const b = r(t), f = t.querySelector('.sx-jr-face')
    const fb = f ? r(f) : b
    return { x: b.left + b.width / 2, y: fb.top + fb.height / 2 }
  })
  const zoneMid = zones.map(z => { const b = r(z); return b.left + b.width / 2 })
  const waveErr = Math.max(0, ...centres.map((c, i) => Math.abs(c.x - (zoneMid[i] + swing * Math.sin((i * Math.PI) / 2)))))
  const steps = centres.slice(1).map((c, i) => c.y - centres[i].y)
  const stepErr = steps.length ? Math.max(...steps) - Math.min(...steps) : 0
  const lefts = words.map(w => r(w).left)
  const leftErr = lefts.length ? Math.max(...lefts) - Math.min(...lefts) : 0
  const centreErr = Math.max(0, ...words.map((w, i) => Math.abs(r(w).top + r(w).height / 2 - (centres[i]?.y ?? 0))))
  const faces = tiles.map(t => r(t.querySelector('.sx-jr-face') ?? t.querySelector('.sx-jr-card') ?? t))
  const markErr = marks.length
    ? Math.max(...marks.map(m => {
        const b = r(m), f = r(m.parentElement.querySelector('.sx-jr-face'))
        // The halo's box runs 1 px under the face to cover its lower edge's top; centre it on the face sideways, and equal on top and sides.
        return Math.max(Math.abs(b.left + b.width / 2 - (f.left + f.width / 2)), Math.abs((f.top - b.top) - (f.left - b.left)))
      }))
    : 0
  const semas = [...document.querySelectorAll('[data-testid="course-journey"] .sx-jr-sema')].map(r)
  let crossings = 0
  words.forEach((w, i) => {
    const wb = r(w)
    faces.forEach(f => { if (overlap(wb, f)) crossings++ })
    marks.forEach(m => { if (overlap(wb, r(m))) crossings++ })
    semas.forEach(m => { if (overlap(wb, m)) crossings++ })
    words.forEach((o, j) => { if (j > i && overlap(wb, r(o))) crossings++ })
  })
  const clipped = names.filter(n => n.scrollHeight > n.clientHeight + 1 || n.scrollWidth > n.clientWidth + 1).length
  const edge = Math.min(innerWidth - Math.max(0, ...words.map(w => r(w).right)), ...faces.map(f => f.left), ...marks.map(m => r(m).left), ...semas.map(m => m.left))
  const text = document.querySelector('[data-testid="page-course"]')?.innerText ?? ''
  const spinning = document.getAnimations().filter(a => {
    const t = a.effect?.target
    return t && t.closest?.('[data-testid="page-course"]') && !t.closest('.sx-jr-sema') && a.effect.getComputedTiming().iterations === Infinity
  }).length
  const keyStyle = key ? getComputedStyle(key.firstElementChild) : null
  return {
    aboutTop: about ? Math.round(r(about).top) : null,
    journeyTop: journey ? Math.round(r(journey).top) : null,
    titleVisible: title ? r(title).top >= 0 && r(title).bottom <= barTop : false,
    keyAboveBar: key ? r(key).top >= 0 && r(key).bottom <= barTop : null,
    sideways: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    tiles: tiles.length,
    waveErr, stepErr, leftErr, centreErr, markErr, crossings, clipped, edge,
    words: { level: /\bLevel\b/.test(text), lessonsTo: /Lessons \d+ to/.test(text) },
    spinning,
    keyColours: keyStyle ? [keyStyle.backgroundColor, keyStyle.color] : null,
    barTop,
  }
}

// ---- Colour ----
const toRgb = s => s.match(/[\d.]+/g).slice(0, 3).map(Number)
const lum = ([r, g, b]) => [r, g, b].map(c => c / 255).map(c => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)).reduce((s, c, i) => s + c * [0.2126, 0.7152, 0.0722][i], 0)
const contrast = (a, b) => { const x = lum(toRgb(a)), y = lum(toRgb(b)); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05) }

// ---- Run ----
const SIZES = [[1440, 900], [390, 844], [320, 640]]
const results = []
const fail = []
const check = (label, ok, detail) => { results.push({ label, ok, detail }); if (!ok) fail.push(`${label}: ${detail}`) }

async function openCase(page, base, { doc, state, theme, extra = {} }) {
  const { progress, place } = progressFor(doc, state)
  await page.goto(base)
  await page.evaluate(({ rec, progress, place, theme, extra }) => {
    localStorage.clear()
    sessionStorage.clear()
    // Dev starts a demo on a first visit, which sets this device's courses aside. Say it was left.
    localStorage.setItem('syntax.demo.left.v1', '1')
    localStorage.setItem('syntax.site.extensions.v1', JSON.stringify([rec]))
    if (progress) localStorage.setItem('syntax.site.progress.v1', JSON.stringify({ [rec.id]: progress }))
    if (place) localStorage.setItem('syntax.lesson.loop.v1', JSON.stringify({ [place.key]: place.value }))
    localStorage.setItem('syntax.color-mode.v1', theme)
    for (const [k, v] of Object.entries(extra)) localStorage.setItem(k, v)
  }, { rec: record(doc, extra.enabled !== 'false'), progress, place, theme, extra: Object.fromEntries(Object.entries(extra).filter(([k]) => k !== 'enabled')) })
  await page.goto(`${base}#/course/${doc.id}`)
  await page.reload()
  await page.waitForSelector('[data-testid="page-course"]', { timeout: 20000 })
  await page.evaluate(t => { document.documentElement.dataset.theme = t }, theme)
  await page.evaluate(() => document.fonts?.ready)
  await page.waitForTimeout(250)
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
          check(`Tiles on the wave (${at})`, m.waveErr <= 1, `${m.waveErr.toFixed(2)}px off`)
          // 3.2 lets a row grow with its name and gives the current row room for Sema, so the step is reported, not judged.
          results.push({ label: `Step spread, reported (${at})`, ok: true, detail: `${m.stepErr.toFixed(1)}px` })
          check(`Names on one left edge (${at})`, m.leftErr <= 1, `${m.leftErr.toFixed(2)}px spread`)
          check(`Names centred on tiles (${at})`, m.centreErr <= 2, `${m.centreErr.toFixed(2)}px off`)
          check(`Halo even around the current tile (${at})`, m.markErr <= 1, `${m.markErr.toFixed(2)}px off`)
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
            const rows = document.querySelectorAll('[data-testid="course-journey"] .sx-jr-words')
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
