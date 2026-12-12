// Draws the journey for the mockup. Only a picture: nothing here is product code.
// The hash is a list of words in any order: a course (springs sound circuits charts counting
// clocks orbits sorting), 3 4 8, new mid done, long, bare (no pictures), dark.
const LONG = 'What Happens to the Energy of a Heavy Pendulum When You Let It Swing for an Hour?'
const TICK = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8.5l3.2 3.2L13 5"/></svg>'

// Eight lessons for the long case: this course's four, then the next course's four.
function lessonsFor({ course, n, state, long, bare }) {
  const all = [...course.lessons, ...COURSES[(COURSES.indexOf(course) + 1) % COURSES.length].lessons]
  const at = state === 'new' ? 0 : state === 'done' ? n : n === 8 ? 4 : 1
  return all.slice(0, n).map((l, i) => ({
    name: long && i % 2 ? LONG : l.name, picture: bare ? '' : l.id, look: i < at ? 'done' : i === at ? 'now' : 'wait', pages: l.pages,
    line: i < at ? 'Finished' : i === at ? (state === 'new' ? 'Start Here' : `Page 3 of ${l.pages}`) : `${l.pages} pages`, part: i < at ? 1 : i === at && state !== 'new' ? 3 / l.pages : 0,
  }))
}

// One rule places every tile: a gentle wave, the same for every course.
const swayOf = i => Math.round(Math.sin((i * Math.PI) / 2) * 100) / 100
const theme = () => (document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light')

function journey(list, course) {
  const n = list.length, done = list.every(l => l.look === 'done')
  const face = (l, i) => l.picture ? `<img src="art/${l.picture}.webp" alt="">` : `<span class="num">${i + 1}</span>`
  return `<ol class="journey">${list.map((l, i) => `
    <li class="${l.look}" style="--sway:${swayOf(i)}">
      <a class="stop" href="#" aria-label="Lesson ${i + 1}, ${l.name}, ${l.line}">
        <span class="plate"><span class="face">${face(l, i)}</span>${l.look === 'done' ? `<span class="badge">${TICK}</span>` : ''}${l.look === 'now' ? '<img class="sema" src="sema.png" alt="">' : ''}</span>
        <span class="words"><small class="eyebrow">Lesson ${i + 1}</small><strong>${l.name}</strong>
          ${l.look === 'now' && l.part ? `<span class="pages">${Array.from({ length: l.pages }, (_, k) => `<i class="${k < l.part * l.pages ? 'on' : ''}"></i>`).join('')}</span>` : ''}
          <small class="state">${l.look === 'done' ? TICK : ''}${l.line}</small></span>
      </a>
    </li>`).join('')}
    <li class="prize ${done ? 'won' : ''}" style="--sway:${swayOf(n)}">
      <a class="stop" href="#"><span class="plate"><span class="card">${done ? `<img src="art/card-${course.id}.webp" alt="">` : '<span class="back"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="3"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg></span>'}</span>${done ? '<img class="sema" src="sema.png" alt="">' : ''}</span>
      <span class="words"><small class="eyebrow">At the End</small><strong>Your Course Card</strong><small class="state">${done ? 'Earned. Press to turn it over' : `Finish all ${n} lessons to earn it`}</small></span></a>
    </li></ol>`
}

// A course gives one colour per theme; every other course colour is mixed from it in CSS.
function useCourse(course, el = document.documentElement) {
  el.style.setProperty('--course', course.colour[theme() === 'dark' ? 1 : 0])
}

function readHash() {
  const w = location.hash.slice(1).split(','), has = x => w.includes(x)
  document.documentElement.dataset.theme = has('dark') ? 'dark' : 'light'
  const course = COURSES.find(c => has(c.key)) || COURSES[0]
  return { course, n: +(['3', '4', '8'].find(has) || 4), state: ['new', 'mid', 'done'].find(has) || 'mid', long: has('long'), bare: has('bare') }
}
