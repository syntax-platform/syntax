import assert from 'node:assert/strict'
import test from 'node:test'
import { createServer } from 'node:http'
import { strToU8, zipSync } from 'fflate'
import { startE2EHarness } from './harness.mjs'

const id = 'example.mod-v3'
const manifest = {
  manifestVersion: 3, id, kind: 'course', name: 'V3 Geometry Fixture', version: '1.0.0',
  syntaxApi: '^3.0.0', entry: 'index.js', styles: ['main.css'],
}
const bundle = Buffer.from(zipSync({
  'manifest.json': strToU8(JSON.stringify(manifest)),
  'index.js': strToU8(`
    import { defineMod, useService, useSyntaxTheme } from '@syntax/sdk'
    import { useState, createElement } from 'react'
    import { Button } from '@syntax/ui'
    import { subject } from './chunks/subject.js'
    export default defineMod({
      activate(ctx) {
        ctx.registerService({ id: 'example.geometry', version: '1.0.0', api: { label: 'service online' } })
        ctx.registerScreen({ id: 'home', title: 'V3 geometry', kind: 'course', component: Screen })
      }
    })
    function Screen({ ctx }) {
      const theme = useSyntaxTheme()
      const service = useService('example.geometry')
      const [detail, setDetail] = useState('ready')
      async function open() {
        const { label } = await import('./chunks/detail.js')
        const response = await fetch(ctx.assetUrl('assets/work.txt'), { headers: { Range: 'bytes=0-2' } })
        setDetail(label + ': ' + response.status + ' ' + (await response.text()).slice(0, 3))
        await ctx.progress.set({ completed: 1, total: 2 })
      }
      return createElement('div', { className: 'v3-test' },
        createElement('h1', null, subject() + ' ' + theme),
        createElement('p', { role: 'status' }, detail),
        createElement('p', null, service.api?.label),
        createElement(Button, { onClick: open }, 'Read lesson asset'))
    }
  `),
  'chunks/subject.js': strToU8("import { describe } from './describe.js'; export const name = 'geometry'; export const subject = () => describe()"),
  'chunks/describe.js': strToU8("import { name } from './subject.js'; export const describe = () => 'V3 ' + name"),
  'chunks/detail.js': strToU8("export { label } from './content/lesson.js'"),
  'chunks/content/lesson.js': strToU8("export const label = 'lazy module'"),
  'assets/work.txt': strToU8('algebra'),
  'main.css': strToU8('@layer exercise { .v3-test { --v3-probe: loaded; } }'),
}))

test('upload and redirected URL install load React, styles, cyclic imports, nested lazy code, and assets', async t => {
  const harness = await startE2EHarness({ channel: 'dev' })
  t.after(() => harness.close())
  const archiveServer = createServer((req, res) => {
    res.setHeader('Access-Control-Allow-Origin', '*')
    if (req.url === '/redirect') res.writeHead(302, { location: '/geometry.syntax' }).end()
    else res.writeHead(200, { 'Content-Type': 'application/zip' }).end(bundle)
  })
  await new Promise(resolve => archiveServer.listen(0, '127.0.0.1', resolve))
  t.after(() => new Promise(resolve => archiveServer.close(resolve)))
  const archiveOrigin = 'http://127.0.0.1:' + archiveServer.address().port
  for (const serviceWorkers of ['allow', 'block']) {
    await t.test(serviceWorkers, async () => {
      const context = await harness.browser.newContext({
        viewport: serviceWorkers === 'allow' ? { width: 1280, height: 800 } : { width: 390, height: 844 },
        serviceWorkers,
      })
      const browserErrors = []
      let page
      try {
        await context.addInitScript(() => {
          localStorage.setItem('syntax-dev-syntax.prefs.v1', JSON.stringify({ onboarded: true }))
          localStorage.setItem('syntax-dev-syntax.theme.v1', 'dark')
        })
        page = await context.newPage()
        page.setDefaultTimeout(9000)
        page.on('pageerror', error => browserErrors.push(error.message))
        page.on('console', message => { if (message.type() === 'error') browserErrors.push(message.text()) })
        page.on('response', response => { if (response.status() >= 400) browserErrors.push(response.status() + ' ' + response.url()) })
        await page.goto(harness.appOrigin + '/#/extensions')
        const upload = page.locator('.sx-mod-drop button:not(:disabled)')
        await upload.waitFor()
        if (serviceWorkers === 'allow') {
          const dataTransfer = await page.evaluateHandle(encoded => {
            const transfer = new DataTransfer()
            const bytes = Uint8Array.from(atob(encoded), char => char.charCodeAt(0))
            transfer.items.add(new File([bytes], 'geometry.syntax', { type: 'application/zip' }))
            return transfer
          }, bundle.toString('base64'))
          await page.locator('.sx-mod-drop').dispatchEvent('drop', { dataTransfer })
        } else {
          await page.getByLabel('Install from URL', { exact: true }).fill(archiveOrigin + '/redirect')
          await page.getByRole('button', { name: 'Review URL' }).click()
        }
        await page.getByRole('dialog').getByRole('button', { name: 'Install mod' }).click()
        await page.getByRole('button', { name: 'Open V3 geometry' }).click()
        await page.getByRole('heading', { name: 'V3 geometry dark' }).waitFor()
        await page.getByText('service online', { exact: true }).waitFor()
        const mode = serviceWorkers === 'allow' ? 'service-worker' : 'blob'
        assert.equal(await page.locator('[data-loader]').getAttribute('data-loader'), mode)
        assert.equal(await page.locator('.v3-test').evaluate(node => getComputedStyle(node).getPropertyValue('--v3-probe').trim()), 'loaded')
        await page.getByRole('button', { name: 'Read lesson asset' }).click()
        const status = page.getByText('lazy module: 206 alg', { exact: true })
        await status.waitFor()
        await page.reload()
        await page.getByRole('heading', { name: 'V3 geometry dark' }).waitFor()
        await page.getByText('service online', { exact: true }).waitFor()
        await page.goto(harness.appOrigin + '/#/library')
        await page.getByText('1 of 2 complete', { exact: true }).waitFor()
      } catch (error) {
        throw new Error(`${error.message}\n${browserErrors.join('\n')}\n${await page?.locator('main').first().innerText().catch(() => '')}`)
      } finally {
        await context.close()
      }
    })
  }
})

test('local dev reload keeps the current screen open and retains dev state', async t => {
  const harness = await startE2EHarness({ channel: 'dev' })
  t.after(() => harness.close())

  let stream
  const devManifest = { ...manifest, id: 'example.mod-dev', name: 'Live Mod', styles: [] }
  const send = revision => stream.write(`event: build\ndata: ${JSON.stringify({
    manifest: devManifest, revision, base: `/r/${revision}/`,
  })}\n\n`)
  const server = createServer((req, res) => {
    res.setHeader('Access-Control-Allow-Origin', '*')
    if (req.url === '/__syntax-dev-events') {
      stream = res
      res.writeHead(200, { 'Content-Type': 'text/event-stream' })
      send(1)
      return
    }
    const revision = /^\/r\/(\d+)\/index\.js$/.exec(req.url)?.[1]
    if (!revision) return res.writeHead(404).end()
    res.writeHead(200, { 'Content-Type': 'text/javascript' }).end(`
      import { createElement } from 'react'
      export default {
        activate(ctx) {
          ctx.devState.count = (ctx.devState.count || 0) + 1;
          ctx.registerScreen({ id: 'home', title: 'Live Mod', component: () =>
            createElement('h1', null, 'Build ${revision}, activation ' + ctx.devState.count) });
        }
      }
    `)
  })
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
  t.after(() => {
    stream?.end()
    return new Promise(resolve => server.close(resolve))
  })

  const context = await harness.browser.newContext()
  await context.addInitScript(() => localStorage.setItem('syntax-dev-syntax.prefs.v1', '{"onboarded":true}'))
  const page = await context.newPage()
  page.setDefaultTimeout(8000)
  await page.goto(harness.appOrigin + '/#/extensions')
  await page.locator('.sx-mod-drop button:not(:disabled)').waitFor()
  await page.getByLabel('Local development').fill('http://127.0.0.1:' + server.address().port)
  await page.getByRole('button', { name: 'Connect to syntax dev' }).click()
  await page.getByRole('button', { name: 'Open Live Mod' }).click()
  await page.getByRole('heading', { name: 'Build 1, activation 1' }).waitFor()
  send(2)
  await page.getByRole('heading', { name: 'Build 2, activation 2' }).waitFor()
  await page.goto(harness.appOrigin + '/#/extensions')
  await page.getByRole('button', { name: 'Disconnect' }).click()
  await page.getByRole('button', { name: 'Open Live Mod' }).waitFor({ state: 'hidden' })
  await context.close()
})

test('runtime crashes quarantine their mod and Dev reset preserves Stable storage', async t => {
  const harness = await startE2EHarness({ channel: 'dev' })
  t.after(() => harness.close())
  const context = await harness.browser.newContext()
  await context.addInitScript(() => localStorage.setItem('syntax-dev-syntax.prefs.v1', '{"onboarded":true}'))
  const page = await context.newPage()
  page.setDefaultTimeout(10000)
  await page.goto(harness.appOrigin + '/#/extensions')
  await page.locator('.sx-mod-drop button:not(:disabled)').waitFor()
  const crashManifest = { ...manifest, id: 'example.mod-crash', name: 'Crashing Mod', styles: [] }
  const crashBundle = Buffer.from(zipSync({
    'manifest.json': strToU8(JSON.stringify(crashManifest)),
    'index.js': strToU8(`
      export default { activate(ctx) {
        ctx.registerScreen({ id: 'home', title: 'Crashing Mod', component() {
          throw new Error('Test render crash')
        } })
      } }
    `),
  }))
  await page.getByLabel('Mod archive').setInputFiles({ name: 'crash.syntax', mimeType: 'application/zip', buffer: crashBundle })
  await page.getByRole('button', { name: 'Install mod' }).click()
  await page.getByRole('button', { name: 'Open Crashing Mod' }).click()
  await page.getByText('This mod screen is unavailable.').waitFor()
  await page.goto(harness.appOrigin + '/#/extensions')
  await page.getByText('Test render crash', { exact: true }).waitFor()
  const remaining = await page.evaluate(async () => {
    const { clearModChannel, modData, modDatabase } = await import('/src/extensions/mods/repository.ts')
    await modData('probe').set('dev')
    const db = await new Promise((resolve, reject) => {
      const request = indexedDB.open(modDatabase, 1)
      request.onsuccess = () => resolve(request.result)
      request.onerror = () => reject(request.error)
    })
    await new Promise(resolve => {
      const tx = db.transaction('records', 'readwrite')
      tx.objectStore('records').put('stable', 'data:probe:default')
      tx.oncomplete = resolve
    })
    await clearModChannel()
    const stable = await new Promise(resolve => {
      const request = db.transaction('records').objectStore('records').get('data:probe:default')
      request.onsuccess = () => resolve(request.result)
    })
    db.close()
    return [stable, await modData('probe').get()]
  })
  assert.deepEqual(remaining, ['stable', undefined])
  await page.reload()
  await page.locator('.sx-mod-drop button:not(:disabled)').waitFor()
  await page.getByText('Crashing Mod', { exact: true }).waitFor({ state: 'hidden' })
  await context.close()
})
