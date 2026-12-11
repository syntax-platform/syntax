/* The course renderer draws every page kind the course core defines (courseKinds()), as a course
   frame holds it, in a real Chromium at a phone's size. Each page shows its prompt or title, and
   nothing throws. With COURSE_RENDER_SCREENSHOTS=1 it also writes one PNG per kind into
   screenshots/course-render/, for a person to look at. */
import { mkdirSync } from 'node:fs'
import path from 'node:path'
import type { Browser, Page } from 'puppeteer-core'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { courseKinds } from '@syntax-platform/course/parts'
import { coursePageHtml, COURSE_PAGE_SIZE, COURSE_RENDER_SRC, type CoursePageData } from '../shared/coursePages.ts'
import { findBrowserPath, launchBrowser } from '../server/screenshot.ts'
import { buildCourseRender } from '../src/course-render/vitePlugin.ts'

const SHOTS = path.resolve(import.meta.dirname, '../screenshots/course-render')

/** The words a page of this kind must show: its title, its prompt, or its graph's place. */
function expectedText(kind: string, input: Record<string, unknown>): string {
  if (typeof input.title === 'string') return input.title
  if (typeof input.prompt === 'string') return input.prompt.replace(/\$[^$]*\$/g, '').slice(0, 30)
  if (kind === 'graph') return ''
  throw new Error(`no title or prompt to look for on a "${kind}" page`)
}

describe.skipIf(!findBrowserPath())('course renderer, every kind', { timeout: 60_000 }, () => {
  let browser: Browser
  let script = ''

  beforeAll(async () => {
    ;[browser, { code: script }] = await Promise.all([launchBrowser(), buildCourseRender({ minify: true })])
  }, 120_000)

  afterAll(async () => {
    await browser?.close()
  })

  /** A course frame's own HTML, with the renderer inlined where the frame would load it. */
  async function open(page: CoursePageData, theme?: 'dark'): Promise<{ tab: Page; errors: string[] }> {
    const tab = await browser.newPage()
    const errors: string[] = []
    tab.on('pageerror', (error) => errors.push(String(error)))
    tab.on('console', (message) => {
      if (message.type() === 'error') errors.push(message.text())
    })
    await tab.setViewport({ ...COURSE_PAGE_SIZE, deviceScaleFactor: 2 })
    let html = coursePageHtml(page).replace(
      `<script src="${COURSE_RENDER_SRC}" data-syntax-render></script>`,
      () => `<script>${script.replace(/<\/script/gi, '<\\/script')}</script>`,
    )
    if (theme) html = html.replace('<html>', '<html class="dark">')
    await tab.setContent(html, { waitUntil: 'load' })
    await tab.evaluate(() => document.fonts.ready.then(() => new Promise((done) => requestAnimationFrame(done))))
    return { tab, errors }
  }

  const shownText = (tab: Page) =>
    tab.evaluate(() => document.getElementById('syntax-page')?.shadowRoot?.textContent ?? '')

  for (const declaration of courseKinds().list()) {
    it(`draws a "${declaration.kind}" page`, async () => {
      const input = declaration.example as Record<string, unknown>
      const { tab, errors } = await open({ id: 'p1', kind: declaration.kind, input })
      expect(
        await tab.evaluate(
          () => !!document.getElementById('syntax-page')?.shadowRoot?.querySelector('[data-testid="lesson-page"]'),
        ),
      ).toBe(true)
      expect(
        await tab.evaluate(
          () => !!document.getElementById('syntax-page')?.shadowRoot?.querySelector('[data-testid="page-unknown"]'),
        ),
      ).toBe(false)
      expect(await shownText(tab)).toContain(expectedText(declaration.kind, input))
      if (declaration.kind === 'graph') {
        expect(
          await tab.evaluate(() => !!document.getElementById('syntax-page')?.shadowRoot?.querySelector('svg')),
        ).toBe(true)
      }
      expect(errors).toEqual([])
      if (process.env.COURSE_RENDER_SCREENSHOTS) {
        mkdirSync(SHOTS, { recursive: true })
        await tab.screenshot({ path: path.join(SHOTS, `${declaration.kind}.png`) as `${string}.png` })
        if (declaration.kind === 'keypad') {
          const dark = await open({ id: 'p1', kind: declaration.kind, input }, 'dark')
          await dark.tab.screenshot({ path: path.join(SHOTS, `${declaration.kind}-dark.png`) as `${string}.png` })
          await dark.tab.close()
        }
      }
      await tab.close()
    })
  }

  it('names a kind it has no preview for', async () => {
    const { tab, errors } = await open({ id: 'p1', kind: 'sorting-hat', input: {} })
    expect(await shownText(tab)).toContain('"sorting-hat" page. Canvas has no preview for this kind yet.')
    expect(errors).toEqual([])
    await tab.close()
  })
})
