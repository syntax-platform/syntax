// Shared by the three AI tab mockups. Only a picture: nothing here is product code.
// The hash is a list of words: a page (courses, ai, connect, or a course's key), new (no AI connected yet),
// menu (the phone menu open), closed (the space shut, so the site shows), dark.
const BRAND = '../../../src/site/create/brand/'
const AIS = {
  chatgpt: { name: 'ChatGPT', who: 'School and work accounts', open: 'chatgpt.com',
    add: 'Press the plus, then Add custom MCP server. Name it Syntax, paste the link and press Create as a plugin.',
    sign: 'Use your Syntax account when ChatGPT asks.', ask: 'In a new chat, type @ and choose Syntax. Then say what you want to learn.' },
  gemini: { name: 'Gemini', who: '18 and over, in the US', open: 'gemini.google.com',
    add: 'Under Custom apps, press Add a custom app. Paste the link and press Next.',
    sign: 'Use your Syntax account when Gemini asks.', ask: 'In a chat, type @ and choose Syntax. Then say what you want to learn.' },
  claude: { name: 'Claude', who: '18 and over, free accounts too', open: 'claude.ai',
    add: 'Press Add, then Add custom connector. Paste the link, press Continue, then Add.',
    sign: 'Press Connect, then use your Syntax account.', ask: 'In a chat, press the plus and turn Syntax on. Then say what you want to learn.' },
}
const mark = (k, cls = '') => `<img class="${cls}" src="${BRAND}${k}.svg" alt="" draggable="false">`
const sema = (cls = '') => `<img class="sema ${cls}" src="art/sema.png" alt="" draggable="false">`

const svg = (d, box = 24) => `<svg viewBox="0 0 ${box} ${box}" aria-hidden="true">${d}</svg>`
const ICON = {
  back: svg('<path d="M19 12H5M11 6l-6 6 6 6"/>'), left: svg('<path d="M14.5 6l-6 6 6 6"/>'), right: svg('<path d="M9.5 6l6 6-6 6"/>', 24).replace('<svg', '<svg class="chev"'),
  more: svg('<circle cx="5.5" cy="12" r="1.2"/><circle cx="12" cy="12" r="1.2"/><circle cx="18.5" cy="12" r="1.2"/>'),
  search: svg('<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/>'), plus: svg('<path d="M12 5v14M5 12h14"/>'),
  lock: svg('<rect x="5" y="11" width="14" height="9" rx="2.5"/><path d="M8.5 11V8a3.5 3.5 0 0 1 7 0v3"/>'),
  globe: svg('<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5c2.5 2.6 2.5 14.4 0 17M12 3.5c-2.5 2.6-2.5 14.4 0 17"/>'),
  copy: svg('<rect x="8.5" y="8.5" width="11" height="11" rx="2.5"/><path d="M15.5 8.5V6a1.5 1.5 0 0 0-1.5-1.5H6A1.5 1.5 0 0 0 4.5 6v8A1.5 1.5 0 0 0 6 15.5h2.5"/>'),
  open: svg('<path d="M9 5h10v10M19 5L6 18"/>'), pen: svg('<path d="M15.5 5.5l3 3L9 18H6v-3z"/>'), bin: svg('<path d="M5 7h14M10 7V5h4v2M7 7l1 12.5h8L17 7"/>'),
  book: svg('<path d="M5 4.5h11.5v15H5zM16.5 7.5H19v12H7.5"/>'), gear: svg('<circle cx="12" cy="12" r="3"/><path d="M12 3.5v2.2M12 18.3v2.2M3.5 12h2.2M18.3 12h2.2M6 6l1.6 1.6M16.4 16.4L18 18M6 18l1.6-1.6M16.4 7.6L18 6"/>'),
  grid: svg('<rect x="4.5" y="4.5" width="6" height="6" rx="1.5"/><rect x="13.5" y="4.5" width="6" height="6" rx="1.5"/><rect x="4.5" y="13.5" width="6" height="6" rx="1.5"/><rect x="13.5" y="13.5" width="6" height="6" rx="1.5"/>'),
  tick: svg('<path d="M5 12.5l4.6 4.6L19 7.5"/>'), x: svg('<path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/>'), link: svg('<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>'),
}

// ---- Courses this person made with their AI. Invented for the picture; the first two are the owner's own subject. ----
const R = n => Math.round(n * 10) / 10
const PATTERN = {
  // The unit circle: a turn cut every fifteen degrees, with the point where each cut meets the circle.
  unit: () => '<circle cx="120" cy="120" r="96"/>' + Array.from({ length: 24 }, (_, i) => { const a = i * Math.PI / 12, x = R(120 + 96 * Math.cos(a)), y = R(120 - 96 * Math.sin(a)); return `<path d="M120 120L${x} ${y}"/><circle class="dot" cx="${x}" cy="${y}" r="${i % 2 ? 2.4 : 4}"/>` }).join(''),
  // Sine waves, each one a little taller and a little faster than the one above it.
  waves: () => Array.from({ length: 10 }, (_, r) => { const p = []; for (let x = -4; x <= 244; x += 4) p.push(`${x} ${R(14 + r * 24 - (5 + r * 1.3) * Math.sin(x / (14 + r * 2.2)))}`); return `<path d="M${p.join('L')}"/>` }).join(''),
  // A whole bar cut into halves, thirds, quarters and on down.
  parts: () => Array.from({ length: 9 }, (_, r) => `<rect x="10" y="${12 + r * 25}" width="220" height="17" rx="4"/>` + Array.from({ length: r + 1 }, (_, i) => `<path d="M${R(10 + 220 * (i + 1) / (r + 2))} ${12 + r * 25}v17"/>`).join('')).join(''),
}
const patternUrl = k => `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 240" preserveAspectRatio="xMidYMid slice"><style>path,circle,rect{fill:none;stroke:#fff;stroke-width:1.6;stroke-linejoin:round;stroke-linecap:round}.dot{fill:#fff;stroke:none}</style>${PATTERN[k]()}</svg>`).replace(/'/g, '%27')}")`
const COURSES = [
  { key: 'unit', name: 'The Unit Circle', c: '#146ec2', ai: 'claude', changed: 'Today', open: 'link', lessons: ['Angles in Turns', 'Radians', 'Sine and Cosine on the Circle', 'Special Angles'] },
  { key: 'waves', name: 'Sine and Cosine Graphs', c: '#0c7e7a', ai: 'claude', changed: 'Yesterday', open: 'me', lessons: ['From the Circle to a Wave', 'How Tall: Amplitude', 'How Often: Period', 'Sliding a Wave', 'Solving With a Graph'] },
  { key: 'parts', name: 'Fractions Without Fear', c: '#b85707', ai: 'claude', changed: '9 Dec', open: 'me', lessons: ['Parts of a Whole', 'Fractions That Are Equal', 'Adding Fractions'] },
]
{ const s = document.createElement('style'); s.textContent = COURSES.map(c => `.c-${c.key}{--c:${c.c};--pattern:${patternUrl(c.key)}}`).join('\n'); document.head.append(s) }
const cover = c => `<span class="cv c-${c.key}"></span>`

// ---- The course components, each drawn small. The names are the ones a learner sees in a lesson. ----
const C = (d) => `<svg viewBox="0 0 160 64" aria-hidden="true">${d}</svg>`
const COMPONENTS = [
  ['Read', 'A short idea, with a picture.', C('<path d="M16 18h60M16 28h70M16 38h52M16 48h64"/><rect x="100" y="14" width="44" height="36" rx="6" class="ac"/><circle cx="114" cy="26" r="4" class="af"/><path class="ac" d="M104 46l12-10 8 6 8-8 10 12"/>')],
  ['Choose One', 'Pick the one right answer.', C('<rect x="16" y="10" width="128" height="12" rx="6"/><rect x="16" y="26" width="128" height="12" rx="6" class="ac"/><rect x="16" y="42" width="128" height="12" rx="6"/><circle cx="28" cy="32" r="3" class="af"/>')],
  ['Choose Many', 'Pick every right answer.', C('<rect x="20" y="10" width="11" height="11" rx="3" class="af"/><path d="M40 15.5h80M40 31.5h96M40 47.5h70"/><rect x="20" y="26" width="11" height="11" rx="3"/><rect x="20" y="42" width="11" height="11" rx="3" class="af"/>')],
  ['Keypad', 'Type a number or a sum.', C('<rect x="16" y="12" width="56" height="40" rx="8" class="ac"/><path d="M34 26v12M28 32h12M48 25l8 14"/>' + [0, 1, 2].map(i => [0, 1].map(j => `<rect x="${88 + i * 20}" y="${14 + j * 20}" width="16" height="16" rx="4" class="tf"/>`).join('')).join(''))],
  ['Graph', 'Drag a slider and watch it move.', C('<path d="M16 32h128M24 8v42" stroke-width="1.2"/><path class="ac" stroke-width="2.4" d="M24 32C34 10 44 10 54 32S74 54 84 32 104 10 114 32 134 54 144 32"/><path d="M40 56h80" stroke-width="2.4"/><circle cx="84" cy="56" r="5" class="af"/>')],
  ['Match Pairs', 'Join each one to its partner.', C('<rect x="16" y="8" width="38" height="13" rx="4"/><rect x="16" y="26" width="38" height="13" rx="4"/><rect x="16" y="44" width="38" height="13" rx="4"/><rect x="106" y="8" width="38" height="13" rx="4"/><rect x="106" y="26" width="38" height="13" rx="4"/><rect x="106" y="44" width="38" height="13" rx="4"/><path class="ac" d="M54 14.5C80 14.5 80 50.5 106 50.5M54 32.5C80 32.5 80 14.5 106 14.5M54 50.5C80 50.5 80 32.5 106 32.5"/>')],
  ['Put in Order', 'Drag the steps into place.', C('<rect x="30" y="8" width="100" height="13" rx="4"/><rect x="38" y="25" width="100" height="13" rx="4" class="ac"/><rect x="30" y="42" width="100" height="13" rx="4"/><path d="M116 12.5h6M116 16.5h6M124 29.5h6M124 33.5h6M116 46.5h6M116 50.5h6"/><text x="38" y="18.5" font-size="9" fill="currentColor" stroke="none">1</text><text x="46" y="35.5" font-size="9" fill="currentColor" stroke="none">2</text><text x="38" y="52.5" font-size="9" fill="currentColor" stroke="none">3</text>')],
  ['Build From Tiles', 'Make the answer from tiles.', C('<rect x="16" y="8" width="128" height="20" rx="6" stroke-dasharray="3 4"/><rect x="22" y="12" width="28" height="12" rx="3" class="ac"/><rect x="54" y="12" width="20" height="12" rx="3" class="ac"/><rect x="24" y="38" width="28" height="14" rx="4" class="tf"/><rect x="58" y="38" width="20" height="14" rx="4" class="tf"/><rect x="84" y="38" width="34" height="14" rx="4" class="tf"/><rect x="124" y="38" width="16" height="14" rx="4" class="tf"/>')],
]
const components = () => `<h2 class="sec-h">These Are the Course Components</h2><p class="pg-lead" style="margin:-4px 0 14px">Your AI makes every lesson from these. Each one checks the answer and says why.</p>
  <div class="comps">${COMPONENTS.map(([n, l, pic]) => `<div class="comp">${pic}<b>${n}</b><small>${l}</small></div>`).join('')}</div>`

// ---- State ----
const S = { page: 'courses', connected: ['claude'], pick: null, menu: false, closed: false, pop: null, open: {}, may: { make: true, change: true, publish: true, progress: false }, inLib: { unit: true, waves: true, parts: false } }
COURSES.forEach(c => (S.open[c.key] = c.open))
function readHash() {
  const w = location.hash.slice(1).split(',').filter(Boolean), has = x => w.includes(x)
  document.documentElement.dataset.theme = has('dark') ? 'dark' : 'light'
  if (has('new')) S.connected = []
  S.menu = has('menu'); S.closed = has('closed'); document.body.classList.toggle('search-open', has('search'))
  S.page = w.find(x => ['courses', 'ai', 'connect', ...COURSES.map(c => c.key)].includes(x)) || (S.connected.length ? 'courses' : 'connect')
  S.pick = S.connected.length ? null : 'claude'
}
function writeHash() {
  const w = [S.page]; if (!S.connected.length) w.push('new'); if (document.documentElement.dataset.theme === 'dark') w.push('dark')
  history.replaceState(null, '', '#' + w.join(','))
}
const aiNames = () => S.connected.map(k => AIS[k].name).join(' and ')
const course = k => COURSES.find(c => c.key === k)

// ---- Pages ----
function connectPage() {
  const none = !S.connected.length, p = S.pick && AIS[S.pick]
  const head = none
    ? `<div class="cover">${sema()}<h1 class="pg-h">Connect Your AI</h1><p class="pg-lead">Connect it once. Then ask it for any course, and it shows up here.</p></div>`
    : `<h1 class="pg-h">Connect Another AI</h1><p class="pg-lead">${aiNames()} is connected. Add another and both can make courses for you.</p>`
  const cards = Object.entries(AIS).map(([k, a]) => { const on = S.connected.includes(k)
    return `<button class="ai-c" data-pick="${k}" aria-pressed="${S.pick === k}">${mark(k)}<b>${a.name}</b><small>${on ? 'Connected' : a.who}</small>${on ? `<span class="on-tag"><i class="dot-on"></i>On</span>` : ''}</button>` }).join('')
  const how = p ? `<ol class="how">
      <li><span class="n">1</span><span>Copy Syntax's link<small>It's the same for every AI.</small></span><div class="linkbox">Syntax's link<button class="btn line" style="height:30px;padding:0 10px">${ICON.copy}Copy</button></div></li>
      <li><span class="n">2</span><span>Add it in ${p.name}<small>${p.add}</small></span><a class="btn line" href="#">${mark(S.pick)}Open ${p.name}</a></li>
      <li><span class="n">3</span><span>Sign in<small>${p.sign}</small></span></li>
      <li><span class="n">4</span><span>Ask for a course<small>${p.ask}</small></span></li></ol>` : ''
  return `${head}<div class="ais3" style="${none ? 'margin-top:18px' : ''}">${cards}</div>${how}${components()}`
}

function aiPage() {
  if (!S.connected.length) return connectPage()
  const toggle = (id, title, line) => `<div class="set"><div class="set-w"><b>${title}</b><p>${line}</p></div><button class="sw" role="switch" data-may="${id}" aria-checked="${S.may[id]}" aria-label="${title}"></button></div>`
  const k = S.connected[0], a = AIS[k]
  return `<h1 class="pg-h">Your AI</h1><p class="pg-lead">What it may do in Syntax, and what it has done.</p>
    <div class="who" style="margin-top:22px"><span class="pair" aria-hidden="true">${sema()}<span class="wire"></span><span class="mk">${mark(k)}</span></span><div><h2>${a.name} Is Connected</h2><p>Since 12 December. It last made you a course today.</p></div><a class="btn ink" href="#">Ask ${a.name}${ICON.open}</a></div>
    <h2 class="sec-h">What ${a.name} May Do</h2>
    ${toggle('make', 'Make New Courses', `${a.name} can start a course for you. It shows up under Your Courses.`)}
    ${toggle('change', 'Change Your Courses', `${a.name} can add and fix lessons in courses you made.`)}
    ${toggle('publish', 'Ask Before Sharing', 'Nothing it makes can be opened by anyone else until you say so.')}
    ${toggle('progress', 'See How You Are Doing', 'So it can pick up where you are. It never sees your answers.')}
    <h2 class="sec-h">What ${a.name} Did</h2>
    <div class="set" style="display:block;padding:4px 18px"><ul class="steps-done">
      <li>Made The Unit Circle <time>Today, 14:02</time><button class="undo">Undo</button></li>
      <li>Added Sliding a Wave to Sine and Cosine Graphs <time>Yesterday</time></li>
      <li>Fixed a question in Fractions Without Fear <time>9 Dec</time></li></ul></div>
    <h2 class="sec-h">Connection</h2>
    <div class="set danger"><div class="set-w"><b>Disconnect ${a.name}</b><p>Your courses stay. ${a.name} can't make or change any until you connect it again.</p></div><button class="btn red" data-act="disconnect">Disconnect</button></div>`
}

function coursesPage() {
  if (!S.connected.length) return connectPage()
  const who = c => S.open[c.key] === 'link' ? `<span class="who-tag">${ICON.globe}Anyone With the Link</span>` : `<span class="who-tag">${ICON.lock}Only You</span>`
  return `<h1 class="pg-h">Your Courses</h1><p class="pg-lead">Every course you made with ${aiNames()}. Ask it for another any time.</p>
    <ul class="crs" style="margin-top:22px">${COURSES.map(c => `<li class="cr" data-go="${c.key}" tabindex="0" role="link" aria-label="${c.name}">${cover(c)}<div class="cr-w"><b>${c.name}</b><span class="meta">${c.lessons.length} lessons<span class="chg"> · Changed ${c.changed}</span></span></div>${who(c)}<button class="more" data-pop="${c.key}" aria-label="More for ${c.name}">${ICON.more}</button></li>`).join('')}</ul>
    <div class="ask">${sema()}<span><b>Want Another?</b><span class="meta">Ask ${AIS[S.connected[0]].name} for a course on anything. It shows up here.</span></span><a class="btn line" href="#">${mark(S.connected[0])}Ask ${AIS[S.connected[0]].name}</a></div>`
}

function coursePage(k) {
  const c = course(k), a = AIS[c.ai], link = S.open[k] === 'link'
  return `<button class="btn line" data-go="courses" style="margin-bottom:18px;padding-left:10px">${ICON.left}Your Courses</button>
    <div class="course-top">${cover(c)}<div><h1 class="pg-h">${c.name}</h1><p class="meta" style="margin-top:4px">${c.lessons.length} lessons · Made with ${a.name} · Changed ${c.changed}</p><a class="btn ink" href="#" style="margin-top:12px">Open Course</a></div></div>
    <h2 class="sec-h">Course</h2>
    <div class="set"><div class="set-w"><b>Name</b><p>What everyone sees on its card.</p></div><input class="namefield" value="${c.name}" aria-label="Name"></div>
    <div class="set"><div class="set-w"><b>Who Can Open It</b><p>${link ? 'Anyone you send the link to.' : 'Only you, on any device you sign in on.'}</p></div><span class="seg"><button class="${link ? '' : 'on'}" data-who="me">Only You</button><button class="${link ? 'on' : ''}" data-who="link">Anyone With the Link</button></span></div>
    ${link ? `<div class="set"><div class="set-w"><b>Link</b><p>Anyone who has it can open this course.</p></div><button class="btn line">${ICON.copy}Copy Link</button></div>` : ''}
    <div class="set"><div class="set-w"><b>In Your Library</b><p>Show it with your other courses.</p></div><button class="sw" role="switch" data-lib="${k}" aria-checked="${S.inLib[k]}" aria-label="In Your Library"></button></div>
    <div class="set"><div class="set-w"><b>Change It</b><p>Tell ${a.name} what to change, in your own words. It changes this course, not a copy.</p></div><a class="btn line" href="#">${mark(c.ai)}Ask ${a.name}</a></div>
    <h2 class="sec-h">Lessons</h2>
    <div class="set" style="display:block;padding:6px 18px"><ol class="lessons-l">${c.lessons.map((l, i) => `<li><i>${i + 1}</i>${l}</li>`).join('')}</ol></div>
    <h2 class="sec-h">Delete</h2>
    <div class="set danger"><div class="set-w"><b>Delete This Course</b><p>It leaves Your Courses and your Library. Anyone with the link can't open it any more.</p></div><button class="btn red">${ICON.bin}Delete</button></div>`
}

function pageHtml(p = S.page) { return p === 'connect' ? connectPage() : p === 'ai' ? aiPage() : p === 'courses' ? coursesPage() : coursePage(p) }

function popHtml(k) {
  const c = course(k)
  return `<div class="pop" role="menu"><button data-go="${k}">${ICON.gear}Manage</button><button>${ICON.book}Open Course</button><button>${ICON.link}Copy Link</button><button>${mark(c.ai, 'pi')}Ask ${AIS[c.ai].name} for Changes</button><hr><button class="red">${ICON.bin}Delete</button></div>`
}

// ---- The site behind, and the phone menu ----
const trio = () => `<span class="trio">${['chatgpt', 'gemini', 'claude'].map(k => `<span>${mark(k)}</span>`).join('')}</span>`
function siteHtml(createOn = false, home = true) {
  return `<div class="site"><header class="bar"><a class="mark" href="#" aria-label="Syntax Dev, Home"><span class="w-full">Syntax</span><span class="w-s">S</span> <b>Dev</b></a><nav class="tabs"><a class="on" href="#">Home</a><a href="#">Library</a></nav>
    <span class="bar-end"><span class="sbox"><button class="glass sbtn" data-act="search" aria-label="Search">${ICON.search}</button><label class="sfield">${ICON.search}<input placeholder="Search courses" aria-label="Search courses"><button data-act="search" aria-label="Close search">${ICON.x}</button></label></span><button class="create ${createOn ? 'on' : ''}" data-act="open" aria-label="Create">${['chatgpt', 'gemini', 'claude'].map(k => mark(k)).join('')}</button>
    <button class="glass pancake" data-act="menu" aria-label="Menu"><i></i><i></i><i></i></button><img class="face" src="art/sema-face.png" alt="Profile"></span></header>
    ${home ? `<main class="site-main"><section class="tile hello">${sema()}<div><h1>Welcome Back, Ada</h1><p class="meta">Pick up where you left off.</p></div></section>
    <a class="tile lead" href="#"><small>Continue · Circuits That Decide</small><h2>Gates That Agree</h2><img src="art/circuits.webp" alt=""></a>
    <section class="tile"><b>Your Progress</b></section><div class="row"><i></i><i></i><i></i><i></i></div></main>` : ''}
    ${phoneMenu()}</div>`
}
function phoneMenu() {
  const on = S.connected.length
  return `<nav class="pmenu" aria-label="Menu"><a class="pm-ai" href="#" data-act="open">${trio()}<span><b>Create</b><small>${on ? `<i class="dot-on"></i>${aiNames()} is connected` : 'Connect your AI'}</small></span>${ICON.right}</a>
    <div class="pm-sep"></div><a class="pm-row" href="#">${ICON.grid}Courses and Tools</a><a class="pm-row" href="#">${ICON.gear}Settings</a>
    <div class="pm-theme"><span class="${document.documentElement.dataset.theme === 'dark' ? '' : 'on'}">Light</span><span class="${document.documentElement.dataset.theme === 'dark' ? 'on' : ''}">Dark</span><span>Device</span></div></nav>`
}

// ---- Wiring shared by all three. Each direction gives render() and how to open and shut. ----
function wire(root, D) {
  root.addEventListener('click', e => {
    const t = e.target.closest('[data-pick],[data-go],[data-pop],[data-may],[data-lib],[data-who],[data-act]')
    if (!t) { if (S.pop && !e.target.closest('.pop')) { S.pop = null; D.render() } return }
    e.preventDefault()
    const d = t.dataset
    if (d.pick) S.pick = S.pick === d.pick ? null : d.pick
    else if (d.go) { S.pop = null; D.go(d.go); return }
    else if (d.pop) { S.pop = S.pop === d.pop ? null : d.pop }
    else if (d.may) S.may[d.may] = !S.may[d.may]
    else if (d.lib) S.inLib[d.lib] = !S.inLib[d.lib]
    else if (d.who) S.open[S.page] = d.who
    else if (d.act === 'search') { const on = document.body.classList.toggle('search-open'); if (on) setTimeout(() => document.querySelector('.sfield input')?.focus(), 30); return }
    else if (d.act === 'menu') { S.menu = !S.menu; document.body.classList.toggle('menu-open', S.menu); return }
    else if (d.act === 'open') { S.menu = false; document.body.classList.remove('menu-open'); D.open(); return }
    else if (d.act === 'close') { D.close(); return }
    else if (d.act === 'disconnect') { S.connected = []; S.pick = 'claude'; D.go('connect'); return }
    D.render()
  })
  root.addEventListener('keydown', e => {
    if (e.key === 'Enter' && e.target.matches('[data-go][tabindex]')) D.go(e.target.dataset.go)
    if (e.key === 'Escape' && document.body.classList.contains('search-open')) { document.body.classList.remove('search-open'); return }
    if (e.key === 'Escape') { if (S.pop) { S.pop = null; D.render() } else if (S.menu) { S.menu = false; document.body.classList.remove('menu-open') } else D.close() }
  })
}
// Place an open "more" menu under its button.
function placePop(scope) {
  const b = S.pop && scope.querySelector(`[data-pop="${S.pop}"]`), p = scope.querySelector('.pop')
  if (!b || !p) return
  const host = p.offsetParent.getBoundingClientRect(), r = b.getBoundingClientRect()
  p.style.top = (r.bottom - host.top + p.offsetParent.scrollTop + 6) + 'px'; p.style.left = Math.max(8, r.right - host.left - 224) + 'px'
}
const note = t => { const n = document.createElement('div'); n.className = 'note'; n.textContent = t; document.body.append(n) }
