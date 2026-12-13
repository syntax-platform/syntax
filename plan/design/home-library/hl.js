// Shared by the Home, Library and card mockups. Only a picture: nothing here is product code.
// The hash is a list of words: a layout, n0 n2 n8 (how many courses), fin (all of them finished), a course to lead, dark.
const KEYS = ['circuits', 'sound', 'springs', 'orbits', 'sorting', 'charts', 'counting', 'clocks']
// Where the learner is. The same standings as today's demo account, plus Charts, not started.
const AT = {
  circuits: { done: 2, page: 3, opened: 'Today' }, sound: { done: 2, page: 0, opened: 'Yesterday' }, springs: { done: 1, page: 5, opened: 'Tuesday' },
  orbits: { done: 0, page: 0 }, sorting: { done: 0, page: 0 }, charts: { done: 0, page: 0 },
  counting: { done: 4, page: 0, opened: '4 Dec', finished: '4 Dec 2026' }, clocks: { done: 4, page: 0, opened: '28 Nov', finished: '28 Nov 2026' },
}
// One ground colour for each course. Charts leaves the rose it shares with Counting today.
const GROUND = { springs: '#b85707', sound: '#0c7e7a', circuits: '#117c5b', charts: '#8632ae', counting: '#ca2a56', clocks: '#146ec2', orbits: '#4348d6', sorting: '#6c3ce5' }
const courseOf = (k, fresh) => { const c = COURSES.find(x => x.key === k), at = fresh ? { done: 0, page: 0 } : AT[k], n = c.lessons.length, next = c.lessons[Math.min(at.done, n - 1)]
  return { ...c, ...at, n, next, fin: at.done === n, going: at.done < n && (at.done > 0 || at.page > 0), short: c.name } }
const LISTS = { 0: [], 2: ['circuits', 'springs'], 8: KEYS }

function readHash() {
  const w = location.hash.slice(1).split(','), has = x => w.includes(x), n = has('n0') ? 0 : has('n2') ? 2 : 8
  document.documentElement.dataset.theme = has('dark') ? 'dark' : 'light'
  const list = has('fin') ? ['counting', 'clocks'] : LISTS[n]
  return { has, n: list.length, mine: list.map(k => courseOf(k)), more: KEYS.filter(k => !list.includes(k)).map(k => courseOf(k, true)) }
}

const svg = (d, box = 24) => `<svg viewBox="0 0 ${box} ${box}" aria-hidden="true">${d}</svg>`
const ICON = {
  search: svg('<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/>'), menu: svg('<path d="M5 7h14M5 12h14M5 17h9"/>'), plus: svg('<path d="M12 5v14M5 12h14"/>'),
  tick: svg('<path d="M5 12.5l4.6 4.6L19 7.5"/>'), left: svg('<path d="M14.5 6l-6 6 6 6"/>'), right: svg('<path d="M9.5 6l6 6-6 6"/>'), sort: svg('<path d="M5 7h14M8 12h8M10.5 17h3"/>'),
  home: svg('<path d="M4 11l8-7 8 7v8a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 19z"/>'), lib: svg('<path d="M5 4v16M10 4v16M14.5 5l4.5 14.5"/>'), you: svg('<circle cx="12" cy="8" r="4"/><path d="M4.5 20.5c1-4 4-5.5 7.5-5.5s6.5 1.500 7.500 5.500"/>'),
  flip: svg('<path d="M4 12a8 8 0 0 1 13.700-5.600L20 8.500M20 4v4.500h-4.500M20 12a8 8 0 0 1-13.700 5.600L4 15.500M4 20v-4.500h4.500"/>'),
}

// ---- Patterns. Each one is worked out from the course's own subject, so no two can look alike. ----
const R = n => Math.round(n * 10) / 10
const line = pts => 'M' + pts.map(p => p.map(R).join(' ')).join('L')
const PATTERN = {
  // Coils seen from the side: the curve a point on a rolling spring draws.
  springs: () => Array.from({ length: 7 }, (_, r) => { const p = []; for (let t = -2; t < 60; t += .22) p.push([t * 5.2 + Math.sin(t) * 13 + (r % 2) * 16, 18 + r * 36 - Math.cos(t) * 13]); return `<path d="${line(p)}"/>` }).join(''),
  // Two sounds meeting: rings spreading from two places.
  sound: () => [[50, 190], [200, 60]].map(([x, y]) => Array.from({ length: 15 }, (_, i) => `<circle cx="${x}" cy="${y}" r="${12 + i * 15}"/>`).join('')).join(''),
  // Wires on a board: straight runs, square turns and a pad where each one stops.
  circuits: () => { let s = 11; const rnd = n => (s = (s * 16807) % 2147483647) % n; return Array.from({ length: 44 }, () => { let x = rnd(13) * 20, y = rnd(13) * 20; const p = [[x, y]]; for (let i = 0; i < 4; i++) { i % 2 ? (y += (rnd(5) - 2) * 20) : (x += (rnd(5) - 2) * 20); p.push([x, y]) } return `<path d="${line(p)}"/><circle class="dot" cx="${p[0][0]}" cy="${p[0][1]}" r="3.2"/><circle class="dot" cx="${x}" cy="${y}" r="3.2"/>` }).join('') },
  // One set of figures drawn at a dozen different scales.
  charts: () => Array.from({ length: 13 }, (_, r) => { const p = []; for (let i = 0; i <= 12; i++) p.push([i * 20, 24 + r * 19 - [0, 4, 2, 9, 6, 13, 10, 18, 12, 21, 17, 26, 22][i] * (.25 + r * .11)]); return `<path d="${line(p)}"/>` }).join(''),
  // Pascal's triangle, odd numbers large and even numbers small.
  counting: () => { let row = [1], o = ''; for (let r = 0; r < 17; r++) { row.forEach((v, i) => { o += `<circle class="dot" cx="${R(120 + (i - r / 2) * 15)}" cy="${R(6 + r * 14)}" r="${v ? 5 : 1.6}"/>` }); row = [1, ...row.slice(1).map((v, i) => (v + row[i]) % 2), 1] } return o },
  // Sixty minutes round a clock, each joined to its double.
  clocks: () => Array.from({ length: 60 }, (_, i) => { const at = k => [120 + 116 * Math.cos(k * Math.PI / 30 - Math.PI / 2), 120 + 116 * Math.sin(k * Math.PI / 30 - Math.PI / 2)]; return `<path d="${line([at(i), at(i * 2 % 60)])}"/>` }).join('') + '<circle cx="120" cy="120" r="116"/>',
  // Orbits that share one sun, as Kepler drew them.
  orbits: () => Array.from({ length: 11 }, (_, i) => { const a = 16 + i * 15, e = .55, b = a * Math.sqrt(1 - e * e), t = i * 2.1; return `<g transform="rotate(-28 92 140)"><ellipse cx="${R(92 + a * e)}" cy="140" rx="${a}" ry="${R(b)}"/><circle class="dot" cx="${R(92 + a * e + a * Math.cos(t))}" cy="${R(140 + b * Math.sin(t))}" r="3.6"/></g>` }).join(''),
  // A bubble sort, left to right: every line is one card finding its place.
  sorting: () => { const a = [9, 3, 12, 6, 1, 10, 4, 13, 7, 2, 11, 5, 8, 0], tr = {}; a.forEach((v, i) => (tr[v] = [[-4, i]])); let x = 0; for (let pass = 0; pass < 13; pass++) { for (let i = pass % 2; i < 13; i += 2) if (a[i] > a[i + 1]) [a[i], a[i + 1]] = [a[i + 1], a[i]]; x += 19; a.forEach((v, i) => tr[v].push([x, i])) } return Object.values(tr).map(p => `<path d="M${p.map(([x, i], k) => { const y = 8 + i * 17.2; if (!k) return `${x} ${R(y)}`; const q = p[k - 1], my = 8 + q[1] * 17.2; return `C${x - 9} ${R(my)} ${x - 10} ${R(y)} ${x} ${R(y)}` }).join('')}"/>`).join('') },
}
const patternUrl = (k, w = 1.6) => `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 240" preserveAspectRatio="xMidYMid slice"><style>path,circle,ellipse{fill:none;stroke:#fff;stroke-width:${w};stroke-linejoin:round;stroke-linecap:round}.dot{fill:#fff;stroke:none}</style>${PATTERN[k]()}</svg>`).replace(/'/g, '%27')}")`
const sheet = document.createElement('style'); sheet.textContent = KEYS.map(k => `.c-${k}{--c:${GROUND[k]};--pattern:${patternUrl(k)};--pattern-fine:${patternUrl(k, .6)}}`).join('\n'); document.head.append(sheet)

// ---- Small parts ----
const obj = c => `<img class="obj o-${c.key}" src="art/${c.key}.webp" alt="" draggable="false">`
const cover = (c, inside = '') => `<span class="cv c-${c.key}">${obj(c)}${inside}</span>`
const pips = c => `<span class="pips" role="img" aria-label="${c.done} of ${c.n} lessons finished">${c.lessons.map((_, i) => `<i class="${i < c.done ? 'on' : ''}">${i === c.done && c.page ? `<b style="width:${Math.round(c.page / c.next.pages * 100)}%"></b>` : ''}</i>`).join('')}</span>`
const tick = '<span class="tick" aria-label="Finished">' + ICON.tick + '</span>'
const standing = c => c.fin ? 'Finished' : c.going ? `Lesson ${c.done + 1} of ${c.n}` : `${c.n} lessons`
const open = c => `href="../in-course/layouts.html#map,${c.key},${c.fin ? 'done' : c.going ? 'mid' : 'new'}"`
const key = (word, cls = '') => `<span class="key ${cls}"><span>${word}</span></span>`
const sema = (cls = '') => `<img class="sema ${cls}" src="art/sema.png" alt="" draggable="false">`
const AIS = '<span class="ais"><i style="background:#10a37f"></i><i style="background:#4b8df8"></i><i style="background:#d97757"></i></span>'
const bar = (on, over = '') => `<header class="bar ${over}"><a class="mark" href="#">Syntax <b>Dev</b></a><nav class="tabs"><a class="${on === 'Home' ? 'on' : ''}" href="home.html#board,n8">Home</a><a class="${on === 'Library' ? 'on' : ''}" href="library.html#covers,n8">Library</a></nav><span class="bar-end"><button class="ib" aria-label="Search">${ICON.search}</button><button class="ib wide" aria-label="Create">${AIS}</button><button class="ib" aria-label="Menu">${ICON.menu}</button><img class="face" src="art/sema-face.png" alt="Profile"></span></header>`
const dock = on => `<nav class="dock">${[['Home', 'home'], ['Library', 'lib'], ['Profile', 'you']].map(([w, i]) => `<a class="${w === on ? 'on' : ''}">${ICON[i]}<span>${w}</span></a>`).join('')}</nav>`
