// The written updates of What's New (src/site/whatsNew/updates.json) and their pictures.
//   npm run whats-new -- picture v0.2.4 /library [--press <selector>] [--at http://localhost:5189]
//       takes the picture of an update by day and by night, from the running Dev app
//   npm run whats-new -- check v0.2.4
//       says what is missing before that version may be a Stable release
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const FOLDER = fileURLToPath(new URL('../src/site/whatsNew/', import.meta.url))
const MOST_KB = 200
const pictureFile = (id, time) => path.join(FOLDER, 'pictures', `${id}-${time}.webp`)
export const readUpdates = () => JSON.parse(readFileSync(path.join(FOLDER, 'updates.json'), 'utf8'))
const words = text => String(text ?? '').trim().split(/\s+/).filter(Boolean).length

/** Everything wrong with one written update. `small: true` is an update with nothing to see, which needs no picture. */
export function updateProblems(update) {
  const problems = []
  const need = (ok, say) => { if (!ok) problems.push(say) }
  need(/^\d{4}-\d{2}-\d{2}$/.test(update.date ?? ''), 'date: the day, like 2026-12-24.')
  need(words(update.name) >= 1 && words(update.name) <= 6, 'name: what the update is about, in 1 to 6 words.')
  need(words(update.intro) >= 5 && words(update.intro) <= 24, 'intro: one plain sentence of 5 to 24 words.')
  const points = (update.parts ?? []).flatMap(part => part.points)
  need(points.length >= 1 && points.length <= 8, `parts: 1 to 8 points together, and it has ${points.length}. Keep what a learner or author would notice.`)
  for (const { lead, text } of points) need(words(text) <= 20, `"${lead}" takes ${words(text)} words. Say it in 20.`)
  need(!/\u2014/.test(JSON.stringify(update)), 'No em dashes.')
  if (update.small) return problems
  for (const time of ['day', 'night']) {
    const file = pictureFile(update.id, time)
    if (!existsSync(file)) problems.push(`picture: ${path.basename(file)} is missing. Take both with: npm run whats-new -- picture ${update.id} <page>`)
    else need(statSync(file).size <= MOST_KB * 1024, `picture: ${path.basename(file)} is over ${MOST_KB} KB.`)
  }
  return problems
}

async function takePictures(id, page, { press, at = 'http://localhost:5189' }) {
  const { chromium } = await import('playwright-core')
  const browser = await chromium.launch({ channel: 'chrome' })
  mkdirSync(path.join(FOLDER, 'pictures'), { recursive: true })
  try {
    for (const [time, colorScheme] of [['day', 'light'], ['night', 'dark']]) {
      const tab = await browser.newPage({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1.5, colorScheme })
      await tab.goto(new URL(page, at).href, { waitUntil: 'load' })
      await tab.waitForTimeout(2500)
      if (press) {
        await tab.click(press)
        await tab.waitForTimeout(1200)
      }
      const send = await tab.context().newCDPSession(tab)
      const { data } = await send.send('Page.captureScreenshot', { format: 'webp', quality: 82 })
      writeFileSync(pictureFile(id, time), Buffer.from(data, 'base64'))
      console.log(`${path.relative(process.cwd(), pictureFile(id, time))}: ${Math.round(Buffer.from(data, 'base64').length / 1024)} KB. Look at it before you send it.`)
      await tab.close()
    }
  } finally {
    await browser.close()
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [what, id, page, ...rest] = process.argv.slice(2)
  const option = name => (rest.includes(`--${name}`) ? rest[rest.indexOf(`--${name}`) + 1] : undefined)
  if (what === 'picture' && id && page) await takePictures(id, page, { press: option('press'), at: option('at') })
  else if (what === 'check' && id) {
    const version = `v${id.replace(/^v/, '')}`
    const update = readUpdates().find(one => one.version === version)
    const problems = update ? updateProblems(update) : [`Nobody has written what is new in ${version}. Add it at the top of src/site/whatsNew/updates.json.`]
    if (problems.length) {
      console.error(`What's New is not ready for ${version}:\n- ${problems.join('\n- ')}`)
      process.exit(1)
    }
    console.log(`What's New is ready for ${version}: ${update.name}.`)
  } else {
    console.error('Say: picture <version> <page>, or check <version>.')
    process.exit(2)
  }
}
