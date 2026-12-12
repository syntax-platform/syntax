// Draws the journey for the mockup. Only a picture: nothing here is product code.
// The hash is a list of words in any order: 3 4 8, new mid done, long, bare (no pictures), dark.
const LESSONS = [
  ['How Far Does a Spring Stretch?', 'stretch'], ['Where Does the Energy Go?', 'energy'], ['What Sets the Speed of a Bounce?', 'bounce'], ["What Changes a Pendulum's Swing?", 'swing'],
  ['What Moves When You Hear a Sound?', 'drum'], ['What Makes a Sound Louder?', 'louder'], ['Why Do Faster Shakes Sound Higher?', 'fork'], ['What Happens When Two Sounds Meet?', 'meet'],
]
const LONG = 'What Happens to the Energy of a Heavy Pendulum When You Let It Swing for an Hour?'
const TICK = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8.5l3.2 3.2L13 5"/></svg>'

function lessonsFor({ n, state, long, bare }) {
  const at = state === 'new' ? 0 : state === 'done' ? n : n === 8 ? 4 : 1
  return LESSONS.slice(0, n).map(([name, picture], i) => ({
    name: long && i % 2 ? LONG : name, picture: bare ? '' : picture, look: i < at ? 'done' : i === at ? 'now' : 'wait',
    line: i < at ? 'Finished' : i === at ? (state === 'new' ? 'Start Here' : 'Page 3 of 9') : '9 pages', part: i < at ? 1 : i === at && state !== 'new' ? 3 / 9 : 0,
  }))
}

// One rule places every tile: a gentle wave, the same for every course.
const swayOf = i => Math.round(Math.sin((i * Math.PI) / 2) * 100) / 100
const theme = () => (document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light')

function journey(list) {
  const n = list.length, done = list.every(l => l.look === 'done'), t = theme()
  const face = l => l.picture ? `<img src="art/${l.picture}-${t}${l.look === 'wait' ? '-wait' : ''}.webp" alt="">` : `<span class="num">${list.indexOf(l) + 1}</span>`
  return `<ol class="journey">${list.map((l, i) => `
    <li class="${l.look}" style="--sway:${swayOf(i)}">
      <a class="stop" href="#" aria-label="Lesson ${i + 1}, ${l.name}, ${l.line}">
        <span class="plate"><span class="face">${face(l)}</span>${l.look === 'done' ? `<span class="badge">${TICK}</span>` : ''}${l.look === 'now' ? '<img class="sema" src="sema.png" alt="">' : ''}</span>
        <span class="words"><small class="eyebrow">Lesson ${i + 1}</small><strong>${l.name}</strong>
          ${l.look === 'now' && l.part ? `<span class="pages">${Array.from({ length: 9 }, (_, k) => `<i class="${k < l.part * 9 ? 'on' : ''}"></i>`).join('')}</span>` : ''}
          <small class="state">${l.look === 'done' ? TICK : ''}${l.line}</small></span>
      </a>
    </li>`).join('')}
    <li class="prize ${done ? 'won' : ''}" style="--sway:${swayOf(n)}">
      <a class="stop" href="#"><span class="plate"><span class="card">${done ? `<img src="art/card-springs-${t}.webp" alt="">` : '<span class="back"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="3"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg></span>'}</span>${done ? '<img class="sema" src="sema.png" alt="">' : ''}</span>
      <span class="words"><small class="eyebrow">At the End</small><strong>Your Course Card</strong><small class="state">${done ? 'Earned. Press to turn it over' : `Finish all ${n} lessons to earn it`}</small></span></a>
    </li></ol>`
}

function readHash() {
  const w = location.hash.slice(1).split(','), has = x => w.includes(x)
  document.documentElement.dataset.theme = has('dark') ? 'dark' : 'light'
  return { n: +(['3', '4', '8'].find(has) || 4), state: ['new', 'mid', 'done'].find(has) || 'mid', long: has('long'), bare: has('bare') }
}
