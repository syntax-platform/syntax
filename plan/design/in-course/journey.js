// Draws the three journeys for the mockup. Only a picture: nothing here is product code.
// The hash is a list of words in any order: a b c all, 3 4 8, new mid done, long, dark.
const s = (d, extra = '') => `<path class="e1" d="${d}" ${extra}/>`, q = (d, extra = '') => `<path class="e2" d="${d}" ${extra}/>`
const PICTURES = {
  spring: q('M8 7h32') + s('M24 7v3l9 3-18 5 18 5-18 5 9 3v3') + '<rect class="f1" x="15" y="33" width="18" height="11" rx="3"/>',
  energy: '<circle class="f2" cx="24" cy="24" r="19"/><path class="f1" d="M27 5L12 27h10l-2 16 16-23H25z"/>',
  bounce: '<circle class="f2" cx="24" cy="27" r="16"/>' + s('M24 27V17M20 5h8M24 5v6M37 13l2.5-2.5') + '<circle class="o1" cx="24" cy="27" r="16"/><circle class="f1" cx="24" cy="27" r="3"/>',
  pendulum: q('M24 8L9 33M24 8v30') + s('M10 7h28M24 8l12 25') + '<circle class="f2" cx="9" cy="34" r="5"/><circle class="f2" cx="23" cy="39" r="5"/><circle class="f1" cx="37" cy="35" r="8"/>',
  sound: '<path class="f1" d="M6 18h8l11-9v30l-11-9H6z"/>' + s('M32 18c3 3 3 9 0 12') + q('M38 12c6.5 6.5 6.5 17.5 0 24'),
  louder: '<rect class="f2" x="5" y="28" width="8" height="12" rx="3"/><rect class="f2" x="16" y="20" width="8" height="20" rx="3"/><rect class="f1" x="27" y="12" width="8" height="28" rx="3"/><rect class="f1" x="38" y="5" width="8" height="35" rx="3"/>',
  higher: s('M18 35V11l20-5v24') + '<ellipse class="f1" cx="12.5" cy="36" rx="7" ry="5.5"/><ellipse class="f1" cx="32.5" cy="31" rx="7" ry="5.5"/>' + q('M18 19l20-5'),
  meet: '<circle class="f2" cx="17" cy="24" r="13"/><circle class="f2" cx="31" cy="24" r="13"/><path class="f1" d="M24 13a13 13 0 0 1 0 22a13 13 0 0 1 0-22z"/><circle class="o1" cx="17" cy="24" r="13"/><circle class="o1" cx="31" cy="24" r="13"/>',
}
const LESSONS = [
  ['How Far Does a Spring Stretch?', 'spring'], ['Where Does the Energy Go?', 'energy'], ['What Sets the Speed of a Bounce?', 'bounce'], ["What Changes a Pendulum's Swing?", 'pendulum'],
  ['What Moves When You Hear a Sound?', 'sound'], ['What Makes a Sound Louder?', 'louder'], ['Why Do Faster Shakes Sound Higher?', 'higher'], ['What Happens When Two Sounds Meet?', 'meet'],
]
const LONG = 'What Happens to the Energy of a Heavy Pendulum When You Let It Swing for an Hour?'
const pic = name => `<svg class="pic" viewBox="0 0 48 48" aria-hidden="true">${PICTURES[name]}</svg>`
const TICK = '<svg class="tick" viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8.500l3.2 3.200L13 5"/></svg>'
const ART = '<svg viewBox="24 8 200 130" aria-hidden="true"><path d="M36 122h168" stroke="var(--course-mid)" stroke-width="3" stroke-linecap="round"/><path d="M44 122Q118 16 192 122" fill="none" stroke="var(--course)" stroke-width="6" stroke-linecap="round" stroke-dasharray="7 8"/><circle cx="118" cy="68" r="15" fill="var(--course)"/></svg>'

function lessonsFor({ n, state, long }) {
  const at = state === 'new' ? 0 : state === 'done' ? n : n === 8 ? 4 : 1
  return LESSONS.slice(0, n).map(([name, picture], i) => ({
    name: long && i % 2 ? LONG : name, picture, look: i < at ? 'done' : i === at ? 'now' : 'wait',
    line: i < at ? 'Finished' : i === at ? (state === 'new' ? 'Start Here' : 'Page 3 of 9') : '9 pages', part: i < at ? 1 : i === at && state !== 'new' ? 2 / 9 : 0,
  }))
}
const cardWords = (n, done) => `<span class="words"><strong>Your Course Card</strong><small>${done ? 'Earned' : `Finish all ${n} to earn it`}</small></span>`

// A. The road. One band through the exact centre of every stop; Sema is the playing piece.
const disc = (w, h, side, cls = '') => `<svg class="disc ${cls}" viewBox="0 0 ${w} ${h + side}" width="${w}" height="${h + side}" aria-hidden="true">
  <path class="disc-side" d="M0 ${h / 2}v${side}a${w / 2} ${h / 2} 0 0 0 ${w} 0v${-side}z"/>
  <g class="cap"><ellipse class="disc-face" cx="${w / 2}" cy="${h / 2}" rx="${w / 2}" ry="${h / 2}"/><ellipse class="disc-rim" cx="${w / 2}" cy="${h / 2}" rx="${w / 2 - 7}" ry="${h / 2 - 6}"/></g></svg>`
function road(list, phone) {
  const H = phone ? 148 : 164, X = phone ? (innerWidth < 360 ? [60, 80] : [66, 96]) : [86, 134], n = list.length, done = list.every(l => l.look === 'done'), top = phone ? 92 : 104
  const at = i => [X[i % 2], top + H * i]
  const line = (from, to) => { let d = `M${at(from).join(' ')}`; for (let i = from + 1; i <= to; i++) { const [x, y] = at(i), [px, py] = at(i - 1); d += `C${px} ${py + H / 2} ${x} ${y - H / 2} ${x} ${y}` } return d }
  const reached = done ? n : list.findIndex(l => l.look === 'now'), w = phone ? 96 : 116, h = phone ? 72 : 88, side = phone ? 12 : 14
  const stop = (l, i) => {
    const [x, y] = at(i), now = l.look === 'now'
    const arc = (c, extra) => `<ellipse class="${c}" pathLength="100" ${extra} cx="${w / 2 + 15}" cy="${h / 2 + 13}" rx="${w / 2 + 11}" ry="${h / 2 + 9}"/>`
    const ring = now ? `<svg class="ring" viewBox="0 0 ${w + 30} ${h + 26}" width="${w + 30}" height="${h + 26}" aria-hidden="true">${arc('', '')}${l.part ? arc('on', `stroke-dasharray="${l.part * 100} 100" stroke-dashoffset="25"`) : ''}</svg>` : ''
    return `<li class="${l.look}" style="top:${y - H / 2}px;height:${H}px"><button class="stop" style="left:${x - w / 2}px;top:${H / 2 - h / 2}px;width:${w}px;height:${h + side}px">${ring}${disc(w, h, side)}${now ? '<img class="sema" src="sema.png" alt="">' : `<span class="emblem" style="height:${h}px">${pic(l.picture)}</span>`}${l.look === 'done' ? `<span class="badge">${TICK}</span>` : ''}</button>
      <span class="words"><strong>${l.name}</strong><small>${l.line}</small></span></li>`
  }
  const [cx, cy] = at(n)
  return `<div class="land"><ol class="road" style="height:${cy + (phone ? 76 : 88)}px">
    <svg class="way" width="100%" height="100%" aria-hidden="true"><path class="verge" d="${line(0, n)}"/><path class="way-side" d="${line(0, n)}"/>${reached ? `<path class="way-side on" d="${line(0, reached)}"/>` : ''}<path class="way-top" d="${line(0, n)}"/>${reached ? `<path class="way-top on" d="${line(0, reached)}"/>` : ''}</svg>
    ${list.map(stop).join('')}
    <li class="last ${done ? 'won' : ''}" style="top:${cy - H / 2}px;height:${H}px"><span class="stop" style="left:${cx - w / 2}px;top:${H / 2 - h / 2}px;width:${w}px;height:${h + side}px">${disc(w, h, side)}<span class="coursecard">${ART}</span>${done ? '<img class="sema" src="sema.png" alt="">' : ''}</span>${cardWords(n, done)}</li></ol></div>`
}
// B. The stack. The one you are on is open.
function stack(list) {
  const n = list.length, done = list.every(l => l.look === 'done')
  return `<ol class="stack">${list.map(l => l.look === 'now'
    ? `<li class="now"><div class="scene">${pic(l.picture)}<img class="sema" src="sema.png" alt=""></div><div class="open"><strong>${l.name}</strong><small>${l.line}</small><span class="pages">${Array.from({ length: 9 }, (_, i) => `<i class="${i < l.part * 9 ? 'on' : ''}"></i>`).join('')}</span><button class="key is-course"><span>${l.part ? 'Continue' : 'Start'}</span></button></div></li>`
    : `<li class="${l.look}"><span class="thumb">${pic(l.picture)}</span><span class="words"><strong>${l.name}</strong><small>${l.line}</small></span>${l.look === 'done' ? `<span class="badge">${TICK}</span>` : ''}</li>`).join('')}
    <li class="last"><span class="thumb">${ART}</span>${cardWords(n, done)}</li></ol>`
}
// C. The scene. The course's own picture, a spring here, is drawn one lesson at a time.
function scene(list, phone) {
  const H = phone ? 120 : 132, n = list.length, W = phone ? 112 : 140, l = 18, r = W - 18, top = 26, c = H / 3, done = list.every(x => x.look === 'done')
  const coil = (i, k, on) => { const y = top + i * H + k * c; return `<path class="back ${on}" d="M${r} ${y + c * 0.3}C${r + 8} ${y + c * 0.62} ${l - 8} ${y + c * 0.72} ${l} ${y + c}"/>` }
  const face = (i, k, on) => { const y = top + i * H + k * c; return `<path class="front ${on}" d="M${l} ${y}C${l - 8} ${y + c * 0.5} ${r + 8} ${y - c * 0.05} ${r} ${y + c * 0.3}"/>` }
  let back = '', front = ''
  list.forEach((x, i) => { for (let k = 0; k < 3; k++) { const on = x.look === 'done' || (x.look === 'now' && k < 1 && x.part) ? 'on' : ''; back += coil(i, k, on); front += face(i, k, on) } })
  const foot = top + n * H
  return `<ol class="scenic" style="--h:${H}px"><svg width="${W}" height="${foot + 96}" aria-hidden="true"><rect class="beam" x="0" y="4" width="${W}" height="16" rx="6"/>${back}${front}<rect class="mass-side ${done ? 'on' : ''}" x="14" y="${foot + 8}" width="${W - 28}" height="80" rx="18"/><rect class="mass ${done ? 'on' : ''}" x="14" y="${foot}" width="${W - 28}" height="80" rx="18"/></svg>
    ${list.map(x => `<li class="${x.look}"><span class="words"><strong>${x.name}</strong><small>${x.look === 'done' ? TICK : ''}${x.line}</small></span>${x.look === 'now' ? '<img class="sema" src="sema.png" alt="">' : ''}</li>`).join('')}<li class="last">${cardWords(n, done)}</li></ol>`
}
const DRAW = { a: road, b: stack, c: scene }
function readHash() {
  const w = location.hash.slice(1).split(','), has = x => w.includes(x)
  document.documentElement.dataset.theme = has('dark') ? 'dark' : 'light'
  return { which: ['a', 'b', 'c'].find(has) || 'a', n: +(['3', '4', '8'].find(has) || 4), state: ['new', 'mid', 'done'].find(has) || 'mid', long: has('long') }
}
