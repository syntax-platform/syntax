// The course page mockup. A picture of the plan in course-page.md, not product code.
/* global COURSES */
'use strict'

const ART = '../in-course/art/'
const $ = (sel, root = document) => root.querySelector(sel)
const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel))
const EASE = 'cubic-bezier(0.2, 0.8, 0.2, 1)'
const SPRING = 'cubic-bezier(0.3, 1.35, 0.45, 1)'
const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

const ICON = {
  check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
  lock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="11" width="14" height="10" rx="2.5"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>',
  spark: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2.5l2.2 6.3 6.3 2.2-6.3 2.2L12 19.5l-2.2-6.3L3.5 11l6.3-2.2z"/></svg>',
  search: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/></svg>',
  menu: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M5 7h14M5 12h10M5 17h14"/></svg>',
  back: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><path d="M19 12H5M11 6l-6 6 6 6"/></svg>',
  dots: '<svg viewBox="0 0 24 24" fill="currentColor"><circle cx="6" cy="12" r="1.9"/><circle cx="12" cy="12" r="1.9"/><circle cx="18" cy="12" r="1.9"/></svg>',
  home: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M4 10.5L12 4l8 6.5V20h-5v-6H9v6H4z"/></svg>',
  lib: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M5 4v16M10 4v16M15 5l4 15"/></svg>',
  me: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="8.5" r="3.8"/><path d="M4.5 20c1.4-3.6 4.2-5.2 7.5-5.2s6.1 1.6 7.5 5.2"/></svg>',
}

const state = {
  size: window.innerWidth >= 900 ? 'desk' : 'phone',
  theme: window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light',
  standing: 'part',
  count: '4',
  map: 'wide',
  view: 'library',
  key: 'sound',
}

// ---------- Reading a course ----------
function courseOf(key) {
  return COURSES.find(c => c.key === key) || COURSES[0]
}
function lessonsOf(course) {
  if (state.count !== '8') return course.lessons
  const other = COURSES[(COURSES.indexOf(course) + 1) % COURSES.length]
  return course.lessons.concat(other.lessons)
}
function reading(course, standing = state.standing) {
  const lessons = lessonsOf(course)
  const n = lessons.length
  const finished = standing === 'new' ? 0 : standing === 'done' ? n : Math.floor(n / 2)
  return {
    lessons: lessons.map((lesson, i) => ({
      ...lesson,
      number: i + 1,
      standing: i < finished ? 'finished' : i === finished ? 'current' : 'locked',
      page: standing === 'part' && i === finished ? 3 : null,
    })),
    n,
    finished,
    done: finished === n,
  }
}
function greeting(r) {
  if (r.done) return 'You finished every lesson. Well done.'
  if (r.finished === 0) return 'Good pick. Start whenever you are ready.'
  const left = r.n - r.finished
  if (left === 1) return 'Welcome back. Just one lesson left.'
  if (r.finished * 2 === r.n) return 'Welcome back. You are halfway there.'
  return `Nice going. ${r.finished} down, ${left} to go.`
}
const WORDS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight']
const hueOf = course => (state.theme === 'dark' ? course.colour[1] : course.colour[0])

// The wide Map is a desk drawing. A phone keeps the road down the screen.
const isWide = () => state.size === 'desk' && state.map === 'wide'

// ---------- Drawing ----------
const dev = $('#dev')
const scr = $('#scr')
const topBar = $('#top')
const sheet = $('#sheet')

function stepsHtml(r) {
  return r.lessons
    .map(l => `<i class="${l.standing === 'finished' ? 'on' : l.page ? 'half' : ''}"></i>`)
    .join('')
}

function tileHtml(course) {
  const r = reading(course)
  const quiet = r.done ? 'Finished' : r.finished === 0 ? `${r.n} lessons` : `Lesson ${r.finished + 1} of ${r.n}`
  return `<button class="tile" data-key="${course.key}" style="--tc:${hueOf(course)}" aria-label="${course.name}">
    <span class="tile-face">
      <span class="wall"><img src="${ART}course-${course.id}.webp" alt=""></span>
      <span class="floor"><b>${course.name}</b><small>${quiet}</small><span class="steps">${stepsHtml(r)}</span></span>
      ${r.done ? `<span class="tick">${ICON.check}</span>` : ''}
    </span>
  </button>`
}

function libraryHtml() {
  return `<section class="lib">
    <div class="lib-head"><h1>Library</h1><span>${COURSES.length} courses</span></div>
    <p class="lib-note">Press a course to open it. The Library itself is redesigned next.</p>
    <div class="grid">${COURSES.map(tileHtml).join('')}</div>
  </section>`
}

function upNextHtml(course, r, where) {
  const cur = r.lessons.find(l => l.standing === 'current')
  const pic = cur
    ? `<span class="upnext-pic"><img src="${ART}${cur.id}.webp" alt=""></span>`
    : `<span class="upnext-pic"><img src="${ART}course-${course.id}.webp" alt=""></span>`
  const small = cur ? `Up Next · Lesson ${cur.number}${cur.page ? ` · Page ${cur.page} of ${cur.pages}` : ''}` : 'Course Finished'
  const name = cur ? cur.name : 'You Earned the Card'
  const word = r.done ? 'See Your Card' : r.finished === 0 ? 'Start' : 'Continue'
  if (where === 'sheet') {
    return `<div class="sheet-row">${pic}<div><small>${small}</small><strong>${name}</strong></div>
      <button class="key" data-act="go"><span>${word}</span></button></div>`
  }
  return `<div class="upnext">${pic}<div><small>${small}</small><strong>${name}</strong></div>
    <button class="key" data-act="go"><span>${word}</span></button>
    ${r.done ? '<button class="key quiet" data-act="again"><span>Go Through It Again</span></button>' : ''}</div>`
}

function courseHtml(course, r) {
  const phone = state.size === 'phone'
  const head = `<div class="panel" id="panel">
      <div class="wall"><img src="${ART}course-${course.id}.webp" alt=""></div>
      <button class="glass more" data-act="more" aria-label="More">${ICON.dots}</button>
      <div class="pbody">
        <h1>${course.name}</h1>
        <p class="greet">${ICON.spark}<span>${greeting(r)}</span></p>
        <p class="about">${course.about}</p>
        <div class="facts">${course.subject} · ${r.n} lessons · ${r.lessons.reduce((a, l) => a + l.pages, 0)} pages</div>
        <div class="pprog"><div class="steps">${stepsHtml(r)}</div><small>${r.done ? `All ${r.n} lessons finished` : `${r.finished} of ${r.n} lessons finished`}</small></div>
        ${phone ? '' : upNextHtml(course, r, 'panel')}
      </div>
    </div>`
  return `<section class="cp ${isWide() ? 'is-wide' : ''}">${head}<div class="map" id="map" aria-label="Lessons"></div></section>`
}

function mapHtml(course, r) {
  const stops = r.lessons
    .map(l => {
      const pic = `<img src="${ART}${l.id}.webp" alt="" onerror="this.replaceWith(Object.assign(document.createElement('span'),{className:'num',textContent:'${l.number}'}))">`
      const badge = l.standing === 'finished' ? `<span class="badge">${ICON.check}</span>` : l.standing === 'locked' ? `<span class="badge">${ICON.lock}</span>` : ''
      const extra = l.standing === 'current' ? `<span class="halo"></span><span class="flag">${l.page ? 'Continue Here' : 'Start Here'}</span>` : ''
      const label = `Lesson ${l.number}, ${l.name}, ${l.standing === 'finished' ? 'finished' : l.standing === 'locked' ? 'locked' : 'up next'}`
      return `<button class="stop is-${l.standing}" data-i="${l.number - 1}" aria-label="${label}">${extra}<span class="disc">${pic}</span>${badge}</button>
        <div class="lbl is-${l.standing}-lbl" data-for="${l.number - 1}"><small>Lesson ${l.number}${l.page ? ` · Page ${l.page} of ${l.pages}` : ''}</small><b>${l.name}</b></div>`
    })
    .join('')
  const card = r.done
    ? `<span class="cardface is-earned"><img src="${ART}card-${course.id}.webp" alt=""></span>`
    : `<span class="cardface is-locked"><span>${ICON.lock}</span></span>`
  return `<svg class="line" aria-hidden="true"></svg>${stops}
    <button class="cardstop" aria-label="Your course card"><span class="cardin">${card}<span class="cardback"><b>${course.name}</b><span>${r.n} lessons<br>Earned today</span></span></span></button>
    <div class="lbl" data-for="card"><small>At the End</small><b>Your Course Card</b><em style="color:var(--sx-ink-muted);font-weight:500">${r.done ? 'Earned. Press to turn it over' : `Finish all ${r.n} lessons to earn it`}</em></div>`
}

function topHtml(course) {
  if (state.size === 'phone') {
    if (state.view === 'course')
      return `<button class="glass" data-act="back" aria-label="Back to Library">${ICON.back}</button><span class="top-name">${course.name}</span><span class="grow"></span><button class="glass" aria-label="Search">${ICON.search}</button>`
    return `<span class="mark">Syntax <span>Dev</span></span><span class="grow"></span><button class="glass" aria-label="Search">${ICON.search}</button><button class="glass" aria-label="Menu">${ICON.menu}</button>`
  }
  const courseTab = state.view === 'course' ? `<button aria-current="page">${course.name}</button>` : ''
  return `<span class="mark">Syntax <span>Dev</span></span>
    <nav class="tabs"><button data-act="home">Home</button><button data-act="back" ${state.view === 'library' ? 'aria-current="page"' : ''}>Library</button>${courseTab}</nav>
    <span class="grow"></span><button class="glass" aria-label="Search">${ICON.search}</button><button class="glass" aria-label="Menu">${ICON.menu}</button><span class="me"></span>`
}

function sheetHtml(course, r) {
  const row = state.view === 'course' ? upNextHtml(course, r, 'sheet') : ''
  return `${row}<nav class="ptabs"><button data-act="home">${ICON.home}Home</button><button data-act="back" aria-current="page">${ICON.lib}Library</button><button>${ICON.me}Profile</button></nav>`
}

function render() {
  const course = courseOf(state.key)
  const r = reading(course)
  dev.dataset.size = state.size
  dev.dataset.theme = state.theme
  dev.style.setProperty('--course', hueOf(course))
  topBar.innerHTML = topHtml(course)
  sheet.innerHTML = sheetHtml(course, r)
  sheet.classList.toggle('is-joined', state.view === 'course')
  scr.innerHTML = state.view === 'course' ? courseHtml(course, r) : libraryHtml()
  if (state.view === 'course') {
    $('#map').innerHTML = mapHtml(course, r)
    layoutMap(r)
  }
  $$('.mk-group button').forEach(b => b.setAttribute('aria-pressed', String(state[b.dataset.set] === b.dataset.value)))
}

// ---------- The Map: stops on one winding line, names under them ----------
// On a desk the whole course fits the window when it can: every size on the Map shrinks
// together, never below 72%, and a longer course scrolls (Home's own fit rule).
function layoutMap(r) {
  const map = $('#map')
  if (!map) return
  if (isWide()) return placeWide(map, r)
  map.style.setProperty('--u', 1)
  const natural = placeMap(map, r, 1)
  if (state.size !== 'desk') return
  const mapTop = map.getBoundingClientRect().top - scr.getBoundingClientRect().top + scr.scrollTop
  const avail = scr.clientHeight - mapTop - 30
  // Words keep their size, so only part of the height shrinks: settle u in a few steps.
  let u = 1
  let total = natural
  for (let step = 0; step < 4 && total > avail && u > 0.8; step++) {
    u = Math.max(0.8, u * (avail / total) - 0.01)
    map.style.setProperty('--u', u)
    total = placeMap(map, r, u)
  }
}

function placeMap(map, r, u) {
  const phone = state.size === 'phone'
  const W = map.clientWidth
  const d = (phone ? 80 : 80) * u
  const dc = (phone ? 98 : 100) * u
  const A = W < 340 ? 30 : phone ? 54 : 84
  const gap = (phone ? 30 : 16) * u
  const sway = [0, 1, 0, -1]
  const pts = []
  let y = 0
  const stops = $$('.stop', map)
  stops.forEach((stop, i) => {
    const l = r.lessons[i]
    const size = l.standing === 'current' ? dc : d
    y += (l.standing === 'current' ? (phone ? 50 : 14) * u : 6) + size / 2
    const x = W / 2 + A * sway[i % 4]
    stop.style.setProperty('--d', `${size}px`)
    stop.classList.toggle('flag-side', !phone)
    stop.classList.toggle('flag-left', sway[i % 4] >= 0)
    stop.style.left = `${x}px`
    stop.style.top = `${y}px`
    const lbl = $(`.lbl[data-for="${i}"]`, map)
    lbl.style.left = `${x}px`
    const lt = y + size / 2 + (l.standing === 'locked' ? 16 : 12) * u
    lbl.style.top = `${lt}px`
    pts.push({ x, y, lbl })
    y = lt + lbl.offsetHeight + gap
  })
  const card = $('.cardstop', map)
  const cx = W / 2 + A * sway[stops.length % 4]
  const ch = (phone ? 126 : 108) * u
  y += ch / 2 + 6
  card.style.left = `${cx}px`
  card.style.top = `${y}px`
  const cl = $('.lbl[data-for="card"]', map)
  cl.style.left = `${cx}px`
  cl.style.top = `${y + ch / 2 + 14 * u}px`
  pts.push({ x: cx, y, lbl: cl })
  const bottomRoom = phone ? 190 : 8
  const total = y + ch / 2 + 14 * u + cl.offsetHeight
  map.style.height = `${total + bottomRoom}px`

  const seg = (a, b) => {
    const m = (a.y + b.y) / 2
    return `M${a.x},${a.y} C${a.x},${m} ${b.x},${m} ${b.x},${b.y}`
  }
  const segs = pts.slice(1).map((b, i) => seg(pts[i], b))
  const litCount = r.done ? segs.length : r.finished
  // One hole for the whole name, as wide as its widest line, so the road never shows between its words.
  const holes = pts
    .map(p => {
      const words = Array.from(p.lbl.children, w => {
        const range = document.createRange()
        range.selectNodeContents(w)
        return range.getBoundingClientRect().width
      })
      const w = Math.max(...words) + 28
      return `<rect x="${p.x - w / 2}" y="${p.lbl.offsetTop - 14}" width="${w}" height="${p.lbl.offsetHeight + 22}" rx="14"/>`
    })
    .join('')
  drawLine(map, W, segs, litCount, holes)
  return total
}

function drawLine(map, W, segs, litCount, holes) {
  const H = map.offsetHeight
  const svg = $('svg.line', map)
  svg.setAttribute('width', W)
  svg.setAttribute('height', H)
  svg.innerHTML = `<defs><filter id="fb" x="-20%" y="-50%" width="140%" height="200%"><feGaussianBlur stdDeviation="5"/></filter>
    <mask id="mk" maskUnits="userSpaceOnUse" x="0" y="0" width="${W}" height="${H}"><rect width="100%" height="100%" fill="#fff"/><g fill="#000" filter="url(#fb)">${holes}</g></mask></defs>
    <g mask="url(#mk)" fill="none" stroke-linecap="round" stroke-linejoin="round">
      <path class="rest" d="${segs.slice(litCount).join(' ')}" stroke-width="9" stroke-dasharray="0 17"/>
      <path class="lit" d="${segs.slice(0, litCount).join(' ')}" stroke-width="10"/>
    </g>`
}

// ---------- The wide Map: the road crosses the whole desk, left to right, and turns back for more ----------
function placeWide(map, r) {
  map.style.setProperty('--u', 1)
  const W = map.clientWidth
  const stops = $$('.stop', map)
  const n = stops.length + 1
  const inner = Math.min(W - 48, 1280)
  const perRow = Math.min(n, Math.max(3, Math.floor(inner / 210)))
  const rows = Math.ceil(n / perRow)
  const space = inner / perRow
  const mapTop = map.getBoundingClientRect().top - scr.getBoundingClientRect().top + scr.scrollTop
  const avail = scr.clientHeight - mapTop
  const roomy = Math.max(0.74, Math.min(1.14, avail / 470))
  const d = Math.min(136, space * 0.62) * roomy
  const dc = d * 1.24
  const wave = 46 * roomy
  const above = 62 // the tag over the next lesson
  const below = 84 // a name of two lines and its small line
  const rowH = dc + wave + above + below
  const height = Math.max(avail, rows * rowH + 24)
  const pad = (height - rows * rowH) / 2
  map.style.height = `${height}px`
  const at = i => {
    const row = Math.floor(i / perRow)
    const col = i % perRow
    const side = row % 2 ? perRow - 1 - col : col
    return { x: (W - inner) / 2 + space * (side + 0.5), y: pad + row * rowH + above + dc / 2 + (i % 2 ? wave : 0), row }
  }
  const pts = []
  stops.forEach((stop, i) => {
    const p = at(i)
    const size = r.lessons[i].standing === 'current' ? dc : d
    stop.style.setProperty('--d', `${size}px`)
    stop.style.left = `${p.x}px`
    stop.style.top = `${p.y}px`
    stop.classList.remove('flag-side', 'flag-left')
    const lbl = $(`.lbl[data-for="${i}"]`, map)
    lbl.style.width = `${space - 20}px`
    lbl.style.marginLeft = `${(space - 20) / -2}px`
    lbl.style.left = `${p.x}px`
    lbl.style.top = `${p.y + size / 2 + 18}px`
    pts.push(p)
  })
  const end = at(n - 1)
  const card = $('.cardstop', map)
  const ch = 150 * roomy
  card.style.setProperty('--ch', `${ch}px`)
  card.style.setProperty('--cw', `${ch * 0.76}px`)
  card.style.left = `${end.x}px`
  card.style.top = `${end.y}px`
  const cl = $('.lbl[data-for="card"]', map)
  cl.style.width = `${space - 20}px`
  cl.style.marginLeft = `${(space - 20) / -2}px`
  cl.style.left = `${end.x}px`
  cl.style.top = `${end.y + ch / 2 + 18}px`
  pts.push(end)

  // The road leaves a stop sideways, so it never meets the name under it. At a row's end it turns round.
  const road = list =>
    list.length < 2
      ? ''
      : `M${list[0].x},${list[0].y} ` +
        list
          .slice(1)
          .map((b, i) => {
            const a = list[i]
            if (a.row !== b.row) {
              const out = a.row % 2 ? -space * 0.72 : space * 0.72
              return `C${a.x + out},${a.y} ${b.x + out},${b.y} ${b.x},${b.y}`
            }
            const m = (a.x + b.x) / 2
            return `C${m},${a.y} ${m},${b.y} ${b.x},${b.y}`
          })
          .join(' ')
  const here = r.done ? n - 1 : r.finished
  const behind = road(pts.slice(0, here + 1))
  const ahead = road(pts.slice(here))
  const svg = $('svg.line', map)
  svg.setAttribute('width', W)
  svg.setAttribute('height', height)
  const hill = (y, a, b) => `M0,${y} C${W * 0.2},${y - a} ${W * 0.34},${y + b} ${W * 0.55},${y - b * 0.4} S${W * 0.86},${y - a} ${W},${y - b} V${height} H0 Z`
  svg.innerHTML = `
    <g class="land"><path class="far" d="${hill(height * 0.3, 70, 46)}"/><path class="mid" d="${hill(height * 0.56, -50, -60)}"/><path class="near" d="${hill(height * 0.82, 60, 30)}"/></g>
    <g fill="none" stroke-linecap="round" stroke-linejoin="round">
      <g class="rest is-road"><path class="bed" d="${ahead}" stroke-width="22"/><path class="dots" d="${ahead}" stroke-width="6" stroke-dasharray="0 18"/></g>
      <path class="lit is-edge" d="${behind}" stroke-width="22" transform="translate(0 6)"/>
      <path class="lit" d="${behind}" stroke-width="22"/>
      <path class="lit is-shine" d="${behind}" stroke-width="4" transform="translate(0 -5)"/>
    </g>`
}

// ---------- Motion ----------
function rectIn(el) {
  const a = el.getBoundingClientRect()
  const b = dev.getBoundingClientRect()
  return { x: a.left - b.left, y: a.top - b.top, w: a.width, h: a.height }
}
const box = r => ({ left: `${r.x}px`, top: `${r.y}px`, width: `${r.w}px`, height: `${r.h}px` })

const EDGE = 2 // the card's border: what is inside is placed from its inner edge
function makeFlyer(from, course) {
  const f = document.createElement('div')
  f.className = 'flyer'
  f.style.setProperty('--c', hueOf(course))
  f.innerHTML = `<div class="wall" style="--c:${hueOf(course)}"></div><img class="flyer-obj" src="${ART}course-${course.id}.webp" alt=""><b class="flyer-name">${course.name}</b>`
  Object.assign(f.style, box(from.card), { borderRadius: `${from.radius}px` })
  Object.assign($('.wall', f).style, { width: `${from.wall.w}px`, height: `${from.wall.h}px` })
  Object.assign($('.flyer-obj', f).style, box(from.obj))
  $('#flyers').appendChild(f)
  return f
}
function cardGeometry(cardEl, radius) {
  const nameEl = $('h1, .floor b', cardEl)
  const type = getComputedStyle(nameEl)
  return {
    card: rectIn(cardEl),
    wall: rectIn($('.wall', cardEl)),
    obj: rectIn($('.wall img', cardEl)),
    name: rectIn(nameEl),
    font: { fontSize: type.fontSize, lineHeight: type.lineHeight },
    radius,
  }
}
function fly(f, from, to, ms) {
  const o = { duration: ms, easing: EASE, fill: 'forwards' }
  const objFrom = { ...from.obj, x: from.obj.x - from.card.x - EDGE, y: from.obj.y - from.card.y - EDGE }
  const objTo = { ...to.obj, x: to.obj.x - to.card.x - EDGE, y: to.obj.y - to.card.y - EDGE }
  return Promise.all([
    f.animate([{ ...box(from.card), borderRadius: `${from.radius}px` }, { ...box(to.card), borderRadius: `${to.radius}px` }], o).finished,
    $('.wall', f).animate([from, to].map(g => ({ width: `${g.wall.w}px`, height: `${g.wall.h}px` })), o).finished,
    $('.flyer-name', f).animate([from, to].map(g => ({ left: `${g.name.x - g.card.x - EDGE}px`, top: `${g.name.y - g.card.y - EDGE}px`, width: `${g.name.w}px`, ...g.font })), o).finished,
    $('.flyer-obj', f).animate([box(objFrom), box(objTo)], o).finished,
  ])
}

// The page being left stays a moment behind the card and fades, so nothing blinks out.
function leaveBehind() {
  const ghost = document.createElement('div')
  ghost.className = 'ghost'
  const inner = scr.firstElementChild.cloneNode(true)
  inner.style.transform = `translateY(${-scr.scrollTop}px)`
  ghost.appendChild(inner)
  dev.insertBefore(ghost, $('#sheet'))
  ghost.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 260, easing: 'ease-out', fill: 'forwards' }).finished.then(() => ghost.remove())
  return inner
}

let busy = false
async function openCourse(tile) {
  if (busy) return
  busy = true
  const key = tile.dataset.key
  const course = courseOf(key)
  const from = cardGeometry($('.tile-face', tile), 22)
  if (!reduced()) {
    tile.style.visibility = 'hidden'
    leaveBehind()
  }
  state.key = key
  state.view = 'course'
  render()
  scr.scrollTop = 0
  const panel = $('#panel')
  const to = cardGeometry(panel, 26)
  if (reduced()) {
    scr.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 160 })
    busy = false
    return
  }
  const f = makeFlyer(from, course)
  panel.style.visibility = 'hidden'
  const bodyParts = $$('.pbody > *', panel)
  bodyParts.forEach(p => (p.style.opacity = 0))
  const map = $('#map')
  const parts = $$('.stop, .cardstop, .lbl', map)
  parts.forEach(p => (p.style.opacity = 0))
  const svg = $('svg.line', map)
  svg.style.opacity = 0
  const row = $('.sheet-row', sheet)
  if (row) row.animate([{ transform: 'translateY(40px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 380, delay: 160, easing: EASE, fill: 'backwards' })
  topBar.animate([{ opacity: 0.4 }, { opacity: 1 }], { duration: 300 })

  // The lessons start rising while the card is still growing: one movement, not two.
  arriveMap(map, svg, parts, 170)
  await fly(f, from, to, 440)
  panel.style.visibility = ''
  f.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 120, fill: 'forwards' }).finished.then(() => f.remove())
  bodyParts.forEach((p, i) => {
    p.style.opacity = ''
    if (i === 0) return // the name came with the card
    p.animate([{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], { duration: 260, delay: i * 35, easing: EASE, fill: 'backwards' })
  })
  const greet = $('.greet svg', panel)
  greet?.animate([{ transform: 'scale(0) rotate(-90deg)' }, { transform: 'scale(1.3) rotate(10deg)' }, { transform: 'none' }], { duration: 520, delay: 160, easing: SPRING, fill: 'backwards' })
  busy = false
}

function arriveMap(map, svg, parts, after) {
  // Stops rise one after another down the line, and the line draws to where you are.
  const stops = $$('.stop, .cardstop', map)
  stops.forEach((s, i) => {
    s.style.opacity = ''
    s.animate([{ transform: 'translateY(14px) scale(0.6)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 340, delay: after + i * 60, easing: SPRING, fill: 'backwards' })
  })
  parts.filter(p => p.classList.contains('lbl')).forEach(l => {
    const i = l.dataset.for === 'card' ? stops.length - 1 : Number(l.dataset.for)
    l.style.opacity = ''
    l.animate([{ opacity: 0, transform: 'translateY(6px)' }, { opacity: 1, transform: 'none' }], { duration: 260, delay: after + 80 + i * 60, easing: EASE, fill: 'backwards' })
  })
  svg.style.opacity = ''
  const rest = $('.rest', svg)
  rest?.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 400, delay: after + 160, fill: 'backwards' })
  $$('.lit', svg).filter(lit => lit.getAttribute('d')).forEach(lit => {
    const len = lit.getTotalLength()
    lit.style.strokeDasharray = `${len}`
    lit.animate([{ strokeDashoffset: len }, { strokeDashoffset: 0 }], { duration: 520, delay: after + 80, easing: EASE, fill: 'backwards' }).finished.then(() => (lit.style.strokeDasharray = ''))
  })
  const cur = $('.stop.is-current', map)
  if (cur) {
    const t = after + 80 + Number(cur.dataset.i) * 60 + 300
    $('.halo', cur).animate([{ transform: 'scale(0.7)', opacity: 0 }, { transform: 'scale(1.14)', opacity: 1 }, { transform: 'none', opacity: 1 }], { duration: 620, delay: t, easing: SPRING, fill: 'backwards' })
    $('.flag', cur).animate([{ scale: '0.5', opacity: 0 }, { scale: '1', opacity: 1 }], { duration: 420, delay: t + 120, easing: SPRING, fill: 'backwards' })
  }
}

async function closeCourse() {
  if (busy || state.view !== 'course') return
  busy = true
  const course = courseOf(state.key)
  const panel = $('#panel')
  const from = cardGeometry(panel, 26)
  const scrolled = panel.getBoundingClientRect().bottom > dev.getBoundingClientRect().top + 40
  if (!reduced() && scrolled) $('#panel', leaveBehind()).style.visibility = 'hidden'
  state.view = 'library'
  render()
  const tile = $(`.tile[data-key="${state.key}"]`)
  tile.scrollIntoView({ block: 'nearest' })
  if (reduced() || !scrolled) {
    scr.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 180 })
    busy = false
    return
  }
  const to = cardGeometry($('.tile-face', tile), 22)
  const f = makeFlyer(from, course)
  tile.style.visibility = 'hidden'
  $$('.tile', scr).forEach(t => t !== tile && t.animate([{ opacity: 0, transform: 'scale(0.97)' }, { opacity: 1, transform: 'none' }], { duration: 300, delay: 80, easing: EASE, fill: 'backwards' }))
  await fly(f, from, to, 400)
  tile.style.visibility = ''
  f.remove()
  busy = false
}

// ---------- Presses ----------
let toastTimer
function toast(text) {
  const t = $('#toast')
  t.textContent = text
  t.classList.add('on')
  clearTimeout(toastTimer)
  toastTimer = setTimeout(() => t.classList.remove('on'), 2200)
}

dev.addEventListener('pointerdown', e => {
  const el = e.target.closest('.tile, .stop:not(.is-locked), .key')
  if (el) el.dataset.down = ''
})
const lift = () => $$('[data-down]', dev).forEach(el => delete el.dataset.down)
dev.addEventListener('pointerup', () => setTimeout(lift, 60))
dev.addEventListener('pointercancel', lift)
dev.addEventListener('pointerleave', lift)

dev.addEventListener('click', e => {
  const course = courseOf(state.key)
  const r = reading(course)
  const tile = e.target.closest('.tile')
  if (tile) return void setTimeout(() => openCourse(tile), 70)
  const act = e.target.closest('[data-act]')?.dataset.act
  if (act === 'back') return void closeCourse()
  if (act === 'home') return void toast('Home is the Board, built separately')
  if (act === 'more') return void toast('More: Remove from Library, Make It Your Own')
  if (act === 'again') return void toast('Starts Lesson 1 again. Your card stays yours')
  if (act === 'go') {
    const cur = r.lessons.find(l => l.standing === 'current')
    if (cur) return void toast(`Opens Lesson ${cur.number}${cur.page ? `, at page ${cur.page}` : ''}`)
    const card = $('.cardstop')
    card.scrollIntoView({ block: 'center', behavior: reduced() ? 'auto' : 'smooth' })
    return void card.classList.toggle('is-flipped')
  }
  const stop = e.target.closest('.stop')
  if (stop) {
    const l = r.lessons[Number(stop.dataset.i)]
    if (l.standing === 'locked') {
      stop.classList.remove('wiggle')
      void stop.offsetWidth
      stop.classList.add('wiggle')
      return void toast(`Finish Lesson ${l.number - 1} and this one opens`)
    }
    return void toast(`Opens Lesson ${l.number}: ${l.name}`)
  }
  const card = e.target.closest('.cardstop')
  if (card) {
    if (!r.done) {
      card.classList.remove('wiggle')
      void card.offsetWidth
      card.classList.add('wiggle')
      return void toast(`Finish all ${r.n} lessons to earn this card`)
    }
    card.classList.toggle('is-flipped')
  }
})

// ---------- The mockup's own controls ----------
$$('.mk-group button').forEach(b =>
  b.addEventListener('click', () => {
    state[b.dataset.set] = b.dataset.value
    render()
  }),
)
$('#mk-replay').addEventListener('click', () => {
  state.view = 'library'
  render()
  const tile = $(`.tile[data-key="${state.key}"]`)
  tile.scrollIntoView({ block: 'nearest' })
  setTimeout(() => {
    tile.dataset.down = ''
    setTimeout(() => {
      delete tile.dataset.down
      openCourse(tile)
    }, 140)
  }, 350)
})
const what = $('#mk-what-panel')
$('#mk-what').addEventListener('click', () => (what.hidden = false))
$('#mk-what-close').addEventListener('click', () => (what.hidden = true))
what.addEventListener('click', e => e.target === what && (what.hidden = true))
window.addEventListener('resize', () => state.view === 'course' && layoutMap(reading(courseOf(state.key))))

const params = new URLSearchParams(location.search)
for (const k of ['size', 'theme', 'standing', 'count', 'map', 'view', 'key']) if (params.get(k)) state[k] = params.get(k)
render()
document.fonts?.ready.then(() => state.view === 'course' && layoutMap(reading(courseOf(state.key))))
