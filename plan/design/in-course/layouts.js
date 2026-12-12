// Four ways to lay out a course's lessons. The learner picks one in Settings; the Map is the default.
// Only a picture: nothing here is product code.
// Hash: a layout (map board shelf now), a course key, new mid done, 4 8, long, bare, dark,
// and for the pictures: lessons (scroll to the lessons) or end (scroll to the card at the end).
const LAYOUTS = { map: 'The Map', board: 'The Board', shelf: 'The Shelf', now: 'The Next Lesson' }
const LOCK = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="3"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>'
const ARROW = d => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d ? 'M9 6l6 6-6 6' : 'M15 6l-6 6 6 6'}"/></svg>`

const pic = (l, i) => l.picture ? `<img src="art/${l.picture}.webp" alt="">` : `<span class="num">${i + 1}</span>`
const pagesBar = l => `<span class="pages">${Array.from({ length: l.pages }, (_, k) => `<i class="${k < Math.round(l.part * l.pages) ? 'on' : ''}"></i>`).join('')}</span>`
const badge = l => (l.look === 'done' ? `<span class="badge">${TICK}</span>` : '')
const word = (o, l) => (!l ? 'See Your Card' : o.state === 'new' ? 'Start' : 'Continue')
const cardFace = (c, won) => won ? `<img src="art/card-${c.id}.webp" alt="">` : `<span class="back">${LOCK}</span>`
const cardLine = (list, won) => won ? 'Earned. Press to turn it over' : `Finish all ${list.length} lessons to earn it`
const status = l => `<small class="state">${l.look === 'done' ? TICK : ''}${l.line}</small>`
const finished = list => list.filter(l => l.look === 'done').length
const countLine = (o, list) => o.state === 'new' ? `${list.length} lessons` : list.some(l => l.look === 'now') ? `${finished(list)} of ${list.length} lessons finished` : `All ${list.length} lessons finished`
const facts = (c, list) => `${c.subject} · ${list.length} lessons · ${list.reduce((a, l) => a + l.pages, 0)} pages`
const parts = list => `<div class="parts" aria-hidden="true">${list.map(l => `<i style="--p:${l.part * 100}%"></i>`).join('')}</div>`

function header(c) {
  return `<header class="site">
  <button class="icon phone" aria-label="Back"><svg viewBox="0 0 24 24"><path d="M19 12H5M11 6l-6 6 6 6"/></svg></button>
  <span class="here">${c.name}</span><span class="word">Syntax</span>
  <span class="tabs"><span>Home</span><span>Library</span><span class="on">${c.name}</span></span><span class="fill"></span>
  <button class="icon" aria-label="Search"><svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/></svg></button></header>`
}

// The course panel the owner liked. On a phone it folds into a short head: picture beside the name.
function panel(o, list, withButton) {
  const c = o.course, now = list.find(l => l.look === 'now')
  return `<section class="about"><div class="cover"><img class="art" src="art/course-${c.id}.webp" alt=""></div>
    <div class="about-body"><h1>${c.name}</h1><p class="lead">${c.about}</p><p class="small meta">${facts(c, list)}</p>
    <div class="next">${parts(list)}<p class="small">${countLine(o, list)}</p>${withButton ? `${now ? `<h2>${now.name}</h2>` : ''}<button class="key is-course"><span>${word(o, now)}</span></button>` : ''}</div></div></section>`
}

// A. The Map: the original's structure. Round stops on one winding line, the names under them,
// the course card at the end, and the lesson to do next docked at the bottom with its button.
function map(o, list) {
  const c = o.course, i = list.findIndex(l => l.look === 'now'), l = list[i], won = i < 0
  const S = [0, 1, 0, -1]
  return `<main class="course ld">${panel(o, list, false)}
    <section class="map-lessons" aria-label="Lessons"><div class="road">
      <svg class="line" aria-hidden="true"></svg>
      <ol class="meds">${list.map((s, k) => `
        <li class="stop-${s.look}" style="--s:${S[k % 4]}"><a class="med ${s.look}" href="#"><span class="disc">${pic(s, k)}</span>${badge(s)}
          <span class="med-words"><small class="eyebrow">Lesson ${k + 1}${s.look === 'now' && s.part ? ` · ${s.line}` : ''}</small><b>${s.name}</b>${s.look === 'now' && !s.part ? `<small class="state">${s.line}</small>` : ''}</span></a></li>`).join('')}
        <li class="stop-prize" style="--s:${S[list.length % 4]}"><a class="med prize ${won ? 'won' : ''}" href="#"><span class="card">${cardFace(c, won)}</span>
          <span class="med-words"><small class="eyebrow">At the End</small><b>Your Course Card</b><small class="state">${cardLine(list, won)}</small></span></a></li></ol></div>
      <div class="map-foot"><div class="map-dock"><span class="dock-pic">${won ? `<span class="card">${cardFace(c, true)}</span>` : pic(l, i)}</span>
        <div><small class="eyebrow">${won ? 'Course Finished' : `Lesson ${i + 1}${l.part ? ` · ${l.line}` : ''}`}</small><strong>${won ? 'You earned the card' : l.name}</strong></div>
        <button class="key is-course"><span>${word(o, l)}</span></button></div></div>
    </section></main>`
}

// B. The Board: every lesson at once, like a level select. The one to do next is raised.
function board(o, list) {
  const c = o.course, won = list.every(l => l.look === 'done')
  return `<main class="course lb">${panel(o, list, true)}
    <section class="board" aria-label="Lessons">${list.map((l, i) => `
      <a class="bc ${l.look}" href="#"><span class="bc-pic">${pic(l, i)}</span>${badge(l)}
        <span class="bc-body"><small class="eyebrow">Lesson ${i + 1}</small><strong>${l.name}</strong>${l.look === 'now' && l.part ? pagesBar(l) : ''}${status(l)}</span></a>`).join('')}
      <a class="bc prize ${won ? 'won' : ''}" href="#"><span class="card">${cardFace(c, won)}</span><span class="bc-body"><small class="eyebrow">At the End</small><strong>Your Course Card</strong><small class="state">${cardLine(list, won)}</small></span></a>
    </section></main>`
}

// C. The Shelf: large lesson cards in one row you slide through, the next one in the middle.
function shelf(o, list) {
  const c = o.course, won = list.every(l => l.look === 'done')
  return `<main class="la">
    <section class="la-head"><img class="la-art" src="art/course-${c.id}.webp" alt="">
      <div class="la-words"><h1>${c.name}</h1><p class="lead">${c.about}</p><p class="small meta">${facts(c, list)}</p><div class="la-progress">${parts(list)}<p class="small">${countLine(o, list)}</p></div></div></section>
    <div class="shelf-wrap">
    <div class="shelf" aria-label="Lessons">${list.map((l, i) => `
      <a class="sc ${l.look}" href="#"><span class="sc-pic">${pic(l, i)}</span>${badge(l)}
        <span class="sc-body"><small class="eyebrow">Lesson ${i + 1}</small><strong>${l.name}</strong>
        ${l.look === 'now' && l.part ? pagesBar(l) : ''}${status(l)}
        ${l.look === 'now' ? `<span class="key is-course"><span>${word(o, l)}</span></span>` : ''}</span></a>`).join('')}
      <a class="sc prize ${won ? 'won' : ''}" href="#"><span class="sc-pic"><span class="card">${cardFace(c, won)}</span></span><span class="sc-body"><small class="eyebrow">At the End</small><strong>Your Course Card</strong><small class="state">${cardLine(list, won)}</small>${won ? `<span class="key is-course"><span>See Your Card</span></span>` : ''}</span></a>
    </div></div>
    <div class="la-nav"><button class="icon round" aria-label="Back">${ARROW(0)}</button><span class="dots">${[...list, null].map(l => `<i class="${(l ? l.look === 'now' : won) ? 'on' : ''}"></i>`).join('')}</span><button class="icon round" aria-label="Next">${ARROW(1)}</button></div>
  </main>`
}

// D. The Next Lesson: one large card for the lesson to do next; every lesson in a strip under it.
function nowCard(o, list) {
  const c = o.course, i = list.findIndex(l => l.look === 'now'), l = list[i], won = i < 0
  const hero = won
    ? `<section class="hero won"><span class="hero-pic"><span class="card">${cardFace(c, true)}</span></span><div class="hero-body"><small class="eyebrow">Course Finished</small><h2>You Earned the ${c.name} Card</h2><p class="small">All ${list.length} lessons finished</p><button class="key is-course"><span>See Your Card</span></button></div></section>`
    : `<section class="hero"><span class="hero-pic">${pic(l, i)}</span><div class="hero-body"><small class="eyebrow">${o.state === 'new' ? 'Start Here' : 'Up Next'} · Lesson ${i + 1} of ${list.length}</small><h2>${l.name}</h2>${l.part ? pagesBar(l) : ''}<p class="small">${l.part ? l.line : `${l.pages} pages`}</p><button class="key is-course"><span>${word(o, l)}</span></button></div></section>`
  return `<main class="lc">
    <section class="lc-head"><img class="lc-art" src="art/course-${c.id}.webp" alt=""><div class="lc-words"><h1>${c.name}</h1><p class="small meta">${facts(c, list)}</p></div>
      <div class="lc-progress">${parts(list)}<p class="small">${countLine(o, list)}</p></div></section>
    ${hero}
    <h3 class="lc-title">All Lessons</h3>
    <ol class="strip">${list.map((s, k) => `
      <li><a class="chip ${s.look}" href="#"><span class="chip-pic">${pic(s, k)}</span>${badge(s)}<span class="chip-words"><small>Lesson ${k + 1}</small><b>${s.name}</b>${status(s)}</span></a></li>`).join('')}
      <li><a class="chip prize ${won ? 'won' : ''}" href="#"><span class="chip-pic"><span class="card">${cardFace(c, won)}</span></span><span class="chip-words"><small>At the End</small><b>Your Course Card</b><small class="state">${won ? 'Earned' : 'Not yet earned'}</small></span></a></li></ol>
  </main>`
}

// The Map's line: one path through the centre of every stop, ending at the card. The finished
// part is in the course colour. It fades out softly just around each name, never cut hard.
function drawLine() {
  const svg = document.querySelector('.ld .line'); if (!svg) return
  const road = svg.parentElement, box = road.getBoundingClientRect(), at = e => e.getBoundingClientRect()
  const stops = [...road.querySelectorAll('.disc, .med.prize .card')].map(e => { const r = at(e); return [r.left + r.width / 2 - box.left, r.top + r.height / 2 - box.top] })
  const seg = (a, b) => `M${a} C${a[0]},${(a[1] + b[1]) / 2} ${b[0]},${(a[1] + b[1]) / 2} ${b[0]},${b[1]}`
  const lit = road.querySelectorAll('.stop-done').length, path = (from, to) => stops.slice(from, to).map((p, k, s) => (k ? seg(s[k - 1], p) : '')).join(' ')
  const holes = [...road.querySelectorAll('.med-words')].map(e => { const r = at(e); return `<rect x="${r.left - box.left - 6}" y="${r.top - box.top - 4}" width="${r.width + 12}" height="${r.height + 8}" rx="10"/>` }).join('')
  svg.setAttribute('width', box.width); svg.setAttribute('height', box.height)
  svg.innerHTML = `<defs><filter id="soft" x="-20%" y="-50%" width="140%" height="200%"><feGaussianBlur stdDeviation="5"/></filter>
    <mask id="gaps" maskUnits="userSpaceOnUse" x="0" y="0" width="${box.width}" height="${box.height}"><rect width="100%" height="100%" fill="#fff"/><g fill="#000" filter="url(#soft)">${holes}</g></mask></defs>
    <g mask="url(#gaps)"><path class="rest" d="${path(lit, stops.length)}"/><path class="lit" d="${path(0, lit + 1)}"/></g>`
}

function drawLayout() {
  const w = location.hash.slice(1).split(','), o = readHash(), list = lessonsFor(o), kind = Object.keys(LAYOUTS).find(k => w.includes(k)) || 'map'
  useCourse(o.course); document.title = `${LAYOUTS[kind]}: ${o.course.name}`
  document.body.innerHTML = header(o.course) + { map, board, shelf, now: nowCard }[kind](o, list) + '<nav class="tabbar"><span>Home</span><span class="on">Library</span><span>Profile</span></nav>'
  document.body.dataset.layout = kind
  const sh = document.querySelector('.shelf'), cur = document.querySelector('.shelf .now, .shelf .prize.won')
  if (sh && cur) sh.scrollLeft = cur.offsetLeft + cur.offsetWidth / 2 - sh.clientWidth / 2
  drawLine()
  if (w.includes('lessons')) { const t = document.querySelector('.road, .board, .shelf-wrap, .hero'); scrollTo(0, t.getBoundingClientRect().top + scrollY - 88) }
  if (w.includes('end')) { scrollTo(0, document.documentElement.scrollHeight); if (sh) sh.scrollLeft = sh.scrollWidth; const st = document.querySelector('.strip'); if (st) st.scrollLeft = st.scrollWidth }
}
