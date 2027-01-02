// The written updates of What's New (src/site/whatsNew/updates.json), their pictures and their banners.
//   npm run whats-new -- picture v0.2.4 /library [--phone] [--press <selector>] [--at http://localhost:5189]
//       takes the picture of an update by day and by night, from the running Dev app
//   npm run whats-new -- banner v0.2.4 [--at http://localhost:5189]
//       takes its banner as it will look, on a phone and a computer, by day and by night
//   npm run whats-new -- check v0.2.4
//       says what is missing in what is written about that version. A Stable release is not made without it, and a Beta says so
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { bannerProblems, isBig } from '../src/site/whatsNew/banner/choose.ts'
import { ART_NAMES } from '../src/site/whatsNew/art/names.ts'
import { UPDATE_ICONS } from '../src/site/whatsNew/icons.ts'
import { compareTags, parseTag } from './release.mjs'

const ROOT = fileURLToPath(new URL('..', import.meta.url))
const FOLDER = path.join(ROOT, 'src/site/whatsNew')
const DEV = 'http://localhost:5189'
const MOST_KB = 200
/** One short sentence, which with who made it takes two lines of a phone. More is cut off (Short in src/site/whatsNew/Update.tsx). */
const MOST_TITLE = 30
const MOST_TEXT = 60
const LEAST_WORDS = 6
const MOST_INTRO = 60
const MOST_FIX = 80
const MOST_FIX_NOW = 60
const TIMES = [['day', 'light'], ['night', 'dark']]
const pictureFile = (id, time, phone = false) => path.join(FOLDER, 'pictures', `${id}${phone ? '-phone' : ''}-${time}.webp`)
export const readUpdates = () => JSON.parse(readFileSync(path.join(FOLDER, 'updates.json'), 'utf8'))
/** What can be said of any update, so it tells nobody anything. */
const EMPTY = /\b(improve\w*|enhance\w*|better|various|several|seamless\w*|powerful|amazing|easier|smoother|more reliable|overall|experience)\b/i
/** Words that only people who build Syntax know. */
const OURS = /\b(MCPs?|guidance|lesson types?|refactor\w*|deploy\w*|endpoint|UI|PRs?|pull requests?)\b/i
const words = text => String(text ?? '').trim().split(/\s+/).filter(Boolean).length

/**
 * How much of a diff someone could see: the new lines of styles and of components in src/site, by the part of Syntax they
 * are in. Not counted: tests, Dev's own tools, comments, imports, closing brackets, and lines that were only taken away.
 */
export function screensChanged(diff) {
  const parts = {}
  let part
  for (const line of diff.split('\n')) {
    if (line.startsWith('+++ ')) {
      const file = /^\+\+\+ b\/src\/site\/(.+\.(?:css|tsx))$/.exec(line)?.[1]
      part = file && !/__tests__|\.test\.|\/dev\//.test(file) ? (file.includes('/') ? file.split('/')[0] : 'the frame of the app') : undefined
    } else if (part && line.startsWith('+')) {
      const said = line.slice(1).trim()
      if (said && !/^(\/\/|\/?\*|\{\/\*|import |[)\]}>;,]+$)/.test(said)) parts[part] = (parts[part] ?? 0) + 1
    }
  }
  const [most = ['', 0]] = Object.entries(parts).sort((a, b) => b[1] - a[1])
  const lines = Object.values(parts).reduce((sum, n) => sum + n, 0)
  return { lines, part: most[0], inPart: most[1], alot: most[1] >= 100 || lines >= 150 }
}

/** What changed on screen since the Stable before `version`, or why that cannot be told here. */
function changedSinceStable(version) {
  const git = (...args) => execFileSync('git', args, { cwd: ROOT, encoding: 'utf8', maxBuffer: 1 << 28, stdio: ['ignore', 'pipe', 'pipe'] })
  try {
    const since = git('tag', '--list', 'v*').split('\n')
      .filter(tag => parseTag(tag)?.channel === 'stable' && compareTags(tag, version) < 0).sort(compareTags).at(-1)
    if (!since) return { problem: `This copy of Syntax has no tag of a Stable before ${version}, so what changed cannot be measured. Run: git fetch --tags --unshallow (in a workflow: fetch-depth: 0).` }
    return { since, ...screensChanged(git('diff', '-M', '-U0', '--no-color', '--no-ext-diff', since, '--', 'src/site')) }
  } catch (error) {
    return { problem: `Git could not say what changed since the last Stable: ${String(error.stderr || error.message).trim().split('\n').at(-1)}` }
  }
}

/** Everything wrong with one written update. `changed` is what its version does to the screens, where that is known. */
export function updateProblems(update, changed) {
  const problems = []
  const need = (ok, say) => { if (!ok) problems.push(say) }
  need(/^\d{4}-\d{2}-\d{2}$/.test(update.date ?? ''), 'date: the day, like 2026-12-24.')
  need(words(update.name) >= 1 && words(update.name) <= 6, 'name: what the update is about, in 1 to 6 words.')
  need(update.intro === undefined || (words(update.intro) >= 5 && update.intro.length <= MOST_INTRO), `intro: one plain sentence of ${MOST_INTRO} characters at most, or none.`)
  const { changes = [], fixes = [] } = update
  const count = changes.length + fixes.length
  need(count >= 1 && count <= 9, `changes and fixes: 1 to 9 together, and it has ${count}. Keep what a learner or author would notice.`)
  for (const { title, text, icon, art } of changes) {
    need(words(title) >= 1 && words(title) <= 8, `"${title}": a title is 1 to 8 words.`)
    need((text ?? '').length <= MOST_INTRO, `"${title}" takes ${text?.length} characters. Say it in one sentence.`)
    need(!icon || UPDATE_ICONS.includes(icon), `"${title}": there is no icon "${icon}". There are: ${UPDATE_ICONS.join(', ')}.`)
    need(!art || ART_NAMES.includes(art), `"${title}": there is no picture "${art}". There are: ${ART_NAMES.join(', ')}.`)
  }
  for (const fix of fixes) need(fix.length <= MOST_FIX, `"${fix}" takes ${fix.length} characters. Say it in ${MOST_FIX}.`)
  // Updates from before 1.0.0's Betas were not written by these.
  if (compareTags(update.version, 'v1.0.0-beta.1') >= 0) {
    need(update.by?.length >= 1, 'by: who made it, by their names on GitHub, like ["jacubDev"].')
    const ours = OURS.exec([update.name, update.intro, ...changes.flatMap(({ title, text }) => [title, text]), ...fixes].join(' '))?.[0]
    need(!ours, `"${ours}" is a word only builders know. Say what a learner sees.`)
    const empty = EMPTY.exec([...changes.map(({ text }) => text), ...fixes].join(' '))?.[0]
    need(!empty, `"${empty}" could be said of any update. Say what happens now.`)
  }
  for (const { title, text = '', icon, art, course } of compareTags(update.version, 'v1.0.0-beta.1') >= 0 ? changes : []) {
    need(title.length <= MOST_TITLE, `"${title}" takes ${title.length} characters. A title of ${MOST_TITLE} stays on one line of a phone.`)
    need(text.length <= MOST_TEXT, `"${title}" says ${text.length} characters. Say it in ${MOST_TEXT}.`)
    need(course || (words(text) >= LEAST_WORDS && /[.!?]$/.test(text)), `"${title}": say in one full sentence what someone can do, and end it with a full stop.`)
    need(course || icon || art, `"${title}": choose its icon: ${UPDATE_ICONS.join(', ')}.`)
  }
  if (compareTags(update.version, 'v1.0.0-beta.1') >= 0) for (const fix of fixes) need(fix.length <= MOST_FIX_NOW, `"${fix}" takes ${fix.length} characters. Say it in ${MOST_FIX_NOW}.`)
  for (const name of [update.by ?? [], ...changes.map(({ by = [] }) => by)].flat()) need(/^[a-z\d](?:-?[a-z\d])*$/i.test(name), `by: "${name}" is not a name on GitHub. Write it without the @.`)
  need(!/\u2014/.test(JSON.stringify(update)), 'No em dashes.')
  problems.push(...bannerProblems(update))

  const files = [false, true].map(phone => TIMES.map(([time]) => pictureFile(update.id, time, phone))).find(both => both.some(existsSync))
  for (const file of files ?? []) {
    const name = path.basename(file)
    if (!existsSync(file)) problems.push(`picture: ${name} is missing, and the other one is there. Take both again.`)
    else need(statSync(file).size <= MOST_KB * 1024, `picture: ${name} is over ${MOST_KB} KB.`)
  }
  if (update.noPicture !== undefined) need(words(update.noPicture) >= 5, 'noPicture: say in 5 words or more why there is nothing to see, such as "Only how fast pages open changed."')
  if (files || update.noPicture !== undefined) return problems
  const why = changed?.alot ? `the screens changed a lot since ${changed.since} (${changed.lines} new lines, most in ${changed.part})` : isBig(update) && 'this is a big version'
  need(!why, `picture: ${why}, so show it. With Dev open: npm run whats-new -- picture ${update.id} <page>, and --phone for a change on phones. If there is truly nothing to see, write why: "noPicture": "..."`)
  return problems
}

/** Only asked for here, so that `check` runs where nothing is installed. */
const inChrome = async work => (await import('./browser.mjs')).withBrowser('chrome', work)

async function takePictures(id, page, { press, at, phone }) {
  mkdirSync(path.join(FOLDER, 'pictures'), { recursive: true })
  await inChrome(async browser => {
    await Promise.all(TIMES.map(async ([time, colorScheme]) => {
      const tab = await browser.newPage({ ...(phone ? { viewport: { width: 414, height: 780 }, isMobile: true, hasTouch: true } : { viewport: { width: 1280, height: 800 } }), deviceScaleFactor: 1.5, colorScheme })
      await tab.goto(new URL(page, at).href, { waitUntil: 'load' })
      await tab.waitForTimeout(2500)
      if (press) {
        await tab.click(press)
        await tab.waitForTimeout(1200)
      }
      // Dev's own tools and its account's name are nothing anyone else ever sees.
      await tab.evaluate(() => {
        for (const tool of document.querySelectorAll('[data-testid$="-states"], [data-testid$="-logs"]')) tool.style.visibility = 'hidden'
        for (const name of document.querySelectorAll('[data-testid="profile-panel-name"]')) name.textContent = 'Your Name'
      })
      const send = await tab.context().newCDPSession(tab)
      const { data } = await send.send('Page.captureScreenshot', { format: 'webp', quality: 82 })
      const file = pictureFile(id, time, phone), picture = Buffer.from(data, 'base64')
      writeFileSync(file, picture)
      console.log(`${path.relative(process.cwd(), file)}: ${Math.round(picture.length / 1024)} KB. Look at it before you send it.`)
    }))
  })
}

/** The version as What's New shows it: one of the newest as its banner, any other as its row, opened. */
async function takeBanner(version, at) {
  const folder = path.join(ROOT, '.syntax-dev/banners')
  mkdirSync(folder, { recursive: true })
  await inChrome(async browser => {
    // The window is tall enough to hold all of it, so the app's own bars never lie over the picture.
    await Promise.all([['phone', 414, 2], ['computer', 1440, 1]].flatMap(([screen, width, deviceScaleFactor]) => TIMES.map(async ([time, colorScheme]) => {
      const tab = await browser.newPage({ viewport: { width, height: 3000 }, deviceScaleFactor, colorScheme, reducedMotion: 'reduce' })
      await tab.goto(new URL('/whats-new', at).href, { waitUntil: 'load' })
      await tab.getByTestId('whats-new-search').waitFor()
      const file = path.join(folder, `${version}-${screen}-${time}.png`)
      const card = tab.locator(`[data-testid="whats-new-card"][data-version="${version}"]`)
      const isCard = await card.count() > 0
      if (!isCard) await tab.getByTestId('whats-new-search').fill(version)
      const shown = isCard ? card : tab.locator(`[data-testid="whats-new-update"][data-version="${version}"]`)
      if (!await shown.locator('details').first().evaluate(details => details.open)) await shown.locator('summary').first().click({ timeout: 5000 })
      await tab.waitForTimeout(800)
      await shown.screenshot({ path: file })
      console.log(file)
    })))
  })
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [what, id, ...rest] = process.argv.slice(2)
  const option = name => (rest.includes(`--${name}`) ? rest[rest.indexOf(`--${name}`) + 1] : undefined)
  const version = `v${String(id).replace(/^v/, '')}`
  const at = option('at') ?? DEV
  const stopWith = (say, problems) => {
    console.error(`${say}\n- ${problems.join('\n- ')}`)
    process.exit(1)
  }
  const written = () => readUpdates().find(one => one.version === version)
    ?? stopWith(`What's New is not ready for ${version}:`, [`Nobody has written what is new in ${version}. Add it at the top of src/site/whatsNew/updates.json.`])
  if (what === 'picture' && id && rest[0] && !rest[0].startsWith('--')) await takePictures(id, rest[0], { press: option('press'), at, phone: rest.includes('--phone') })
  else if (what === 'banner' && id) {
    const problems = bannerProblems(written())
    if (problems.length) stopWith(`The banner of ${version} is not right yet:`, problems)
    await takeBanner(version, at)
  } else if (what === 'check' && id) {
    const update = written()
    // Only Stable has to have a picture where the screens changed a lot.
    const changed = parseTag(version)?.channel === 'stable' ? changedSinceStable(version) : undefined
    const problems = [...updateProblems(update, changed), ...(changed?.problem ? [changed.problem] : [])]
    if (problems.length) stopWith(`What's New is not ready for ${version}:`, problems)
    console.log(`What's New is ready for ${version}: ${update.name}.${changed ? ` Screens: ${changed.lines} new lines since ${changed.since}${update.noPicture ? `, no picture because: ${update.noPicture}` : ''}.` : ''}`)
  } else {
    console.error('Say: picture <version> <page>, banner <version>, or check <version>.')
    process.exit(2)
  }
}
