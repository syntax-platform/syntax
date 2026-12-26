// node scripts/look-scroll.mjs <name=build...>: a thousand things about what clears memory in a scroll of the Library, on GitHub's computers
import { createServer } from 'node:http'
import { readFileSync, existsSync, statSync } from 'node:fs'
import path from 'node:path'
import { chromium } from 'playwright-core'
const T = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' }
const serve = root => new Promise(done => { const s = createServer((q, r) => { const f = path.join(root, path.normalize(decodeURIComponent(new URL(q.url, 'http://l').pathname))); const file = existsSync(f) && statSync(f).isFile() ? f : path.join(root, 'index.html'); r.writeHead(200, { 'content-type': T[path.extname(file)] ?? 'application/octet-stream' }).end(readFileSync(file)) }); s.listen(0, '127.0.0.1', () => done(s)) })
const builds = await Promise.all(process.argv.slice(2).map(async a => { const [name, root] = a.split('='); return { name, server: await serve(root) } }))
const browser = await chromium.launch({ channel: 'chrome', args: ['--disable-audio-output'] })
const stop = setTimeout(() => { console.log('OUT OF TIME'); browser.close().finally(() => process.exit(2)) }, 900_000)
const isTask = e => /RunTask$/.test(e.name)
try {
  for (let round = 0; round < 8; round++) for (const { name, server } of round % 2 ? [...builds].reverse() : builds) {
    const c = await browser.newContext({ viewport: { width: 414, height: 714 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 }), page = await c.newPage(), cdp = await c.newCDPSession(page), wait = ms => page.waitForTimeout(ms)
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 6 })
    await cdp.send('Network.enable'); await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 40, downloadThroughput: 1_250_000, uploadThroughput: 625_000 })
    await page.addInitScript(() => { window.quiet = []; const real = window.requestIdleCallback.bind(window); window.requestIdleCallback = (run, o) => real(d => { const t = performance.now(); try { run(d) } finally { window.quiet.push([Math.round(t), Math.round(performance.now() - t)]) } }, o); new MutationObserver(() => { if (!window.madeAt && document.querySelector('.sx-kept-page[data-away] .sx-lesson')) window.madeAt = Math.round(performance.now()) }).observe(document, { childList: true, subtree: true }) })
    await browser.startTracing(page, { categories: ['toplevel', 'v8', 'cppgc', 'devtools.timeline', 'disabled-by-default-v8.gc', 'disabled-by-default-cppgc'] })
    const mark = what => page.evaluate(w => { performance.mark(w); console.timeStamp(w); return Math.round(performance.now()) }, what)
    await page.goto(`http://127.0.0.1:${server.address().port}/library`); await page.waitForFunction(() => !document.querySelector('#boot')); await wait(2500)
    const cleared = await mark('clear'); await cdp.send('HeapProfiler.collectGarbage'); await wait(500)
    const from = await mark('scroll')
    const swipe = yDistance => cdp.send('Input.synthesizeScrollGesture', { x: 207, y: 357, yDistance, speed: 1600, gestureSourceType: 'touch' }); await swipe(-900); await swipe(900)
    const to = await mark('scrolled')
    const ev = JSON.parse(await browser.stopTracing()).traceEvents
    const threads = ev.filter(e => e.name === 'thread_name' && e.args?.name === 'CrRendererMain').map(({ pid, tid }) => { const all = ev.filter(e => e.pid === pid && e.tid === tid); return { all, busy: all.filter(e => e.ph === 'X' && isTask(e)).reduce((s, e) => s + (e.dur ?? 0), 0) } }).sort((a, b) => b.busy - a.busy)
    const all = threads[0].all, at = all.find(e => e.name === 'TimeStamp' && /scroll$/.test(e.args?.data?.message ?? ''))?.ts ?? 0, rel = ts => Math.round((ts - at) / 1000) + from
    const gc = all.filter(e => e.ph === 'X' && (e.dur ?? 0) > 700 && (isTask(e) ? /^(v8\/src\/heap|third_party\/blink\/renderer\/platform\/heap)/.test(e.args?.src_file ?? '') : /^(MajorGC|MinorGC|V8\.GC|CppGC|BlinkGC)/.test(e.name))).sort((a, b) => a.ts - b.ts || b.dur - a.dur)
    const out = []; let until = 0
    for (const e of gc) { if (e.ts < until) { out.at(-1).inside.push(`${e.name.replace(/^.*?GC[._]?/, '')} ${(e.dur / 1000).toFixed(0)}`); continue } until = e.ts + e.dur; out.push({ line: `${rel(e.ts)} ${(e.dur / 1000).toFixed(1)}ms ${isTask(e) ? `${path.basename(e.args.src_file)}:${e.args.src_func}` : e.name}${e.args?.usedHeapSizeBefore ? ` ${(e.args.usedHeapSizeBefore / 1e6).toFixed(1)}>${(e.args.usedHeapSizeAfter / 1e6).toFixed(1)}MB ${e.args.type ?? ''}` : ''}`, t: rel(e.ts), inside: [] }) }
    const q = await page.evaluate(() => ({ made: window.madeAt ?? null, quiet: window.quiet }))
    console.log(`\n### ${name} round ${round}: cleared ${cleared}, scrolled ${from} to ${to}, lesson made ${q.made}, quiet moments ${q.quiet.map(([a, b]) => `${a}+${b}`).join(' ')}`)
    for (const { line, t, inside } of out) console.log(`${t >= from && t <= to ? ' >>' : '   '} ${line}${inside.length ? ` [${[...new Set(inside)].slice(0, 7).join(', ')}]` : ''}`)
    await c.close()
  }
} finally { clearTimeout(stop); await browser.close(); for (const { server } of builds) server.close() }
