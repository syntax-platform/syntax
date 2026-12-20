const { chromium } = require('/Users/irene/syntax/node_modules/playwright-core')
const fs = require('fs')
const [, , bundlePath, shot] = process.argv
;(async () => {
  const browser = await chromium.launch({ channel: 'chrome', headless: true })
  const page = await browser.newPage({ viewport: { width: 760, height: 680 } })
  const errors = []
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text().slice(0, 200)) })
  page.on('pageerror', e => errors.push('pageerror ' + String(e).slice(0, 200)))
  const html = `<!doctype html><html><body><script>window.BUNDLE=new TextDecoder().decode(Uint8Array.from(atob("${fs.readFileSync(bundlePath).toString("base64")}"),c=>c.charCodeAt(0)));window.SNAP=${fs.readFileSync(__dirname + '/snap.json', 'utf8')}</script><script>${fs.readFileSync(__dirname + '/host.js', 'utf8')}</script></body></html>`
  fs.writeFileSync(__dirname + '/page.html', html)
  await page.goto('file://' + __dirname + '/page.html')
  await page.waitForTimeout(3500)
  const frame = page.frames()[1]
  const text = frame ? (await frame.evaluate(() => document.body.innerText)).replace(/\s+/g, ' ').slice(0, 300) : 'no frame'
  console.log(JSON.stringify({ log: await page.evaluate(() => window.__log), text, errors: errors.slice(0, 5) }, null, 1))
  await page.screenshot({ path: shot })
  await browser.close()
})()
