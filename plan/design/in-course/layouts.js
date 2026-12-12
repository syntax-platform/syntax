// Four different ways to lay out a course's lessons, for the owner to choose between.
// Only a picture: nothing here is product code. Hash: a layout (shelf board now map), a course key, new mid done.
const LAYOUTS = { shelf: 'The Shelf', board: 'The Board', now: 'The Next Lesson', map: 'The Map (the original)' }
const LOCK = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="3"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>'
const SEMA = '<img class="sema" src="sema.png" alt="">'
const ARROW = d => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d ? 'M9 6l6 6-6 6' : 'M15 6l-6 6 6 6'}"/></svg>`

const pic = (l, i) => l.picture ? `<img src="art/${l.picture}.webp" alt="">` : `<span class="num">${i + 1}</span>`
const pagesBar = l => `<span class="pages">${Array.from({ length: l.pages }, (_, k) => `<i class="${k < l.part * l.pages ? 'on' : ''}"></i>`).join('')}</span>`
const badge = l => (l.look === 'done' ? `<span class="badge">${TICK}</span>` : '')
const word = (o, l) => (!l ? 'See Your Card' : o.state === 'new' ? 'Start' : 'Continue')
const cardFace = (c, done) => done ? `<img src="art/card-${c.id}.webp" alt="">` : `<span class="back">${LOCK}</span>`

function header(c) {
  return `<header class="site">
  <button class="icon phone" aria-label="Back"><svg viewBox="0 0 24 24"><path d="M19 12H5M11 6l-6 6 6 6"/></svg></button>
  <span class="here">${c.name}</span><span class="word">Syntax</span>
  <span class="tabs"><span>Home</span><span>Library</span><span class="on">${c.name}</span></span><span class="fill"></span>
  <button class="icon" aria-label="Search"><svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/></svg></button></header>`
}
const facts = (c, list) => `${c.subject} · ${list.length} lessons · ${list.reduce((a, l) => a + l.pages, 0)} pages`
const done = list => list.filter(l => l.look === 'done').length
const countLine = (o, list) => o.state === 'new' ? `${list.length} lessons` : list.some(l => l.look === 'now') ? `${done(list)} of ${list.length} lessons finished` : `All ${list.length} lessons finished`
const parts = list => `<div class="parts" aria-hidden="true">${list.map(l => `<i style="--p:${l.part * 100}%"></i>`).join('')}</div>`

// The course panel the owner liked, with or without its button.
function panel(o, list, withButton) {
  const c = o.course, now = list.find(l => l.look === 'now')
  return `<section class="about"><div class="cover"><img class="art" src="art/course-${c.id}.webp" alt=""></div>
    <div class="about-body"><h1>${c.name}</h1><p class="lead">${c.about}</p><p class="small">${facts(c, list)}</p>
    ${withButton ? `<div class="next">${parts(list)}<p class="small">${countLine(o, list)}</p>${now ? `<h2>${now.name}</h2>` : ''}<button class="key is-course"><span>${word(o, now)}</span></button></div>` : ''}</div></section>`
}

// A. A shelf of large lesson cards you slide through, the next one in the middle and largest.
function shelf(o, list) {
  const c = o.course, now = list.find(l => l.look === 'now'), all = list.every(l => l.look === 'done')
  return `<main class="la">
    <section class="la-head"><img class="la-art" src="art/course-${c.id}.webp" alt="">
      <div><h1>${c.name}</h1><p class="lead">${c.about}</p><p class="small">${facts(c, list)}</p>${parts(list)}<p class="small">${countLine(o, list)}</p></div></section>
    <div class="shelf" aria-label="Lessons">${list.map((l, i) => `
      <a class="sc ${l.look}" href="#"><span class="sc-pic">${pic(l, i)}</span>${badge(l)}${l.look === 'now' ? SEMA : ''}
        <span class="sc-body"><small class="eyebrow">Lesson ${i + 1}</small><strong>${l.name}</strong>
        ${l.look === 'now' && l.part ? pagesBar(l) : ''}<small class="state">${l.look === 'done' ? TICK : ''}${l.line}</small>
        ${l.look === 'now' ? `<span class="key is-course"><span>${word(o, l)}</span></span>` : ''}</span></a>`).join('')}
      <a class="sc prize ${all ? 'won' : ''}" href="#"><span class="card">${cardFace(c, all)}</span><span class="sc-body"><small class="eyebrow">At the End</small><strong>Your Course Card</strong><small class="state">${all ? 'Earned' : `Finish all ${list.length} lessons`}</small></span></a>
    </div>
    <div class="la-nav"><button class="icon round" aria-label="Back">${ARROW(0)}</button><span class="dots">${[...list, 0].map(l => `<i class="${l && l.look === 'now' ? 'on' : ''}"></i>`).join('')}</span><button class="icon round" aria-label="Next">${ARROW(1)}</button></div>
  </main>`
}

// B. A board of lessons, like a level select: every lesson at once, the next one raised.
function board(o, list) {
  const c = o.course, all = list.every(l => l.look === 'done')
  return `<main class="course lb">${panel(o, list, true)}
    <section class="board" aria-label="Lessons">${list.map((l, i) => `
      <a class="bc ${l.look}" href="#"><span class="bc-pic">${pic(l, i)}</span>${badge(l)}${l.look === 'now' ? SEMA : ''}
        <span class="bc-body"><small class="eyebrow">Lesson ${i + 1}</small><strong>${l.name}</strong>${l.look === 'now' && l.part ? pagesBar(l) : ''}<small class="state">${l.look === 'done' ? TICK : ''}${l.line}</small></span></a>`).join('')}
      <a class="bc prize ${all ? 'won' : ''}" href="#"><span class="card">${cardFace(c, all)}</span><span class="bc-body"><small class="eyebrow">At the End</small><strong>Your Course Card</strong><small class="state">${all ? 'Earned' : `Finish all ${list.length} lessons`}</small></span></a>
    </section></main>`
}

// C. One large card for the lesson to do next; every lesson as a small strip under it.
function nowCard(o, list) {
  const c = o.course, i = list.findIndex(l => l.look === 'now'), l = list[i], all = i < 0
  const hero = all
    ? `<section class="hero won"><span class="hero-pic card-pic"><span class="card">${cardFace(c, true)}</span></span><div class="hero-body"><small class="eyebrow">Course Finished</small><h2>You Earned the ${c.name} Card</h2><p class="small">All ${list.length} lessons finished</p><button class="key is-course"><span>See Your Card</span></button></div></section>`
    : `<section class="hero"><span class="hero-pic">${pic(l, i)}${SEMA}</span><div class="hero-body"><small class="eyebrow">${o.state === 'new' ? 'Start Here' : 'Up Next'} · Lesson ${i + 1} of ${list.length}</small><h2>${l.name}</h2>${l.part ? pagesBar(l) : ''}<p class="small">${o.state === 'new' ? `${l.pages} pages, about ${Math.round(l.pages * 1.2)} minutes` : l.line}</p><button class="key is-course"><span>${word(o, l)}</span></button></div></section>`
  return `<main class="lc">
    <section class="lc-head"><img class="lc-art" src="art/course-${c.id}.webp" alt=""><div><h1>${c.name}</h1><p class="small">${facts(c, list)}</p></div>
      <div class="lc-progress">${parts(list)}<p class="small">${countLine(o, list)}</p></div></section>
    ${hero}
    <h3 class="lc-title">All Lessons</h3>
    <ol class="strip">${list.map((s, k) => `
      <li><a class="chip ${s.look}" href="#"><span class="chip-pic">${pic(s, k)}</span><span class="chip-words"><small>Lesson ${k + 1}</small><b>${s.name}</b><small class="state">${s.look === 'done' ? TICK : ''}${s.line}</small></span></a></li>`).join('')}
      <li><a class="chip prize ${all ? 'won' : ''}" href="#"><span class="chip-pic"><span class="card">${cardFace(c, all)}</span></span><span class="chip-words"><small>At the End</small><b>Your Course Card</b><small class="state">${all ? 'Earned' : 'Locked'}</small></span></a></li></ol>
  </main>`
}

// D. The original's structure: the panel, a level heading, round stops on a winding line with
// the names under them, and the next lesson docked at the bottom with its button.
function map(o, list) {
  const c = o.course, i = list.findIndex(l => l.look === 'now'), l = list[i], all = i < 0
  const X = [0, 56, 0, -56]
  return `<main class="course ld">${panel(o, list, false)}
    <section class="road" aria-label="Lessons">
      <div class="lvl"><small>${list.length} Lessons</small><b>${done(list)} of ${list.length} finished</b></div>
      <svg class="line" aria-hidden="true"></svg>
      <ol class="meds">${list.map((s, k) => `
        <li style="--x:${X[k % 4]}px"><a class="med ${s.look}" href="#"><span class="disc">${pic(s, k)}</span>${badge(s)}${s.look === 'now' ? SEMA : ''}<b>${s.name}</b></a></li>`).join('')}
        <li style="--x:${X[list.length % 4]}px"><a class="med prize ${all ? 'won' : ''}" href="#"><span class="card">${cardFace(c, all)}</span><b>Your Course Card</b></a></li></ol>
      <div class="map-dock"><div><small class="eyebrow">${all ? 'Course Finished' : `Lesson ${i + 1}`}</small><strong>${all ? 'All lessons finished' : l.name}</strong></div><button class="key is-course"><span>${word(o, l)}</span></button></div>
    </section></main>`
}

// The winding line for D, drawn through the real centres of the stops.
function drawLine() {
  const svg = document.querySelector('.ld .line'); if (!svg) return
  const box = svg.parentElement.getBoundingClientRect()
  const pts = [...document.querySelectorAll('.ld .disc, .ld .med .card')].map(e => { const r = e.getBoundingClientRect(); return [r.left + r.width / 2 - box.left, r.top + r.height / 2 - box.top] })
  let d = `M${pts[0]}`; for (let k = 1; k < pts.length; k++) { const [a, b] = pts[k - 1], [x, y] = pts[k], m = (b + y) / 2; d += ` C${a},${m} ${x},${m} ${x},${y}` }
  svg.setAttribute('width', box.width); svg.setAttribute('height', box.height); svg.innerHTML = `<path d="${d}"/>`
}

function drawLayout() {
  const w = location.hash.slice(1).split(','), o = readHash(), list = lessonsFor(o), kind = Object.keys(LAYOUTS).find(k => w.includes(k)) || 'shelf'
  useCourse(o.course); document.title = `${LAYOUTS[kind]}: ${o.course.name}`
  document.body.innerHTML = header(o.course) + { shelf, board, now: nowCard, map }[kind](o, list) + '<nav class="tabbar"><span>Home</span><span class="on">Library</span><span>Profile</span></nav>'
  document.body.dataset.layout = kind
  const sh = document.querySelector('.shelf'), cur = document.querySelector('.shelf .now')
  if (sh && cur) sh.scrollLeft = cur.offsetLeft + cur.offsetWidth / 2 - sh.clientWidth / 2
  drawLine()
  // 'lessons' in the hash scrolls to the lessons, for the phone pictures.
  if (w.includes('lessons')) { const t = document.querySelector('.shelf, .board, .hero, .lvl'); scrollTo(0, t.getBoundingClientRect().top + scrollY - 72) }
}
