// Opens every screen of every simulation in Chrome, sets everything its file says can be set, hides what can be hidden,
// asks it what stands there the way Check does, and says what did not work. What was set has to be what it answers. Run it after a simulation is added, its version changes, or its settings do.
//   node scripts/try-simulations.mjs [folder for pictures] [name ...]
import { createServer } from 'node:http'
import { mkdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { build } from 'esbuild'
import { chromium } from 'playwright-core'

const OURS = fileURLToPath(new URL('../packages/course/src/lesson-types/core/simulation/', import.meta.url))
const HERE = fileURLToPath(new URL('../public/simulations/', import.meta.url))
const AT_ONCE = 5
const PATIENCE_MS = 30_000
const [, , pictures, ...only] = process.argv

const { outputFiles } = await build({ stdin: { contents: `export { MATHS_SIMULATIONS as maths } from './maths/index'; export { SCIENCE_SIMULATIONS as science } from './science/index'`, resolveDir: OURS, loader: 'ts' }, bundle: true, write: false, format: 'esm' })
const subjects = await import(`data:text/javascript;base64,${Buffer.from(outputFiles[0].text).toString('base64')}`)
/** Something other than what stands there: on, the last word, and a number a third of the way. */
const other = setting => setting.kind === 'switch' ? true : setting.kind === 'choice' ? setting.of.at(-1) : setting.kind === 'list' ? [2, 3, 3, 4].map(n => Math.min(setting.to, n)).slice(0, setting.most) : Math[setting.whole ? 'round' : 'abs'](setting.from + (setting.to - setting.from) * 0.7)

/** What a page of a lesson asks on Check. A frame that stands alone is its own parent. */
const look = () => new Promise((done, fail) => {
  addEventListener('message', ({ data }) => { if (String(data).startsWith('{"syntax":"now"')) done(JSON.parse(data).now) })
  setTimeout(() => fail(new Error('It did not answer.')), 3000)
  postMessage('{"syntax":"look"}', '*')
})
const same = (thing, was, now) => was === undefined || (thing.kind === 'number' ? typeof now === 'number' && Math.abs(now - was) <= thing.near + 1e-6 : now === was)
/** Everything that can be asked for. What was set is among it under the same name. */
const readable = screen => Object.entries({ ...screen.set, ...screen.tells }).filter(([, thing]) => thing.look)

const server = createServer((request, response) => {
  try { response.setHeader('content-type', 'text/html').end(readFileSync(join(HERE, new URL(request.url, 'http://x').pathname))) } catch { response.writeHead(404).end() }
}).listen(0)
const jobs = Object.values(subjects).flatMap(all => Object.entries(all)).filter(([name]) => !only.length || only.includes(name))
  .flatMap(([name, { file, screens }]) => Object.entries(screens).map(([key, screen]) => ({ name, key, screen, file: `${name}-${file.version}.html` })))
if (pictures) mkdirSync(pictures, { recursive: true })
const browser = await chromium.launch({ channel: 'chrome' })
let wrong = 0
const total = jobs.length
await Promise.all(Array.from({ length: AT_ONCE }, async () => {
  for (let job = jobs.shift(); job; job = jobs.shift()) {
    const { name, key, screen, file } = job
    const page = await browser.newPage({ viewport: { width: 768, height: 504 } })
    const faults = []
    page.on('console', said => { if (said.type() === 'error' && said.text().startsWith('Syntax')) faults.push(said.text().slice(0, 300)) })
    page.on('pageerror', error => faults.push(error.message.slice(0, 200)))
    const syntax = { set: Object.fromEntries(Object.entries(screen.set ?? {}).map(([name, setting]) => [name, other(setting)])), hide: Object.keys(screen.hide ?? {}) }
    try {
      await page.goto(`http://localhost:${server.address().port}/${file}?${new URLSearchParams({ screens: String(screen.n), homeScreen: 'false', yotta: 'false', audio: 'muted' })}#${encodeURIComponent(JSON.stringify(syntax))}`, { timeout: PATIENCE_MS })
      await page.waitForFunction(() => globalThis.phet?.joist?.sim?.screens?.at(-1)?._view, null, { timeout: PATIENCE_MS })
      await page.waitForTimeout(1800)
      const now = await page.evaluate(look)
      for (const [name, thing] of readable(screen)) if (!same(thing, thing.put && syntax.set[name], now[name])) faults.push(`"${name}" was set to ${syntax.set[name]} and reads ${now[name]}.`)
      if (process.env.READINGS) console.log(`${name} "${key}" ${JSON.stringify(now)}`)
      if (pictures) await page.screenshot({ path: join(pictures, `${name}.${key}.png`) })
    } catch (error) { faults.push(error.message.slice(0, 200)) }
    if (faults.length) { wrong++; console.log(`${name} "${key}" ${JSON.stringify(syntax)}\n  ${[...new Set(faults)].join('\n  ')}`) }
    await page.close()
  }
}))
await browser.close()
server.close()
console.log(`${total - wrong} of ${total} screens took every setting.`)
process.exit(wrong ? 1 : 0)
