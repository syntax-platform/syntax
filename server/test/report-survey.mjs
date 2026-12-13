import { gzipSync } from 'node:zlib'
import { readFileSync } from 'node:fs'

const routes = ['','library','profile','settings','settings/extensions','add','welcome',
  'course/sample-boolean-circuits','course/sample-boolean-circuits/lesson/when-is-a-wire-on',
  'course/sample-charts-that-tell-truth','create','create/courses','create/waiting/example','create/course/example',
  'dev/sema','dev/sema-3d','dev/ui','dev/planets','dev/parts','dev/flow','missing-page']

export async function survey(browser, origin) {
  for (const width of [1440,390]) {
    const page = await browser.newPage({ viewport: { width, height: width === 390 ? 844 : 900 }, serviceWorkers: 'block' })
    const label = browser.browserType().name() + ' ' + width
    await page.route('**/*', route => route.request().url().startsWith(origin + '/') ? route.continue() : route.abort())
    if (process.argv[3] === 'drafts') {
      await page.addInitScript(course => {
        const draft = { id: 'example', ask: { words: 'Boolean circuits', who: 'me', length: 'ten-minutes' },
          ai: 'chatgpt', marks: {}, past: [], createdAt: Date.now(), changedAt: Date.now() }
        localStorage.setItem('syntax.create.drafts.v1', JSON.stringify([draft, { ...draft, id: 'ready', course }]))
      }, JSON.parse(readFileSync('courses/sample-boolean-circuits.syntax', 'utf8')))
    }
    await page.goto(origin)
    await page.waitForTimeout(2200)
    const times = await page.evaluate(async () => {
      const times = []
      let prev = 0
      for (let i = 0; i < 121; i++) {
        const now = await new Promise(requestAnimationFrame)
        if (prev) times.push(now - prev)
        prev = now
      }
      return times.sort((a,b) => a-b).map(Math.round)
    })
    const assets = await page.evaluate(() => performance.getEntriesByType('resource').map(r => new URL(r.name).pathname).filter(p => p.endsWith('.js')))
    const bytes = [...new Set(assets)].reduce((n,p) => n + gzipSync(readFileSync(process.argv[2] + p)).length,0)
    console.log('PERF', label, bytes, times[60], times[114], times.at(-1))
    if (process.argv[2] === '.baseline' || process.argv[3] === 'perf') { await page.close(); continue }
    page.on('dialog', d => d.accept())
    let report
    page.on('request', r => {
      if (r.url().endsWith('/api/reports') && r.method() === 'POST') report = r.postDataJSON()
    })
    const screens = process.argv[3] === 'drafts' ? ['create/courses','create/waiting/example','create/course/ready'] : routes
    for (const route of screens) {
      const start = await page.evaluate(() => Date.now())
      const tab = page.locator('a[href="#/' + route + '"]:visible').first()
      if (await tab.isVisible()) await tab.click({ timeout: 1500 }).catch(() => {})
      if (new URL(page.url()).hash !== '#/' + route) await page.evaluate(route => { location.hash = '/' + route }, route)
      await page.waitForTimeout(1100)
      if (process.argv[3] === 'drafts' && route !== 'create/courses') {
        await page.getByTestId(route.includes('waiting') ? 'create-waiting' : 'flow-root').waitFor()
      }
      const info = await page.evaluate(() => {
        const nodes = [...document.querySelectorAll('button,a,input,textarea,select,[role="button"],[role="tab"],h1,h2,h3,h4,h5,h6,p,label,li,span,main,canvas,img')]
        return { page: [...document.querySelectorAll('[data-testid^="page-"],[data-testid="site-frame-fullscreen"]')].map(n => n.dataset.testid),
          nodes: nodes.map(n => {
            const r = n.getBoundingClientRect()
            return [n.localName, Math.round(r.x),Math.round(r.y),Math.round(r.width),Math.round(r.height),
              n.closest('[class*="sx-"]')?.classList[0], n.scrollWidth, n.clientWidth,n.scrollHeight,n.clientHeight]
          }) }
      })
      await page.evaluate(() => window.dispatchEvent(new Event('syntax-report')))
      await page.waitForTimeout(250)
      const lines = report?.lines.filter(l => l.at >= start && !['debug','info','manual','page','click','scroll'].includes(l.kind)) ?? []
      const boxes = report?.frames.at(-1)?.boxes ?? []
      function find(id) {
        const box = boxes.find(b => b[0] === id)
        if (!box) return id
        return info.nodes.find(n => n[0] === id.split(':')[0] && n.slice(1,5).every((v,i) => v === box[i+1])) ?? box
      }
      console.log('SCREEN', label, route || 'home', info.page.join(','), JSON.stringify(lines.slice(-18).map(l => [l.kind,find(l.target),find(l.other),l.value])))
      await page.mouse.wheel(0, 550)
      await page.waitForTimeout(140)
      await page.mouse.wheel(0,-1000)
      await page.waitForTimeout(180)
      if (route === '' || route === 'library') {
        for (const selector of ['[data-testid="site-menu-trigger"]','[data-testid="profile-button"]','[data-testid="phone-search-trigger"]','.sx-search-input']) {
          const button = page.locator(selector + ':visible').first()
          if (!await button.isVisible()) continue
          await button.click({ timeout: 1200 }).catch(() => {})
          await page.waitForTimeout(400)
          await page.keyboard.press('Escape')
        }
      }
    }
    await page.close()
  }
}
