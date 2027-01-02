// The one way for a script to have a browser: it makes no sound, and it is gone when the script is, also when that fails,
// is stopped or takes too long. macOS keeps its speaker open for a browser that was left behind.
//
//   await withBrowser('chrome', async browser => { ... }, { minutes: 2 })      'chrome', 'firefox' or 'webkit',
// or 'chromium', the one that comes with Playwright, where Chrome is not installed.
import * as engines from 'playwright-core'

const SILENT = {
  chrome: { channel: 'chrome', args: ['--disable-audio-output'] },
  chromium: { args: ['--disable-audio-output'] },
  firefox: { firefoxUserPrefs: { 'media.cubeb.force_null_context': true } },
  webkit: {},
}

export async function withBrowser(name, work, { minutes = 2, args = [], ...options } = {}) {
  const silent = SILENT[name]
  if (!silent) throw new Error(`There is no browser "${name}". Say ${Object.keys(SILENT).join(', ')}.`)
  const browser = await engines[name === 'chrome' ? 'chromium' : name].launch({ ...silent, ...options, args: [...silent.args ?? [], ...args] })
  let late
  const over = new Promise((_, fails) => { late = setTimeout(() => fails(new Error(`The browser was closed after ${minutes} minutes.`)), minutes * 60_000) })
  const stopped = signal => void browser.close().finally(() => process.exit(signal === 'SIGINT' ? 130 : 143))
  for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.once(signal, stopped)
  try {
    return await Promise.race([work(browser), over])
  } finally {
    clearTimeout(late)
    for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.off(signal, stopped)
    await browser.close()
  }
}
