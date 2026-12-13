// Measures the lesson screen against plan/design/in-course.md, section 7, from the running site.
//   npm run dev -- --port 5241      (in another window)
//   node scripts/verify-in-course.mjs [http://127.0.0.1:5241] [folder for pictures]
// Needs Playwright's own browsers: npx playwright-core install chromium firefox
import { mkdirSync, readFileSync, readdirSync } from 'node:fs'
import path from 'node:path'
import { chromium, firefox } from 'playwright-core'

const site = process.argv[2] ?? 'http://127.0.0.1:5241'
const pictures = process.argv[3]
// Without --all: one whole lesson on a desk in light and a phone in dark, and each other kind of page once.
const all = process.argv.includes('--all')
if (pictures) mkdirSync(pictures, { recursive: true })

const failures = []
const rows = []
function check(name, ok, measured) {
  rows.push(name)
  console.log([ok ? 'ok  ' : 'FAIL', name, measured].join('  '))
  if (!ok) failures.push(name)
}

// ---- The course it plays: the plan's own example, nine pages of it ----
const figure = { type: 'bars', title: 'Stretch for each number of apples', unit: 'cm', bars: [{ label: 'None', value: 0 }, { label: '1 apple', value: 3 }] }
const apples = n => ({
  id: `apples-${n}`, kind: 'choose-one',
  before: [{ text: 'One apple stretches this spring **3 cm**. You hang **a second apple**, just as heavy, beside it.' }, { figure }],
  input: {
    prompt: 'How far does the spring stretch now?',
    choices: [
      { id: 'six', label: '6 cm' },
      { id: 'four', label: 'About 4 cm', hint: "The second apple pulls just as hard as the first one did. It doesn't add less." },
      { id: 'three', label: 'Still 3 cm', hint: 'There is more pull on the spring now. Would it stay where it was?' },
      { id: 'nine', label: '9 cm', hint: 'That is the stretch for three apples. Count how many hang here.' },
    ],
    answer: 'six', why: 'Same pull, same stretch. Each apple adds 3 cm, so two add 6.',
  },
})
const course = (id, count) => ({
  schemaVersion: 1, kind: 'course', id, name: 'Springs', levelSize: 4,
  lessons: [1, 2].map(l => ({ id: `lesson-${l}`, name: `Lesson ${l}`, pages: Array.from({ length: count }, (_, i) => apples(i + 1)) })),
})

// One page of each other kind, from the courses that ship with Syntax.
const others = {}
for (const file of readdirSync('courses')) {
  const read = JSON.parse(readFileSync(path.join('courses', file), 'utf8'))
  for (const lesson of (read.course ?? read).lessons) for (const page of lesson.pages) if (page.kind !== 'choose-one') others[page.kind] ??= page
}

async function open(browser, { width, height, theme = 'light', still = false, count = 9, doc = course(`check-${count}`, count) }) {
  const context = await browser.newContext({ viewport: { width, height }, reducedMotion: still ? 'reduce' : 'no-preference', colorScheme: theme, hasTouch: width < 640 })
  const page = await context.newPage()
  page.on('pageerror', error => check(`no error on the page at ${width}`, false, String(error)))
  await page.goto(`${site}/#/settings`)
  await page.waitForFunction(() => document.querySelector('#root')?.childElementCount)
  await page.evaluate(async ([doc, theme]) => {
    const { installSiteExtension } = await import('/src/site/courses/index.ts')
    installSiteExtension({ id: doc.id, kind: 'course', name: doc.name, doc })
    document.documentElement.dataset.theme = theme
  }, [doc, theme])
  await page.goto(`${site}/#/course/${doc.id}/lesson/lesson-1`)
  await page.getByTestId('page-lesson-remake').waitFor()
  await page.evaluate(theme => { document.documentElement.dataset.theme = theme }, theme)
  await page.evaluate(() => document.fonts.ready)
  await page.waitForTimeout(400)
  return page
}

const key = page => page.locator('.sx-lesson .sx-key')
const tile = (page, id) => page.getByTestId(`page-choice-${id}`)
const rest = page => page.waitForTimeout(800)
const box = locator => locator.evaluate(el => { const r = el.getBoundingClientRect(); return [r.x, r.y, r.width, r.height].map(v => Math.round(v * 10) / 10) })
const gap = page => page.evaluate(() => Math.round(document.querySelector('.sx-lesson-shelf').getBoundingClientRect().top
  - document.querySelector('.sx-page-choices').getBoundingClientRect().bottom))

/** Takes page one through every state, calling `at` in each. Ends on "shown" or, after `right`, goes on. */
async function states(page, at) {
  await at('ask')
  await tile(page, 'four').click(); await at('picked')
  await key(page).click(); await rest(page); await at('wrong')
  await tile(page, 'three').click(); await key(page).click(); await rest(page); await at('wrong2')
  await page.getByTestId('lesson-show-answer').click(); await rest(page); await at('shown')
  await key(page).click(); await rest(page)
  await tile(page, 'six').click(); await key(page).click(); await rest(page); await at('right')
}
async function toTheEnd(page) {
  for (let i = 0; i < 80 && await page.getByTestId('lesson-end').count() === 0; i += 1) {
    const label = await key(page).getAttribute('data-label')
    if (label === 'Check') await tile(page, 'six').click()
    await key(page).click()
    await page.waitForTimeout(60)
  }
  await rest(page)
}

const tokens = Object.fromEntries(['light', 'dark'].map(theme => [theme, {}]))
const PAIRS = [['key-ink', 'key-face', 10.5, 17], ['tile-side', 'bg', 3.1, 4], ['right-ink', 'right-face', 4.8, 8.6], ['right-line', 'bg', 4.8, 9.5],
  ['right-fill', 'bg', 3.3, 9.5], ['right-text', 'right-tint', 7, 11.1], ['again-line', 'bg', 3.9, 11.2], ['again-text', 'again-tint', 7.7, 11.3],
  ['again-badge-ink', 'again-badge', 5, 9.7], ['ink', 'pick-tint', 16.6, 13.9]]

for (const [name, type] of [['chromium', chromium], ['firefox', firefox]]) {
  const browser = await type.launch()
  const sizes = [['1440', 1440, 900, [550, 789, 340, 52]], ['390', 390, 844, [27, 769, 336, 52]], ['320', 320, 640, [23, 567, 274, 52]]]
  for (const [size, width, height, plan] of sizes) {
    if (!all && size === '320') continue
    for (const theme of all ? ['light', 'dark'] : [size === '1440' ? 'light' : 'dark']) {
      const page = await open(browser, { width, height, theme })
      const boxes = {}
      const first = {}
      const gaps = {}
      await states(page, async state => {
        boxes[state] = await box(key(page))
        first[state] = await box(tile(page, 'six'))
        gaps[state] = await gap(page)
        if (pictures) await page.screenshot({ path: path.join(pictures, `${name}-${size}-${theme}-${state}.png`) })
      })
      await key(page).click()
      await toTheEnd(page)
      boxes.end = await box(key(page))
      if (pictures) await page.screenshot({ path: path.join(pictures, `${name}-${size}-${theme}-end.png`) })
      const where = `${name} ${size} ${theme}`
      const same = Object.values(boxes).every(b => b.every((v, i) => Math.abs(v - plan[i]) <= 0.5))
      check(`${where}: button ${plan.join(', ')} in all seven states`, same, same ? boxes.ask.join(', ') : JSON.stringify(boxes))
      const close = Object.entries(gaps).filter(([state]) => state !== 'ask' && state !== 'picked')
      check(`${where}: 12 px or more under the answers`, close.every(([, v]) => v >= 12), close.map(v => v.join(' ')).join(', '))
      if (size === '390') check(`${where}: the first answer stays`, Math.abs(first.ask[1] - first.right[1]) <= 1 && first.ask[2] === first.right[2], `${first.ask} then ${first.right}`)
      const wide = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)
      check(`${where}: no sideways scroll`, wide <= 0, `${wide} px`)
      if (!Object.keys(tokens[theme]).length) {
        Object.assign(tokens[theme], await page.evaluate(() => {
          const canvas = document.createElement('canvas').getContext('2d', { willReadFrequently: true })
          return Object.fromEntries(['key-ink', 'key-face', 'tile-side', 'bg', 'right-ink', 'right-face', 'right-line', 'right-fill', 'right-text', 'right-tint',
            'again-line', 'again-text', 'again-tint', 'again-badge-ink', 'again-badge', 'ink', 'pick-tint'].map(token => {
            canvas.fillStyle = getComputedStyle(document.documentElement).getPropertyValue(`--sx-${token}`).trim()
            canvas.fillRect(0, 0, 1, 1)
            return [token, [...canvas.getImageData(0, 0, 1, 1).data].slice(0, 3)]
          }))
        }))
      }
      await page.context().close()
    }
  }

  for (const [width, height] of all ? [[1280, 640], [390, 664]] : []) {
    const page = await open(browser, { width, height })
    const gaps = []
    await states(page, async state => {
      if (state !== 'ask' && state !== 'picked') gaps.push([state, await gap(page)])
      if (pictures) await page.screenshot({ path: path.join(pictures, `${name}-${width}x${height}-${state}.png`) })
    })
    check(`${name} ${width}x${height}: 12 px or more under the answers`, gaps.every(([, v]) => v >= 12), gaps.map(v => v.join(' ')).join(', '))
    await page.context().close()
  }

  // ---- Words, keys and the press ----
  const page = await open(browser, { width: 1440, height: 900 })
  const type_ = await page.locator('.sx-page-prompt p').first().evaluate(el => { const s = getComputedStyle(el); return [s.fontSize, s.lineHeight, s.fontWeight].join(' / ') })
  check(`${name}: question text`, type_ === '16px / 26px / 400', type_)
  const note = page.getByTestId('lesson-note')
  check(`${name}: the spoken region is there before a check`, await note.getAttribute('role') === 'status' && (await note.textContent()) === '', 'role status, empty')
  await page.keyboard.press('Enter'); await rest(page)
  check(`${name}: Enter with nothing picked`, await note.textContent() === 'Pick an Answer First', await note.textContent())
  await page.keyboard.press('2')
  check(`${name}: 2 picks the second answer`, await tile(page, 'four').getAttribute('data-look') === 'picked', await tile(page, 'four').getAttribute('data-look'))
  await page.keyboard.press('Enter'); await rest(page)
  check(`${name}: spoken after a miss`, (await note.textContent()).startsWith('Not YetThe second apple'), await note.textContent())
  await page.keyboard.press('1')
  check(`${name}: an answer after a miss is try again and a pick`, await page.locator('.sx-lesson').getAttribute('data-phase') === 'ask' && await tile(page, 'four').getAttribute('data-look') === 'tried', 'picked, the first try greyed')
  await page.keyboard.press('Enter'); await rest(page)
  check(`${name}: spoken after right`, (await note.textContent()).replace(/\u00a0/g, ' ').startsWith('Yes, 6 cm'), await note.textContent())
  await page.keyboard.press('Escape')
  check(`${name}: Escape does not leave`, page.url().includes('/lesson/lesson-1'), page.url().split('#')[1])
  const before = await box(key(page))
  const face = page.locator('.sx-lesson .sx-key-face')
  const up = await box(face)
  await key(page).hover(); await page.mouse.down(); await page.waitForTimeout(200)
  const down = await box(face)
  const during = await box(key(page))
  check(`${name}: pressed, the face is 4 lower and the box the same`, down[1] - up[1] === 4 && String(during) === String(before), `${down[1] - up[1]} px, ${during}`)
  await page.mouse.up(); await rest(page)
  const focused = await page.evaluate(() => document.activeElement?.className)
  check(`${name}: after Continue the question has the focus`, focused.includes('sx-page-prompt'), focused)
  await page.getByTestId('lesson-menu').click()
  const items = await page.getByRole('menuitem').allInnerTexts()
  check(`${name}: menu`, items.map(t => t.split('\n')[0]).join() === 'Sounds,Start Over,Keyboard Shortcuts', items.join(' | ').replace(/\n/g, ' '))
  await page.context().close()

  // ---- Two taps at one spot: Check, then the next button ----
  const phone = await open(browser, { width: 390, height: 844 })
  const [x, y, w, h] = await box(key(phone))
  await tile(phone, 'four').tap()
  await phone.touchscreen.tap(x + w / 2, y + h / 2); await rest(phone)
  const one = await phone.locator('.sx-lesson').getAttribute('data-phase')
  await phone.touchscreen.tap(x + w / 2, y + h / 2); await rest(phone)
  const two = await phone.locator('.sx-lesson').getAttribute('data-phase')
  check(`${name}: two taps at one spot both hit the button`, one === 'hint' && two === 'ask', `${one}, then ${two}`)
  await phone.context().close()

  // ---- The pieces ----
  for (const count of all ? [5, 9, 16, 30] : [16]) for (const [width, height] of all ? [[1440, 900], [390, 844], [320, 640]] : [[1440, 900], [390, 844]]) {
    const at = await open(browser, { width, height, count })
    for (const pick of ['six', 'four']) {
      await tile(at, pick).click(); await key(at).click(); await at.waitForTimeout(60)
      if (pick === 'four') { await tile(at, 'six').click(); await key(at).click(); await at.waitForTimeout(60) }
      await key(at).click(); await at.waitForTimeout(60)
    }
    await rest(at)
    const found = await at.evaluate(() => {
      const r = s => document.querySelector(s).getBoundingClientRect()
      const bar = r('.sx-key-pieces')
      const pieces = [...document.querySelectorAll('.sx-key-piece')].map(el => el.getBoundingClientRect())
      return {
        left: Math.round(Math.min(bar.left, ...pieces.map(p => p.left)) - r('.sx-lesson-side').right),
        right: Math.round(r('.sx-lesson-side.is-end > *').left - Math.max(bar.right, ...pieces.map(p => p.right))),
        pieces: pieces.length, size: document.querySelector('.sx-key-pieces').dataset.size ?? 'full',
      }
    })
    if (pictures) await at.screenshot({ path: path.join(pictures, `${name}-bar-${count}-${width}.png`), clip: { x: 0, y: 0, width, height: 72 } })
    check(`${name} ${width}: ${count} pages clear of the tools`, found.left >= 0 && found.right >= 0, JSON.stringify(found))
    await at.context().close()
  }

  // ---- Every other kind still plays inside the frame ----
  for (const [width, height, theme] of [[1440, 900, 'light'], [390, 844, 'dark']]) for (const kind of Object.keys(others)) {
    const at = await open(browser, { width, height, theme, doc: { ...course(`kind-${kind}`, 1), lessons: [{ id: 'lesson-1', name: kind, pages: [others[kind]] }] } })
    if (pictures) await at.screenshot({ path: path.join(pictures, `${name}-kind-${kind}-${width}.png`) })
    const button = await box(key(at))
    if (await key(at).getAttribute('data-label') === 'Check') { await key(at).click({ force: true }); await rest(at) }
    const said = await at.getByTestId('lesson-note').textContent()
    const now = await box(key(at))
    if (pictures) await at.screenshot({ path: path.join(pictures, `${name}-kind-${kind}-${width}-pressed.png`) })
    check(`${name} ${width}: ${kind} draws, and the button stays`, String(button) === String(now) && await at.getByTestId('lesson-page').isVisible(), said || 'no note')
    await at.context().close()
  }
  await browser.close()
}

const light = rgb => { const [r, g, b] = rgb.map(c => { const v = c / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4 }); return 0.2126 * r + 0.7152 * g + 0.0722 * b }
for (const [ink, on, ...least] of PAIRS) for (const [i, theme] of ['light', 'dark'].entries()) {
  const [hi, lo] = [light(tokens[theme][ink]), light(tokens[theme][on])].sort((a, b) => b - a)
  const ratio = (hi + 0.05) / (lo + 0.05)
  check(`${theme}: ${ink} on ${on}, at least ${least[i]}`, ratio >= least[i] - 0.05, ratio.toFixed(2))
}
check('no "Close Lesson" in the menu', !readFileSync('src/site/lesson/screen/LessonMenu.tsx', 'utf8').includes('Close Lesson'), 'read from the source')

console.log(failures.length ? `\n${failures.length} of ${rows.length} checks failed.` : `\nAll ${rows.length} checks passed.`)
process.exit(failures.length ? 1 : 0)
