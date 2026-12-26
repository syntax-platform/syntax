// The written updates of What's New (src/site/whatsNew/updates.json), their pictures and their banners.
//   npm run whats-new -- picture v0.2.4 /library [--phone] [--press <selector>] [--at http://localhost:5189]
//       takes the picture of an update by day and by night, from the running Dev app
//   npm run whats-new -- banner v0.2.4 [--at http://localhost:5189]
//       takes its banner as it will look, on a phone and a computer, by day and by night
//   npm run whats-new -- check v0.2.4
//       says what is missing before that version may be a Stable release
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { bannerProblems, isBig } from '../src/site/whatsNew/banner/choose.ts'
import { compareTags, parseTag } from './release.mjs'

const ROOT = fileURLToPath(new URL('..', import.meta.url))
const FOLDER = path.join(ROOT, 'src/site/whatsNew')
const DEV = 'http://localhost:5189'
const MOST_KB = 200
const TIMES = [['day', 'light'], ['night', 'dark']]
const pictureFile = (id, time, phone = false) => path.join(FOLDER, 'pictures', `${id}${phone ? '-phone' : ''}-${time}.webp`)
export const readUpdates = () => JSON.parse(readFileSync(path.join(FOLDER, 'updates.json'), 'utf8'))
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
  need(words(update.intro) >= 5 && words(update.intro) <= 24, 'intro: one plain sentence of 5 to 24 words.')
  const points = (update.parts ?? []).flatMap(part => part.points)
  need(points.length >= 1 && points.length <= 8, `parts: 1 to 8 points together, and it has ${points.length}. Keep what a learner or author would notice.`)
  for (const { lead, text } of points) need(words(text) <= 20, `"${lead}" takes ${words(text)} words. Say it in 20.`)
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

const openChrome = async () => (await import('playwright-core')).chromium.launch({ channel: 'chrome', args: ['--disable-audio-output'] })

async function takePictures(id, page, { press, at, phone }) {
  const browser = await openChrome()
  mkdirSync(path.join(FOLDER, 'pictures'), { recursive: true })
  try {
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
  } finally {
    await browser.close()
  }
}

/** The version as What's New shows it: the newest at the top of the page, any other as its row, opened. */
async function takeBanner(version, at) {
  const folder = path.join(ROOT, '.syntax-dev/banners')
  mkdirSync(folder, { recursive: true })
  const browser = await openChrome()
  try {
    // The window is tall enough to hold all of it, so the app's own bars never lie over the picture.
    await Promise.all([['phone', 414, 2], ['computer', 1440, 1]].flatMap(([screen, width, deviceScaleFactor]) => TIMES.map(async ([time, colorScheme]) => {
      const tab = await browser.newPage({ viewport: { width, height: 3000 }, deviceScaleFactor, colorScheme, reducedMotion: 'reduce' })
      await tab.goto(new URL('/whats-new', at).href, { waitUntil: 'load' })
      await tab.getByTestId('whats-new-search').waitFor()
      let shown = tab.locator(`[data-testid="whats-new-latest"][data-version="${version}"] article`)
      if (!await shown.count()) {
        await tab.getByTestId('whats-new-search').fill(version)
        shown = tab.locator(`[data-testid="whats-new-update"][data-version="${version}"]`)
        await shown.locator('summary').click({ timeout: 5000 })
      }
      await tab.waitForTimeout(800)
      const file = path.join(folder, `${version}-${screen}-${time}.png`)
      await shown.screenshot({ path: file })
      console.log(file)
    })))
  } finally {
    await browser.close()
  }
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
    const changed = changedSinceStable(version)
    const problems = [...updateProblems(update, changed), ...(changed.problem ? [changed.problem] : [])]
    if (problems.length) stopWith(`What's New is not ready for ${version}:`, problems)
    console.log(`What's New is ready for ${version}: ${update.name}. Screens: ${changed.lines} new lines since ${changed.since}${update.noPicture ? `, no picture because: ${update.noPicture}` : ''}.`)
  } else {
    console.error('Say: picture <version> <page>, banner <version>, or check <version>.')
    process.exit(2)
  }
}
