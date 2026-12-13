// Two Homes the learner chooses between in Settings: the Stage (the default) and the Board.
// The Desk is a third idea, kept here and parked.
const what = c => c.fin ? 'See Your Card' : c.going ? 'Continue' : 'Start'
const lead = o => [...o.mine, ...o.more].find(c => o.has(c.key)) || o.mine.find(c => !c.fin) || o.mine[0] || o.more[0]
// One line for each course, short enough that it is never cut off.
const LINE = {
  circuits: 'Build the gates a computer thinks with.', sound: 'See a sound as a wave, then change it.',
  springs: 'Find out what sets a bounce or a swing.', orbits: 'Why the Moon falls and never lands.',
  sorting: 'Put a muddled line in order, four ways.', charts: 'Spot the tricks a chart can play on you.',
  counting: 'Count every way without listing them all.', clocks: 'Use a clock to solve what is left over.' }
const short = c => LINE[c.key]
const eyebrow = (c, none) => none ? `${c.subject}<i></i>${c.n} Lessons` : c.fin ? `${ICON.tick}Course Finished<i></i>${c.opened}` : `${c.name}<i></i>Lesson ${c.done + 1} of ${c.n}`
const title = (c, none) => none || c.fin ? c.name : c.next.name
const below = (c, none) => none ? `<p>${short(c)}</p>` : pips(c)

// ---- A. The Board: tiles of different sizes that lock together, the lesson to do next the largest. ----
// The dial has one arc for each course, filled as far as you have come in it.
function dial(list) {
  const arcs = list.length ? list : [{ n: 1, done: 0 }], all = arcs.reduce((t, c) => t + c.n, 0), gap = list.length > 1 ? 9 : 0, r = 41
  const pt = a => [50 + r * Math.cos((a - 90) * Math.PI / 180), 50 + r * Math.sin((a - 90) * Math.PI / 180)].map(v => v.toFixed(2)).join(' ')
  const arc = (a, b) => b - a >= 359.9 ? `M50 ${50 - r}A${r} ${r} 0 1 1 49.99 ${50 - r}` : `M${pt(a)}A${r} ${r} 0 ${b - a > 180 ? 1 : 0} 1 ${pt(b)}`
  let a = gap / 2; const d = arcs.map(c => { const w = (360 - gap * arcs.length) * c.n / all, s = a; a += w + gap; const part = c.n ? (c.done + (c.page ? c.page / c.next.pages : 0)) / c.n : 0
    return `<g class="${c.key ? `c-${c.key}` : ''}"><title>${c.name ? `${c.name}, ${c.done} of ${c.n}` : ''}</title><path d="${arc(s, s + w)}"/>${part ? `<path class="on" d="${arc(s, s + w * part)}"/>` : ''}</g>` }).join('')
  return `<span class="dial"><svg viewBox="0 0 100 100">${d}</svg><span><b>${list.reduce((t, c) => t + c.done, 0)}</b>${list.length ? 'lessons' : 'so far'}</span></span>`
}
const subjects = list => [...new Set(list.map(c => c.subject))].map(s => { const cs = list.filter(c => c.subject === s); return { s, cs, done: cs.reduce((t, c) => t + c.done, 0), n: cs.reduce((t, c) => t + c.n, 0) } }).sort((a, b) => b.done - a.done)

function board(o) {
  const L = lead(o), none = !o.n, rest = o.mine.filter(c => c !== L && !c.fin), sugg = none ? o.more.filter(c => c !== L).slice(0, 4) : rest.length < 4 ? o.more.slice(0, 4 - rest.length) : []
  const tile = (c, add) => `<a class="bt c-${c.key}" ${open(c)}>${cover(c, `<span class="bt-w"><strong>${c.name}</strong>${add ? '<small>From Syntax</small>' : c.going ? pips(c) : `<small>${standing(c)}</small>`}</span>${add ? `<span class="tick add">${ICON.plus}</span>` : ''}`)}</a>`
  return bar('Home') + `<main class="board">
    <section class="tile hello">${sema()}<div><h1>${none ? 'Welcome to Syntax' : 'Welcome Back, Ada'}</h1><p class="small">${none ? 'Press a course to begin.' : o.mine.every(c => c.fin) ? 'You have finished everything here.' : 'Pick up where you left off.'}</p></div></section>
    <a class="lead c-${L.key}" ${open(L)}><span class="ground"></span>${obj(L)}${L.fin ? tick : ''}<span class="lead-w words"><span><small class="eb">${eyebrow(L, none)}</small><h2>${title(L, none)}</h2>${none ? below(L, none) : ''}</span><span>${none ? '' : below(L, none)}${key(what(L), 'white')}</span></span></a>
    <a class="tile prog" href="#"><h3>Your Progress</h3>${dial(o.mine)}<ul>${none ? '<li class="first">Finish a lesson and it shows here.</li>' : subjects(o.mine).filter(s => s.done).slice(0, 3).map(s => `<li><b>${s.done}</b>${s.s}</li>`).join('')}</ul></a>
    <section class="row"><h3>${none ? 'Or Start With' : 'Next Up'}</h3><div class="row-in">${rest.slice(0, 4).map(c => tile(c)).join('')}${sugg.map(c => tile(c, 1)).join('')}<a class="bt newc" href="#"><span><span class="add-ic">${ICON.plus}</span><strong>${none ? 'Make a Course' : 'Add a Course'}</strong></span></a></div></section>
  </main>` + dock('Home')
}

// ---- B. The Stage: one course fills the screen, and the tray under it changes which one. ----
const stageWords = (c, none) => `<small class="eb">${eyebrow(c, none)}</small><h1>${title(c, none)}</h1>${none ? below(c, none) : `<div class="st-p">${pips(c)}${c.page ? `<small>Page ${c.page} of ${c.next.pages}</small>` : ''}</div>`}<div class="st-b"><a ${open(c)}>${key(`<b>${what(c)}</b><i>${ICON.right}</i>`, 'white cta')}</a><a ${open(c)}>${key('All Lessons', 'quiet')}</a></div>`
function stage(o) {
  const list = o.n ? o.mine : o.more, c = lead(o), none = !o.n
  document.body.className = `on-stage c-${c.key}`
  return `<div class="stage ground" data-ground></div>` + bar('Home', 'over') + `<main class="st words">
    <a class="st-o" ${open(c)} tabindex="-1" aria-hidden="true">${obj(c)}</a>
    <div class="st-w" aria-live="polite">${stageWords(c, none)}</div>
    <nav class="tray" aria-label="${none ? 'Courses to start with' : 'Your courses'}"><div>${list.map(x => `<button class="chip c-${x.key} ${x === c ? 'on' : ''}" data-k="${x.key}" aria-pressed="${x === c}" aria-label="${x.name}, ${standing(x)}">${cover(x, (x.fin ? tick : '') + (x.going ? pips(x) : ''))}<span>${x.name}</span></button>`).join('')}<a class="chip more" href="#"><span class="cv"><span class="add-ic">${ICON.plus}</span></span><span>${none ? 'Make a Course' : 'Add a Course'}</span></a></div></nav>
  </main>` + dock('Home')
}

// Changing course: its colour floods out of the tile you pressed, the object leaves the tile and lands
// on the floor, and the words follow. Only transform and opacity move, and a second press takes over at once.
const still = matchMedia('(prefers-reduced-motion: reduce)')
const OUT = 'cubic-bezier(.2,.8,.2,1)', LAND = 'cubic-bezier(.3,1.35,.5,1)'
let turn = 0
function change(k) {
  const o = readHash(), none = !o.n, list = o.n ? o.mine : o.more, c = list.find(x => x.key === k), chip = document.querySelector(`[data-k="${k}"]`), was = document.querySelector('.chip.on')
  if (!c || chip === was) return
  hello?.close()
  const me = ++turn, q = s => document.querySelector(s), old = q('[data-ground]'), body = document.body, way = chip.offsetLeft > was.offsetLeft ? 1 : -1
  const from = chip.querySelector('.cv').getBoundingClientRect(), x = from.left + from.width / 2, y = from.top + from.height / 2
  document.querySelectorAll('.flood, .ghost').forEach(e => e.remove())
  was.classList.remove('on'); was.setAttribute('aria-pressed', false); chip.classList.add('on'); chip.setAttribute('aria-pressed', true)
  chip.scrollIntoView({ block: 'nearest', inline: 'center', behavior: still.matches ? 'auto' : 'smooth' })
  const stand = q('.st-o .obj'), leaving = stand.getBoundingClientRect(), ghost = stand.cloneNode(); ghost.classList.add('ghost')
  q('.st-o').innerHTML = obj(c); q('.st-o').href = `../in-course/layouts.html#map,${c.key}`; q('.st-w').innerHTML = stageWords(c, none)
  const ground = old.cloneNode(); body.className = `on-stage c-${k}`; old.className = `stage ground c-${was.dataset.k}`; old.removeAttribute('data-ground'); old.after(ground)
  const done = () => document.querySelectorAll('.stage:not([data-ground]), .flood, .ghost').forEach(e => e.remove())
  if (still.matches) return done()
  const r = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y)) + 8, flood = document.createElement('i')
  flood.className = 'flood'; Object.assign(flood.style, { left: `${x - r}px`, top: `${y - r + scrollY}px`, width: `${2 * r}px`, height: `${2 * r}px` }); ground.before(flood)
  flood.animate({ transform: ['scale(.02)', 'scale(1)'] }, { duration: 520, easing: 'cubic-bezier(.35,.1,.2,1)', fill: 'both' })
  ground.animate({ opacity: [0, 1] }, { duration: 300, delay: 300, fill: 'both' }).finished.then(() => me === turn && done()).catch(() => {})
  q('.st').append(ghost); const st = q('.st').getBoundingClientRect(); Object.assign(ghost.style, { inset: 'auto', left: `${leaving.left - st.left}px`, top: `${leaving.top - st.top}px`, width: `${leaving.width}px`, height: `${leaving.height}px` })
  ghost.animate({ transform: ['none', `translateX(${-way * 90}px) scale(.9)`], opacity: [1, 0] }, { duration: 200, easing: 'ease-in', fill: 'both' })
  const img = q('.st-o .obj'), to = img.getBoundingClientRect(), s = from.width / to.width
  img.animate([{ transform: `translate(${x - to.left - to.width / 2}px, ${y - to.top - to.height / 2}px) scale(${s})`, opacity: 0 }, { opacity: 1, offset: .25 }, { transform: 'none', opacity: 1 }], { duration: 620, easing: LAND, fill: 'backwards' })
  ;[...q('.st-w').children].forEach((e, i) => e.animate({ transform: [`translateX(${way * 28}px)`, 'none'], opacity: [0, 1] }, { duration: 320, delay: 170 + i * 45, easing: OUT, fill: 'backwards' }))
}

// ---- C. The Desk: the course you are in stands on the desk; the others wait on the shelf above it. ----
function table(o) {
  const none = !o.n, L = none ? null : lead(o), mine = o.mine.filter(c => c !== L), extra = o.more.slice(0, none ? 7 : Math.max(0, 5 - mine.length)), others = [...mine, ...extra]
  const item = x => `<li class="c-${x.key}"><a ${open(x)} aria-label="${x.name}, ${standing(x)}"><span class="it">${obj(x)}</span><span class="tag"><strong>${x.name}</strong>${x.going ? pips(x) : `<small>${x.fin ? `${ICON.tick}Finished` : !none && extra.includes(x) ? 'From Syntax' : standing(x)}</small>`}</span></a></li>`
  document.body.className = `on-desk ${L ? `c-${L.key}` : 'bare'}`
  return bar('Home') + `<main class="desk">
    <h1 class="dk-hi">${none ? '' : sema()}${none ? 'Welcome to Syntax' : 'Welcome Back, Ada'}</h1>
    <ul class="shelf n${others.length}">${others.map(item).join('')}<li class="plus"><a href="#"><span class="it"><span class="add-ic">${ICON.plus}</span></span><span class="tag"><strong>${none ? 'Make a Course' : 'Add a Course'}</strong></span></a></li></ul>
    <section class="top">${L ? `<a class="dk-o" ${open(L)}>${obj(L)}</a><div class="dk-w"><small class="eb">${eyebrow(L)}</small><h2>${L.next.name}</h2>${pips(L)}<a ${open(L)}>${key(what(L), 'white')}</a></div>` : `<div class="dk-s">${sema()}</div><div class="dk-w"><h2>Take One Off the Shelf</h2><p>Press a course and it opens here. Each one is four short lessons.</p></div>`}</section>
  </main>` + dock('Home')
}

// ---- The welcome: a white tab drops in at the top, says hello, folds down to a small one, then closes to a line and is gone. ----
// It is drawn as two round ends and a middle, so it can change width with transforms alone. Scrolling or pressing anything folds it away early.
let hello = null
function welcome(o) {
  document.querySelector('.wt')?.remove(); hello = null
  if (o.has('quiet')) return
  const el = document.createElement('div'); el.className = 'wt'; el.setAttribute('role', 'status')
  el.innerHTML = `<span class="wt-s"><i></i><i></i><i></i></span><span class="wt-a">${sema()}<span>${o.n ? 'Welcome Back, Ada' : 'Welcome to Syntax'}</span></span><span class="wt-b" aria-hidden="true">${o.n ? 'Welcome Back' : 'Welcome'}</span>`
  document.body.append(el)
  const [l, m, r] = el.querySelectorAll('i'), shape = el.querySelector('.wt-s'), big = el.querySelector('.wt-a'), small = el.querySelector('.wt-b'), face = big.firstElementChild
  const W = el.offsetWidth, H = el.offsetHeight, K = .64, w = (small.offsetWidth + 34) / K, cut = (W - Math.max(w, H)) / 2
  const go = (e, f, duration, o = {}) => e.animate(f, { duration, fill: 'both', easing: 'cubic-bezier(.5,0,.15,1)', ...o }), wait = ms => new Promise(f => setTimeout(f, ms))
  let wake; const early = new Promise(f => (wake = f)); hello = { close: () => wake() }
  if (o.has('tab')) return
  if (o.has('small')) { go(l, { transform: `translateX(${cut}px)` }, 1); go(r, { transform: `translateX(${-cut}px)` }, 1); go(m, { transform: `scaleX(${(W - H - 2 * cut) / (W - H)})` }, 1); go(shape, { transform: `scale(${K})` }, 1); go(big, { opacity: 0 }, 1); go(small, { opacity: 1 }, 1); return }
  if (still.matches) { go(el, { opacity: [0, 1] }, 200); Promise.race([wait(3200), early]).then(() => go(el, { opacity: [1, 0] }, 200).finished.then(() => el.remove())); return }
  ;(async () => {
    go(el, [{ transform: 'translateY(-140px)' }, { transform: 'none' }], 620, { easing: 'cubic-bezier(.25,1.4,.45,1)' })
    go(face, [{ transform: 'translateY(34px) scale(.7)' }, { transform: 'none' }], 520, { delay: 260, easing: 'cubic-bezier(.3,1.7,.5,1)' })
    await Promise.race([wait(2900), early])
    go(big, [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'scale(.72)' }], 240)
    go(l, { transform: ['none', `translateX(${cut}px)`] }, 460); go(r, { transform: ['none', `translateX(${-cut}px)`] }, 460); go(m, { transform: ['none', `scaleX(${(W - H - 2 * cut) / (W - H)})`] }, 460)
    go(shape, { transform: ['none', `scale(${K})`] }, 460); go(small, [{ opacity: 0, transform: 'scale(1.3)' }, { opacity: 1, transform: 'none' }], 260, { delay: 200 })
    await wait(1350)
    go(small, { opacity: [1, 0], transform: ['none', 'scaleY(.2)'] }, 130)
    await go(shape, { transform: [`scale(${K})`, `scale(${K * 1.12}, .05)`] }, 210).finished
    await go(shape, [{ transform: `scale(${K * 1.12}, .05)`, opacity: 1 }, { transform: 'scale(0, .05)', opacity: .9 }], 240, { easing: 'cubic-bezier(.6,0,.6,1)' }).finished
    el.remove()
  })()
}
addEventListener('scroll', () => scrollY > 24 && hello?.close(), { passive: true })
addEventListener('pointerdown', () => hello?.close())

const HOMES = { stage, board, table }
function draw() {
  const o = readHash(), k = Object.keys(HOMES).find(o.has) || 'stage'
  document.body.className = ''; document.body.innerHTML = HOMES[k](o); document.title = { board: 'The Board', stage: 'The Stage', table: 'The Desk' }[k]
  const on = document.querySelector('.tray .on'); if (on) on.parentElement.scrollLeft = on.offsetLeft - (on.parentElement.clientWidth - on.offsetWidth) / 2
  k === 'stage' ? welcome(o) : document.querySelector('.wt')?.remove()
}
addEventListener('hashchange', draw); document.fonts.load('600 20px "Lexend Variable"').then(draw, draw)
addEventListener('click', e => { const b = e.target.closest('[data-k]'); if (b) change(b.dataset.k); if (e.target.closest('a[href="#"]')) e.preventDefault() })
const step = d => { let t = document.querySelector('.tray .on'); t = d > 0 ? t?.nextElementSibling : t?.previousElementSibling; if (t?.dataset.k) { change(t.dataset.k); return t } }
addEventListener('keydown', e => { if (/^Arrow(Left|Right)$/.test(e.key) && document.querySelector('.tray')) { const t = step(e.key === 'ArrowRight' ? 1 : -1); if (document.activeElement?.dataset?.k) t?.focus({ preventScroll: true }) } })
// On a phone a sideways swipe across the object does the same.
let down = null
addEventListener('touchstart', e => { down = e.target.closest('.st-o, .st-w') ? [e.touches[0].clientX, e.touches[0].clientY] : null }, { passive: true })
addEventListener('touchend', e => { if (!down) return; const t = e.changedTouches[0], dx = t.clientX - down[0]; if (Math.abs(dx) > 48 && Math.abs(dx) > 2 * Math.abs(t.clientY - down[1])) step(dx < 0 ? 1 : -1) }, { passive: true })
