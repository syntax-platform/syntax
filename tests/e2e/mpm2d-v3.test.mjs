import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { promisify } from 'node:util'
import { launchE2EBrowser, startE2EHarness } from './harness.mjs'

const packagePath = process.env.SYNTAX_E2E_MPM2D
const liveBase = process.env.SYNTAX_E2E_LIVE_BASE

async function startCourseHarness(t, courseArchive) {
  if (liveBase) {
    const base = new URL(liveBase)
    if (!base.pathname.endsWith('/')) base.pathname += '/'
    const browser = await launchE2EBrowser()
    t.after(() => browser.close())
    return { appBase: base.href, browser }
  }
  let previewBase = process.env.SYNTAX_E2E_PREVIEW_BASE
  let previewDir
  if (!previewBase && process.env.SYNTAX_E2E_BUILD_COURSE_HOST === '1') {
    previewBase = '/syntax-dev/'
    previewDir = await mkdtemp(join(tmpdir(), 'syntax-course-host-'))
    const run = promisify(execFile)
    try {
      await run(process.execPath, ['node_modules/vite/bin/vite.js', 'build', '--outDir', previewDir], {
        cwd: new URL('../../app/', import.meta.url),
        env: { ...process.env, VITE_CHANNEL: 'dev', VITE_BASE: previewBase },
      })
    } catch (error) {
      await rm(previewDir, { recursive: true, force: true })
      throw new Error(`Could not build the production course host.\n${error.stderr ?? error.message}`, { cause: error })
    }
  }
  let harness
  try {
    harness = await startE2EHarness({ channel: 'dev', previewBase, previewDir, courseArchive })
  } finally {
    t.after(async () => {
      await harness?.close()
      if (previewDir) await rm(previewDir, { recursive: true, force: true })
    })
  }
  return harness
}

async function completeSlopesLesson(page, appBase) {
  const exactButton = name => page.getByRole('button', { name, exact: true })
  const continueLesson = () => exactButton('Continue').click()
  const answer = async (id, value) => {
    const problem = page.locator(`[data-page-id="${id}"]`)
    await problem.getByLabel('Your answer').fill(value)
    await exactButton('Check').click()
    await continueLesson()
  }

  await page.reload()
  await exactButton('Resume lesson').click()
  await page.locator('[data-page-id="l1-p3-worked"]').waitFor()
  await continueLesson()
  await answer('l1-p4-slope', '3/4')
  await answer('l1-p5-perp', 'y = -4/3 x + 3')
  const multi = page.locator('[data-page-id="l1-c1-multi"]')
  await multi.locator('[data-choice-option="a"]').click()
  await multi.locator('[data-choice-option="c"]').click()
  await exactButton('Check').click()
  await continueLesson()
  await answer('l1-c2-std', 'y = 2x + 7')
  await answer('l1-c3-perp-origin', 'y = -x/2')

  await page.getByRole('heading', { name: 'Slopes & Lines complete' }).waitFor()
  await page.goto(appBase + '#/library')
  const progress = page.getByRole('progressbar', { name: 'Course progress' })
  await progress.waitFor()
  assert.equal(await progress.getAttribute('value'), '1')
}

test('the packaged MPM2D course runs with each loader, viewport, and color mode', { skip: !packagePath }, async t => {
  const bundle = await readFile(packagePath)
  const harness = await startCourseHarness(t, bundle)
  const archiveUrl = process.env.SYNTAX_E2E_MPM2D_URL ?? harness.extUrl?.('analytic-geometry-mpm2d.syntax')

  for (const serviceWorkers of ['allow', 'block']) {
    for (const mobile of [false, true]) {
      for (const theme of ['light', 'dark']) {
        await t.test(`${serviceWorkers} / ${mobile ? 'mobile' : 'desktop'} / ${theme}`, async () => {
          const context = await harness.browser.newContext({
            viewport: mobile ? { width: 390, height: 844 } : { width: 1200, height: 900 },
            serviceWorkers,
          })
          let page
          const errors = []
          try {
            await context.addInitScript(initialTheme => {
              localStorage.setItem('syntax-dev-syntax.prefs.v1', JSON.stringify({ onboarded: true }))
              localStorage.setItem('syntax-dev-syntax.theme.v1', initialTheme)
            }, theme)
            page = await context.newPage()
            page.setDefaultTimeout(8500)
            page.on('pageerror', error => errors.push(error.message))
            await page.goto(harness.appBase + '#/extensions')
            await page.locator('.sx-mod-drop button:not(:disabled)').waitFor()
            if (archiveUrl && !mobile && theme === 'dark') {
              await page.getByLabel('Install from URL', { exact: true }).fill(archiveUrl)
              await page.getByRole('button', { name: 'Review URL' }).click()
            } else {
              await page.getByLabel('Mod archive').setInputFiles({ name: 'analytic-geometry-mpm2d.syntax', mimeType: 'application/zip', buffer: bundle })
            }
            await page.getByRole('dialog').getByRole('button', { name: 'Install mod' }).click()
            await page.getByRole('button', { name: 'Open Analytic Geometry' }).click()
            await page.getByRole('heading', { name: 'Analytic Geometry' }).waitFor()
            assert.equal(await page.locator('[data-loader]').getAttribute('data-loader'), serviceWorkers === 'allow' ? 'service-worker' : 'blob')
            assert.equal(await page.locator('html').getAttribute('data-theme'), theme)
            for (const level of ['Level 2', 'Level 3', 'Level 4', 'Level 1']) {
              await page.getByRole('button', { name: level, exact: true }).click()
              assert.ok(await page.locator('[data-path-node]').count())
            }
            await page.getByRole('button', { name: 'Start lesson' }).click()
            const point = page.getByRole('application', { name: /^Point A at/ })
            await point.waitFor()
            const x = await point.getAttribute('data-point-x')
            await point.press('ArrowRight')
            await page.waitForFunction(oldX => document.querySelector('[data-scene-graph-name="point-a"]')?.getAttribute('data-point-x') !== oldX, x)
            await page.getByRole('button', { name: 'Continue', exact: true }).click()
            await page.locator('[data-choice-option="c"]').click()
            await page.getByRole('button', { name: 'Check', exact: true }).click()
            await page.getByText('Correct.', { exact: true }).waitFor()
            await page.getByRole('button', { name: 'Continue', exact: true }).click()
            await page.getByRole('button', { name: 'Walkthrough', exact: true }).click()
            const video = page.locator('video')
            await video.waitFor()
            await page.waitForFunction(() => document.querySelector('video')?.readyState >= 1)
            await page.getByRole('button', { name: 'Play video', exact: true }).click()
            await page.waitForFunction(() => document.querySelector('video')?.currentTime > 0)
            await page.getByRole('button', { name: 'Close walkthrough', exact: true }).click()
            await page.getByRole('button', { name: 'Scratchpad', exact: true }).click()
            await page.getByRole('toolbar', { name: 'Drawing tools' }).waitFor()
            assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), true)
            if (!mobile && theme === 'dark') await completeSlopesLesson(page, harness.appBase)
            assert.deepEqual(errors, [], 'The course must complete without uncaught browser errors')
          } catch (error) {
            const snapshot = await page?.locator('main').first().innerText({ timeout: 1000 }).catch(() => '')
            throw new Error(`${error.message}\n${errors.join('\n')}\n${snapshot ?? ''}`)
          } finally {
            await context.close()
          }
        })
      }
    }
  }
})
