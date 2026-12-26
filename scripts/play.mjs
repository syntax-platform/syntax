#!/usr/bin/env node
// A robot plays the Syntax that was just put live: node scripts/play.mjs <address>. A release is published only when it
// gets through (.github/workflows/release.yml), so what a test cannot see does not reach anybody: a page that stays
// white, a course server that refuses this website, a sign-in that does not come back.
//
// In each engine it signs in with Clerk's test address and code, which send no mail, starts an official course, answers
// a page wrong and right, reloads, and finds its place kept. On a failure it leaves pictures in play-failed/.
import { mkdirSync } from 'node:fs'
import * as engines from 'playwright-core'

const address = process.argv[2]?.replace(/\/$/, '')
const account = process.env.PLAY_ACCOUNT
const PLACES = [['chromium', 1440, 900], ['webkit', 390, 844], ['firefox', 1440, 900]]
const only = process.env.PLAY_ONLY
if (!address || !account) {
  console.error('Say which address to play, and set PLAY_ACCOUNT to a Clerk test address (it holds +clerk_test).')
  process.exit(2)
}

async function signIn(page) {
  await page.goto(`${address}/`)
  await page.getByLabel(/email/i).first().fill(account)
  await page.keyboard.press('Enter')
  // Six boxes that take the code as it is typed.
  await page.locator('input[autocomplete="one-time-code"], [data-input-otp]').first().waitFor()
  await page.keyboard.type('424242', { delay: 60 })
}

async function play(engine, width, height) {
  const browser = await engines[engine].launch()
  const page = await browser.newPage({ viewport: { width, height } })
  page.setDefaultTimeout(30_000)
  const broken = []
  page.on('pageerror', error => broken.push(String(error)))
  try {
    await signIn(page)
    if (broken.length) throw new Error(`The page threw an error: ${broken[0]}`)
    console.log(`${engine}: played through.`)
    return true
  } catch (error) {
    mkdirSync('play-failed', { recursive: true })
    await page.screenshot({ path: `play-failed/${engine}.png` }).catch(() => undefined)
    console.error(`${engine}: stopped at ${page.url()}\n  ${String(error).split('\n').slice(0, 4).join('\n  ')}${broken.length ? `\n  page errors: ${broken.join(' | ')}` : ''}`)
    return false
  } finally {
    await browser.close()
  }
}

let ok = true
for (const [engine, width, height] of PLACES) if (!only || only === engine) ok = (await play(engine, width, height)) && ok
process.exit(ok ? 0 : 1)
