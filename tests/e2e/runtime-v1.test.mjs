import assert from 'node:assert/strict'
import { test } from 'node:test'
import { strToU8, zipSync } from 'fflate'
import { startE2EHarness } from './harness.mjs'

// The V1 runtime with good, broken, hanging and leaking extensions, installed as real .syntax files.

function pack(id, main, extra = {}) {
  const manifest = { manifestVersion: 1, id, name: id.split('.')[1], version: '0.1.0', kind: 'tool', syntax: '^0.1.0', description: 'Fixture.', author: 'test' }
  const files = { 'syntax.json': JSON.stringify(manifest), 'main.js': main, ...extra }
  // A fixed time, because zipSync otherwise writes the current one and the bytes change.
  return [...zipSync(Object.fromEntries(Object.entries(files).map(([path, text]) => [path, strToU8(text)])), { mtime: new Date(1980, 0, 1) })]
}

const GOOD = `
import { createElement, useState } from 'react'
import { defineExtension } from '@syntax/api'
import { label } from './chunks/label.js'
function Home() {
  const [count, setCount] = useState(0)
  globalThis.__renderStep ??= window.__syntax.diagnostics().journal.current.step?.kind
  return createElement('button', { onClick: () => setCount(count + 1) }, label + ' ' + count)
}
export default defineExtension({
  async activate(ctx) {
    const lazy = await import('./chunks/lazy.js')
    ctx.log.info('ready', { lazy: lazy.value })
    ctx.screens.register('home', { title: 'Home', component: Home })
    ctx.commands.register('hello', { title: 'Hello', run() {
      globalThis.__commandStep = window.__syntax.diagnostics().journal.current.step?.kind
      throw Error('command fixture')
    } })
  },
})`
const CHUNKS = { 'chunks/label.js': `export const label = 'Clicked'`, 'chunks/lazy.js': `globalThis.__lazyStep = window.__syntax.diagnostics().journal.current.step?.extensionId; export const value = 'loaded'`, 'styles.css': '.fixture { color: red }' }

/** The app module, in the dev server and in a production build. */
const APP_FILE = /\/(?:src\/app\.tsx|assets\/app-[^/]+\.js)/

async function open(context, url) {
  const page = await context.newPage()
  await page.goto(url, { waitUntil: 'load' })
  await page.waitForFunction(() => window.__syntax?.extensions && window.__syntax.diagnostics().journal.current.phase !== 'booting', null, { timeout: 30_000 })
  return page
}
const install = (page, bytes) => page.evaluate(data => window.__syntax.extensions.installFile(new Blob([new Uint8Array(data)])), bytes)
const status = (page, id) => page.evaluate(target => window.__syntax.extensions.status(target), id)

async function assertCoreWorks(page, base) {
  for (const [hash, label] of [['#/library', 'Library'], ['#/settings', 'Settings'], ['#/extensions', 'Extensions']]) {
    await page.goto(`${base}${hash}`)
    await page.locator(`main[aria-label="${label}"]`).waitFor({ state: 'visible', timeout: 15_000 })
  }
}

test('V1 runtime: run, stop, fail and recover', async t => {
  // Set SYNTAX_E2E_PREVIEW_BASE to run against the production build in app/dist.
  const previewBase = process.env.SYNTAX_E2E_PREVIEW_BASE
  const harness = await startE2EHarness({ previewBase })
  t.after(() => harness.close())
  const context = await harness.browser.newContext()
  t.after(() => context.close().catch(() => {}))
  // Skip the welcome dialog. Settings are stored per channel, so a Dev build uses its own key.
  await context.addInitScript(() => {
    for (const prefix of ['', 'syntax-dev-']) localStorage.setItem(`${prefix}syntax.prefs.v1`, JSON.stringify({ onboarded: true }))
  })
  let page = await open(context, harness.appBase)
  const devServer = await page.evaluate(() => Boolean(document.querySelector('script[src*="@vite/client"]')))
  assert.equal(devServer, !previewBase, 'running against the build this test was asked to use')

  await t.test('a good extension shares React, loads chunks, renders, survives a reload and cleans up', async () => {
    const good = pack('test.good', GOOD, CHUNKS)
    const result = await install(page, good)
    assert.equal(result.ok, true, JSON.stringify(result.diagnostics))
    assert.equal((await status(page, 'test.good')).state, 'active')
    assert.equal((await install(page, good)).unchanged, true, 'the same file again changes nothing')
    await page.close()
    page = await open(context, `${harness.appBase}#/x/test.good/home`)
    const button = page.getByRole('button', { name: /^Clicked/ })
    await button.click()
    assert.equal(await button.textContent(), 'Clicked 1')
    assert.deepEqual(await page.evaluate(() => {
      const journal = window.__syntax.diagnostics().journal.current
      return [globalThis.__lazyStep, globalThis.__renderStep, journal.step, journal.screen]
    }), ['test.good', 'render', undefined, { extensionId: 'test.good', route: '/x/test.good/home' }])
    assert.equal(await page.evaluate(() => window.__syntax.extensions.runCommand('test.good:hello')), false)
    assert.equal(await page.evaluate(() => globalThis.__commandStep), 'command')
    assert.ok(await page.evaluate(() => window.__syntax.diagnostics().events.some(event => event.code === 'COMMAND_THREW')))
    await page.goto(harness.appBase + '#/library')
    await page.waitForFunction(() => !window.__syntax.diagnostics().journal.current.screen)
    for (let i = 0; i < 10; i++) {
      await page.evaluate(() => window.__syntax.extensions.disable('test.good'))
      assert.deepEqual(await page.evaluate(() => [window.__syntax.extensions.ownedBy('test.good').length, document.querySelectorAll('style[data-syntax-extension]').length]), [0, 0])
      await page.evaluate(() => window.__syntax.extensions.enable('test.good'))
    }
    assert.equal(await page.evaluate(() => window.__syntax.extensions.ownedBy('test.good').length), 2)
  })

  await t.test('a stopped context cannot register, create URLs, or log', async () => {
    await install(page, pack('test.context', 'export default { activate(ctx) { globalThis.__oldContext = ctx } }', { 'asset.txt': 'asset' }))
    await page.evaluate(() => window.__syntax.extensions.disable('test.context'))
    assert.deepEqual(await page.evaluate(async () => {
      const ctx = globalThis.__oldContext
      const refused = []
      for (const attempt of [() => ctx.commands.register('late', {}), () => ctx.asset('asset.txt'), () => ctx.onStop(() => {})]) {
        try { await attempt(); refused.push(false) } catch { refused.push(true) }
      }
      const before = window.__syntax.diagnostics().events.length
      try { ctx.log.info('late') } catch {}
      return [...refused, window.__syntax.extensions.ownedBy('test.context'), window.__syntax.diagnostics().events.length === before]
    }), [true, true, true, [], true])
  })

  await t.test('stopping removes host registrations before waiting for a hung callback', async () => {
    await install(page, pack('test.cleanup', `export default { activate(ctx) {
      ctx.commands.register('stop', {})
      ctx.onStop(() => {
        globalThis.__stopped = [window.__syntax.extensions.ownedBy(ctx.id), !!document.querySelector('style[data-syntax-extension="test.cleanup"]'), window.__syntax.diagnostics().journal.current.step?.kind]
        return new Promise(resolve => { globalThis.__releaseCleanupFixture = resolve })
      })
    } }`, { 'styles.css': '.fixture {}' }))
    await page.evaluate(() => { void window.__syntax.extensions.disable('test.cleanup') })
    try {
      await page.waitForFunction(() => window.__syntax.extensions.status('test.cleanup').state === 'disabled', null, { timeout: 4500 })
    } catch (error) {
      await page.evaluate(() => globalThis.__releaseCleanupFixture?.())
      throw error
    }
    assert.deepEqual(await page.evaluate(() => globalThis.__stopped), [[], false, 'deactivate'])
    assert.ok(await page.evaluate(() => window.__syntax.diagnostics().events.some(e => e.code === 'EXT_CLEANUP_FAILED' && e.extensionId === 'test.cleanup')))
    assert.equal((await install(page, pack('test.after-cleanup', 'export default { activate() {} }'))).ok, true)
  })

  await t.test('a fresh activation failure is undone and a failed update restores the saved version', async () => {
    const bad = 'export default { activate() { throw Error("fixture") } }'
    const good = 'export default { activate(ctx) { ctx.commands.register("original", {}) } }'
    const fresh = await install(page, pack('test.undo', bad))
    assert.equal(fresh.ok, false)
    assert.equal(fresh.diagnostics[0].code, 'EXT_START_THREW')
    assert.ok(!(await page.evaluate(() => window.__syntax.extensions.list())).some(record => record.id === 'test.undo'))
    const original = await install(page, pack('test.rollback', good))
    const update = await install(page, pack('test.rollback', bad))
    assert.equal(update.ok, false)
    assert.equal((await status(page, 'test.rollback')).state, 'active')
    const installed = await page.evaluate(() => window.__syntax.extensions.list().find(record => record.id === 'test.rollback'))
    assert.equal(installed.revision, original.record.revision)
    assert.deepEqual(await page.evaluate(() => window.__syntax.extensions.ownedBy('test.rollback')), ['test.rollback:original'])
  })

  await t.test('a slow failure cannot overwrite a reinstalled revision', async () => {
    const slow = pack('test.late', `export default { activate(ctx) {
      ctx.onStop(() => new Promise(resolve => { globalThis.__finishOldStop = resolve }))
      return new Promise((_, reject) => { globalThis.__rejectLate = reject })
    } }`)
    assert.equal((await install(page, slow)).ok, true)
    assert.deepEqual(await status(page, 'test.late'), { state: 'activating', slow: true })
    await page.evaluate(() => { globalThis.__rejectLate(new Error('old run')) })
    await page.waitForFunction(() => globalThis.__finishOldStop)
    const newInstall = install(page, pack('test.late', 'export default { activate() {} }'))
    await page.waitForFunction(() => window.__syntax.extensions.status('test.late').state === 'active')
    assert.equal((await newInstall).ok, true)
    await page.evaluate(async () => {
      globalThis.__finishOldStop()
      await new Promise(resolve => setTimeout(resolve, 0))
    })
    assert.equal((await status(page, 'test.late')).state, 'active')
  })

  await t.test('enabling from a second tab starts the committed revision', async () => {
    const id = 'test.concurrent'
    const register = path => `export default { activate(ctx) { ctx.commands.register('${path}', {}) } }`
    await install(page, pack(id, register('first')))
    await page.evaluate(target => window.__syntax.extensions.disable(target), id)
    const other = await open(context, harness.appBase)
    try {
      const updated = await install(page, pack(id, register('second')))
      assert.equal(updated.record.enabled, false)
      await other.evaluate(target => window.__syntax.extensions.enable(target), id)
      const running = await other.evaluate(target => [window.__syntax.extensions.list().find(record => record.id === target), window.__syntax.extensions.ownedBy(target)], id)
      assert.equal(running[0].revision, updated.record.revision)
      assert.equal(running[0].enabled, true)
      assert.deepEqual(running[1], ['test.concurrent:second'])
    } finally {
      await other.close()
    }
  })

  await t.test('JSON modules, import options and CSS fragments survive rewriting', async () => {
    const main = `
      import config from './config.json' with { type: 'json' }
      export default { async activate() {
        const options = { with: { type: 'json' } }
        const lazy = await import('./lazy.json', options)
        const remote = await import('data:application/json,%7B%22label%22%3A%22remote%22%7D', options)
        globalThis.__jsonLabels = [config.label, lazy.default.label, remote.default.label]
      } }
    `
    const result = await install(page, pack('test.json', main, {
      'config.json': '{"label":"static"}',
      'lazy.json': '{"label":"dynamic"}',
      'assets/sprite.svg': '<svg xmlns="http://www.w3.org/2000/svg"></svg>',
      'styles.css': '.fixture { mask: url("./assets/sprite.svg#shape"); }',
    }))
    assert.equal(result.ok, true, JSON.stringify(result.diagnostics))
    assert.deepEqual(await page.evaluate(() => globalThis.__jsonLabels), ['static', 'dynamic', 'remote'])
    assert.match(await page.locator('style[data-syntax-extension="test.json"]').textContent(), /url\("blob:[^"]+#shape"\)/)

    const invalid = await install(page, pack('test.invalid-code', 'import {'))
    assert.equal(invalid.ok, false)
    assert.equal(invalid.diagnostics[0].code, 'EXT_EVALUATE_THREW')
  })

  await t.test('storage failures leave a running revision intact and a failed save rolls back', async () => {
    const id = 'test.write'
    const main = path => `export default { activate(ctx) { ctx.commands.register('${path}', {}) } }`
    const original = await install(page, pack(id, main('original')))
    await page.evaluate(() => {
      const transaction = IDBDatabase.prototype.transaction
      IDBDatabase.prototype.transaction = function (...args) {
        const tx = transaction.apply(this, args)
        if (this.name.endsWith('syntax-extension-installs') && args[1] === 'readwrite') tx.abort()
        return tx
      }
      globalThis.__restoreTransactions = () => { IDBDatabase.prototype.transaction = transaction }
    })
    try {
      const code = await page.evaluate(async target => {
        try { await window.__syntax.extensions.disable(target) } catch (error) { return error.code }
      }, id)
      assert.equal(code, 'STORAGE_UNAVAILABLE')
      assert.deepEqual(await page.evaluate(target => window.__syntax.extensions.ownedBy(target), id), ['test.write:original'])
      assert.equal((await status(page, id)).state, 'active')
      const failed = await install(page, pack(id, main('candidate')))
      assert.equal(failed.ok, false)
      assert.equal(failed.diagnostics[0].code, 'STORAGE_UNAVAILABLE')
      assert.equal((await status(page, id)).state, 'active')
      assert.deepEqual(await page.evaluate(target => window.__syntax.extensions.ownedBy(target), id), ['test.write:original'])
      const saved = await page.evaluate(target => window.__syntax.extensions.list().find(record => record.id === target), id)
      assert.equal(saved.revision, original.record.revision)
      assert.equal(saved.enabled, true)
    } finally {
      await page.evaluate(() => globalThis.__restoreTransactions())
    }
  })

  await t.test('every broken extension stops with its own code, leaves nothing behind, and core keeps working', async () => {
    const cases = [
      ['test.throws', `export default { activate(ctx) { ctx.commands.register('half', { title: 'Half', run() {} }); throw new Error('boom') } }`, 'EXT_START_THREW'],
      ['test.evaluate', `throw new Error('evaluate')`, 'EXT_EVALUATE_THREW'],
      ['test.no-export', `export const nothing = 1`, 'EXT_NO_DEFAULT_EXPORT'],
      ['test.bad-import', `import 'lodash'; export default { activate() {} }`, 'EXT_UNKNOWN_IMPORT'],
      ['test.duplicate', `export default { activate(ctx) { ctx.commands.register('a', {}); ctx.commands.register('a', {}) } }`, 'EXT_START_THREW'],
    ]
    for (const [id, main, code] of cases) {
      const outcome = await install(page, pack(id, main))
      assert.equal(outcome.ok, false)
      assert.equal(outcome.diagnostics[0].code, code)
      const result = await status(page, id)
      assert.deepEqual([id, result.state, result.code], [id, 'failed', code])
      assert.deepEqual(await page.evaluate(target => window.__syntax.extensions.ownedBy(target), id), [])
    }
    await page.getByText('throws could not start').first().waitFor({ timeout: 10_000 })
    assert.equal((await status(page, 'test.good')).state, 'active')
    const refused = await page.evaluate(() => window.__syntax.extensions.installFile(new Blob(['this is certainly not a zip file'])))
    assert.equal(refused.diagnostics[0].code, 'PKG_NOT_ZIP')
    await assertCoreWorks(page, harness.appBase)
  })

  await t.test('a screen that throws is contained and blamed on its extension', async () => {
    await install(page, pack('test.render', `export default { activate(ctx) { ctx.screens.register('home', { title: 'Home', component() { throw new Error('render') } }) } }`))
    await page.goto(`${harness.appBase}#/x/test.render/home`)
    await page.getByRole('heading', { name: 'Part of render stopped working' }).waitFor({ timeout: 10_000 })
    const event = await page.evaluate(() => window.__syntax.diagnostics().events.find(e => e.event === 'extension.render.failed'))
    assert.deepEqual([event.code, event.cause.owner.extensionId], ['EXT_RENDER_THREW', 'test.render'])
    await assertCoreWorks(page, harness.appBase)
  })

  await t.test('an activate that never settles is marked slow and does not block others', async () => {
    const outcome = await install(page, pack('test.hangs', `export default { activate() { return new Promise(() => {}) } }`))
    assert.equal(outcome.ok, true)
    assert.deepEqual(await status(page, 'test.hangs'), { state: 'activating', slow: true })
    await install(page, pack('test.after', `export default { activate() {} }`))
    assert.equal((await status(page, 'test.after')).state, 'active')
    await page.evaluate(() => window.__syntax.extensions.uninstall('test.hangs'))
  })

  await t.test('a module that never finishes loading does not block others', async () => {
    await install(page, pack('test.stuck', `await new Promise(() => {}); export default { activate() {} }`))
    assert.deepEqual(await status(page, 'test.stuck'), { state: 'activating', slow: true })
    assert.equal(await page.evaluate(() => window.__syntax.diagnostics().journal.current.step), undefined)
    await install(page, pack('test.beyond', 'export default { activate() {} }'))
    assert.equal((await status(page, 'test.beyond')).state, 'active')
    await page.evaluate(() => window.__syntax.extensions.uninstall('test.stuck'))
  })

  await t.test('a death while an extension starts turns off exactly that extension', async () => {
    const READ = `const step = () => Object.keys(localStorage).filter(k => k.includes('syntax.boot.v1:')).map(k => JSON.parse(localStorage[k]).step?.extensionId).find(Boolean)`
    const { record } = await install(page, pack('test.freezer', `${READ}
      const evaluating = step()
      export default { activate(ctx) { globalThis.__steps = [evaluating, step()] } }`))
    assert.deepEqual(await page.evaluate(() => globalThis.__steps), ['test.freezer', 'test.freezer'], 'the step is on disk whenever its code runs')
    // What a freeze and kill at that moment leaves behind: this session, mid-step, never closed.
    await page.evaluate(buildHash => {
      const key = Object.keys(localStorage).find(k => k.endsWith('syntax.boot.v1:' + window.__syntax.diagnostics().session))
      const session = JSON.parse(localStorage[key])
      const dead = { ...session, id: 's_frozen', startedAt: session.startedAt + 1, phase: 'booting', hidden: false, step: { kind: 'activate', extensionId: 'test.freezer', version: '0.1.0', buildHash, at: 1 } }
      localStorage[key.replace(session.id, 's_frozen')] = JSON.stringify(dead)
    }, record.revision)
    await page.close()
    page = await open(context, `${harness.appBase}#/library`)
    assert.deepEqual(await status(page, 'test.freezer'), { state: 'paused', reason: 'previous-start-died' })
    assert.equal((await status(page, 'test.good')).state, 'active')
    await page.getByText('freezer was paused').first().waitFor({ timeout: 10_000 })
    await assertCoreWorks(page, harness.appBase)
    await page.evaluate(() => window.__syntax.extensions.enable('test.freezer'))
    await page.reload()
    await page.waitForFunction(() => window.__syntax?.extensions && window.__syntax.diagnostics().journal.current.phase !== 'booting')
    assert.equal((await status(page, 'test.freezer')).state, 'active')
    assert.ok(await page.evaluate(() => window.__syntax.diagnostics().journal.previous.some(s => s.id === 's_frozen')))
  })

  await t.test('Safe Mode pauses extensions and can be left', async () => {
    await page.close()
    page = await open(context, `${harness.appBase}?safeMode=1#/library`)
    assert.deepEqual(await status(page, 'test.good'), { state: 'paused', reason: 'safe-mode' })
    await assertCoreWorks(page, `${harness.appBase}?safeMode=1`)
    await page.getByRole('button', { name: 'Leave Safe Mode' }).click()
    await page.waitForFunction(() => window.__syntax?.extensions?.status('test.good').state === 'active', null, { timeout: 30_000 })
    assert.equal(await page.getByRole('button', { name: 'Leave Safe Mode' }).count(), 0)
  })

  await t.test('the recovery page works without the app', async () => {
    const bare = await context.newPage()
    await bare.route(APP_FILE, route => route.abort())
    await bare.goto(`${harness.appBase}#/recovery`)
    await bare.getByRole('heading', { name: 'Syntax recovery' }).waitFor({ timeout: 10_000 })
    assert.equal(await bare.evaluate(() => window.__syntax), undefined, 'the app never loaded')
    await bare.unroute(APP_FILE)
    await bare.getByRole('button', { name: 'Start in Safe Mode' }).click()
    await bare.getByRole('button', { name: 'Leave Safe Mode' }).waitFor({ timeout: 30_000 })
    await bare.close()
  })
})
