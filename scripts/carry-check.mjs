#!/usr/bin/env node
// Proves in Chrome, Safari and Firefox that turning app.syntax1.one off loses nothing: node scripts/carry-check.mjs dist/app.
// A browser that used the app there, with the oldest saved copy that must open, an assignment and a drawn paper, follows an
// old link. It has to end at the same place on beta.syntax1.one with all of it, and any other site has to get none of it.
import { mkdtempSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { writeOffSite } from './app-site.mjs'
import { withBrowser } from './browser.mjs'
import { hostHere } from './hosted.mjs'

const files = process.argv[2] ?? 'dist/app'
const only = process.env.PLAY_ONLY
const [APP, BETA] = ['https://app.syntax1.one', 'https://beta.syntax1.one']
const PAPER = 'TLDRAW_DOCUMENT_v2syntax.paper.v1:made-course/l2/p1'
const saved = JSON.parse(readFileSync(new URL('../src/site/core/storage/savedByStable-0.2.1.json', import.meta.url), 'utf8'))
const off = mkdtempSync(join(tmpdir(), 'syntax-app-off-'))
writeOffSite(off)

/** In the page: saves the older copy, an assignment and a paper, as the app would have. */
async function save({ saved, PAPER }) {
  for (const [key, text] of Object.entries(saved)) localStorage.setItem(key, text)
  localStorage.setItem('TLDRAW_DB_NAME_INDEX_v2', JSON.stringify([PAPER]))
  const make = (name, version, build, fill) => new Promise((resolve, reject) => {
    const asked = indexedDB.open(name, version)
    asked.onupgradeneeded = () => build(asked.result)
    asked.onerror = () => reject(asked.error)
    asked.onsuccess = () => {
      const turn = asked.result.transaction([...asked.result.objectStoreNames], 'readwrite')
      fill(turn)
      turn.oncomplete = () => { asked.result.close(); resolve() }
      turn.onerror = () => reject(turn.error)
    }
  })
  await make('syntax.assignments.v1', 1, db => { for (const table of ['questions', 'pictures']) db.createObjectStore(table, { keyPath: 'id' }).createIndex('who', 'who') }, turn => {
    turn.objectStore('questions').put({ id: 'q1', who: 'person-1', name: 'Homework' })
    turn.objectStore('pictures').put({ id: 'i1', who: 'person-1', bytes: new Uint8Array([1, 2, 3]).buffer, type: 'image/png' })
  })
  await make(PAPER, 4, db => { for (const table of ['records', 'schema', 'assets']) db.createObjectStore(table) }, turn => {
    turn.objectStore('records').put({ id: 'shape:1', type: 'draw' }, 'shape:1')
    // Larger than one slice, as a photo in a drawing is, so the page has to go back for the rest.
    turn.objectStore('assets').put(new File([new Uint8Array(2_000_000).fill(7)], 'photo.png', { type: 'image/png' }), 'asset:1')
  })
}

/** In the page: what is saved at this address now. */
async function read(PAPER) {
  const rows = (name, table) => new Promise((resolve, reject) => {
    const asked = indexedDB.open(name)
    asked.onerror = () => reject(asked.error)
    asked.onsuccess = () => {
      if (!asked.result.objectStoreNames.contains(table)) return resolve([])
      const all = asked.result.transaction(table).objectStore(table).getAll()
      all.onsuccess = () => { asked.result.close(); resolve(all.result) }
    }
  })
  const pictures = await rows('syntax.assignments.v1', 'pictures')
  const [photo] = await rows(PAPER, 'assets')
  return {
    kept: Object.fromEntries(Object.keys(localStorage).map(key => [key, localStorage.getItem(key)])),
    questions: await rows('syntax.assignments.v1', 'questions'), picture: pictures[0] ? [...new Uint8Array(pictures[0].bytes)] : null, paper: await rows(PAPER, 'records'),
    photo: photo && [photo.name, photo.type, new Uint8Array(await photo.arrayBuffer()).filter(byte => byte === 7).length].join(' '),
  }
}

/** In a page of any site: frames app.syntax1.one, asks it for everything, and says what came back. */
const steal = APP => new Promise(resolve => {
  addEventListener('message', event => { if (event.origin === APP) resolve('an answer') })
  const frame = document.createElement('iframe')
  frame.src = APP
  frame.onload = () => { frame.contentWindow.postMessage('syntax:carry', '*'); setTimeout(() => resolve('nothing'), 1500) }
  document.body.append(frame)
})

const check = engine => withBrowser(engine, async context => {
  try {
    context.setDefaultTimeout(30_000)
    await hostHere(context, { [APP]: off, [BETA]: files })
    for (const url of [`${APP}/__empty`, 'https://other.syntax1.one/', 'https://evil.example/']) await context.route(url, route => route.fulfill({ contentType: 'text/html', body: '<!doctype html><title>x</title><body>' }))
    const page = await context.newPage()
    const expect = (what, right) => { if (!right) throw new Error(what) }
    await page.goto(`${APP}/__empty`)
    await page.evaluate(save, { saved, PAPER })

    for (const site of ['https://other.syntax1.one/', 'https://evil.example/']) {
      await page.goto(site)
      expect(`${site} got what was saved`, await page.evaluate(steal, APP) === 'nothing')
    }

    await page.goto(`${APP}/create?course=made%20course#top`, { waitUntil: 'commit' })
    await page.waitForFunction(origin => location.origin === origin && document.querySelector('#root')?.childElementCount > 0, BETA)
    expect(`an old link ended at ${page.url()}`, page.url().startsWith(`${BETA}/create?course=made%20course`) && !/carry|part/.test(page.url()))
    const here = await page.evaluate(read, PAPER)
    expect('the courses did not come', here.kept['syntax.site.extensions.v1']?.includes('made-course'))
    expect('the progress did not come', JSON.parse(here.kept['syntax.course.state.v1']).progress['made-course'].completedLessonIds[0] === 'l1')
    expect('the assignment did not come', here.questions[0]?.name === 'Homework' && String(here.picture) === '1,2,3')
    expect('the paper did not come', here.paper[0]?.id === 'shape:1' && here.photo === 'photo.png image/png 2000000' && here.kept.TLDRAW_DB_NAME_INDEX_v2.includes(PAPER))

    let again = ''
    page.on('request', request => { if (request.isNavigationRequest() && request.frame() === page.mainFrame() && request.url().startsWith(BETA)) again = request.url() })
    await page.goto(`${APP}/library`, { waitUntil: 'commit' })
    await page.waitForURL(url => url.origin === BETA)
    expect(`it is carried a second time (${again})`, again === `${BETA}/library`)
    await page.goto(`${APP}/__empty`)
    const left = await page.evaluate(read, PAPER)
    expect('something was taken away at app.syntax1.one', Object.entries(saved).every(([key, text]) => left.kept[key] === text) && left.questions.length === 1 && left.paper.length === 1 && !left.kept['syntax.parcel.v1'])
    console.log(`${engine}: everything came along once, to the same place, and no other site got any of it.`)
    return true
  } catch (error) {
    console.error(`${engine}: ${String(error).split('\n').slice(0, 4).join('\n  ')}`)
    return false
  }
}, { folder: true, serviceWorkers: 'block', minutes: 3 }).catch(error => {
  console.error(`${engine}: ${error.message}`)
  return false
})

let ok = true
for (const engine of ['chromium', 'webkit', 'firefox']) if (!only || only === engine) ok = (await check(engine)) && ok
process.exit(ok ? 0 : 1)
