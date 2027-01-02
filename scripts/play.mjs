#!/usr/bin/env node
// A robot plays Syntax: node scripts/play.mjs <address>. It plays every release twice (.github/workflows/release.yml):
// before anybody has it, and once it is live. So what a test cannot see does not reach anybody: a page that stays white, a
// course server that refuses this website, a sign-in that does not come back.
//
// Before, it plays the very files that will go out, at the address they are built for, with their server on this computer:
//   node scripts/play.mjs https://beta.syntax1.one --files dist/app --server https://api.syntax1.one=http://127.0.0.1:18787
//
// With PLAY_ACCOUNT it signs in, answers a page of an official course wrong and then right, sees the server save it,
// reloads, and finds its place kept. The account is one of Clerk's test addresses, whose code is always the same and
// sends no mail, and everything on it is deleted before each play. Dev is signed in already, and is emptied too.
// Without an account it only sees that the front door opens. The real server holds people's real work, so no robot plays
// there with one. On a failure it leaves pictures in play-failed/.
import { mkdirSync, readFileSync } from 'node:fs'
import { withBrowser } from './browser.mjs'
import { parseArgs } from 'node:util'
import { hostHere } from './hosted.mjs'

const { values: here, positionals } = parseArgs({ allowPositionals: true, options: { files: { type: 'string' }, server: { type: 'string' } } })
const address = positionals[0]?.replace(/\/$/, '')
const account = process.env.PLAY_ACCOUNT
const only = process.env.PLAY_ONLY
const PLACES = [['chromium', 1440, 900], ['webkit', 390, 844], ['firefox', 1440, 900]]
if (!address) {
  console.error('Say which address to play: node scripts/play.mjs https://beta.syntax1.one')
  process.exit(2)
}

if (account && !here.server && !/^http:/.test(address)) {
  console.error('PLAY_ACCOUNT is only for a server on this computer: the real one holds people\'s work.')
  process.exit(2)
}
if (account && !account.includes('+clerk_test@')) {
  console.error('PLAY_ACCOUNT must be a test address with +clerk_test in it: the robot deletes everything on it.')
  process.exit(2)
}

const course = JSON.parse(readFileSync(new URL('../courses/sample-modular-clocks.syntax', import.meta.url), 'utf8'))
const lesson = course.lessons[0]
const [first] = lesson.pages
if (first.kind !== 'choose-one') throw new Error(`The robot answers a choose-one page, and ${course.id} now starts with ${first.kind}.`)

async function signIn(page) {
  await page.goto(`${address}/`, { waitUntil: 'commit' })
  await page.getByText('Sign In', { exact: true }).click()
  await page.locator('input[name="identifier"]').fill(account)
  await page.keyboard.press('Enter')
  await page.locator('input[autocomplete="one-time-code"]').first().waitFor()
  await page.keyboard.type('424242', { delay: 60 })
  await page.waitForURL(url => !url.hash.includes('sign-in'))
}

/** The page of the lesson that is up now, once it can be pressed. */
const lessonPage = page => page.getByTestId('lesson-page')
const atPage = (page, number) => page.locator(`[data-testid="lesson-page-bar"][aria-valuetext^="Page ${number} "]`).waitFor()

async function choose(page, id) {
  const { label } = first.input.choices.find(choice => choice.id === id)
  await lessonPage(page).getByRole('radio', { name: label, exact: true }).click()
  await page.getByRole('button', { name: 'Check', exact: true }).click()
}

/** Starts as a new person: whatever the last play left on the account is deleted, the way a person does it. */
async function startAfresh(page) {
  await page.goto(`${address}/profile/account`, { waitUntil: 'commit' })
  await page.getByTestId('profile-delete-account-data').click()
  const deleted = page.waitForResponse(answer => answer.url().includes('/api/') && answer.request().method() === 'DELETE' && answer.ok())
  await page.getByTestId('delete-account-data-dialog').getByRole('button', { name: 'Delete Account Data' }).click()
  await deleted
  await page.getByTestId('delete-account-data-dialog').waitFor({ state: 'hidden' })
}

/** Pressing a lesson on the course's page also adds the course. */
async function openLesson(page) {
  await page.goto(`${address}/course/${course.id}`, { waitUntil: 'commit' })
  await page.getByRole('link', { name: lesson.name }).click()
  await lessonPage(page).waitFor()
  await atPage(page, 1)
}

async function playLesson(page) {
  await startAfresh(page)
  await openLesson(page)
  const wrong = first.input.choices.find(choice => choice.hint)
  await choose(page, wrong.id)
  await page.getByText(wrong.hint).filter({ visible: true }).first().waitFor()
  await page.getByRole('button', { name: 'Try Again' }).click()
  const saved = page.waitForResponse(answer => answer.url().endsWith('/api/progress') && answer.request().method() === 'POST' && answer.ok())
  await choose(page, first.input.answer)
  await page.getByRole('button', { name: 'Continue' }).click()
  await atPage(page, 2)
  await saved
  await page.reload({ waitUntil: 'commit' })
  await atPage(page, 2)
}

const play = (engine, width, height) => withBrowser(engine, async browser => {
  const context = await browser.newContext({ viewport: { width, height }, serviceWorkers: here.files ? 'block' : 'allow' })
  if (here.files) await hostHere(context, { [address]: here.files, ...Object.fromEntries([here.server?.split('=') ?? []].filter(one => one.length)) })
  const page = await context.newPage()
  page.setDefaultTimeout(60_000)
  const broken = []
  // A browser says this when it puts off a measurement to the next frame. Nothing broke.
  page.on('pageerror', error => { if (!String(error).includes('ResizeObserver loop')) broken.push(String(error)) })
  const dev = !account && /^http:/.test(address)
  try {
    if (account) await signIn(page)
    if (account || dev) await playLesson(page)
    else {
      await page.goto(`${address}/`, { waitUntil: 'commit' })
      await page.locator('input[name="emailAddress"], input[name="identifier"]').first().waitFor()
    }
    if (broken.length) throw new Error('The page threw an error.')
    console.log(`${engine}: ${account || dev ? 'played a lesson, and its place was kept' : 'the front door opens'}.`)
    return true
  } catch (error) {
    mkdirSync('play-failed', { recursive: true })
    await page.screenshot({ path: `play-failed/${engine}.png` }).catch(() => undefined)
    console.error(`${engine}: stopped at ${page.url()}\n  ${String(error).split('\n').slice(0, 4).join('\n  ')}${broken.length ? `\n  page errors: ${broken.join(' | ')}` : ''}`)
    return false
  }
}, { minutes: 8 }).catch(error => {
  console.error(`${engine}: ${error.message}`)
  return false
})

let ok = true
for (const [engine, width, height] of PLACES) if (!only || only === engine) ok = (await play(engine, width, height)) && ok
process.exit(ok ? 0 : 1)
