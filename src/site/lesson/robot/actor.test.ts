import { aloud, type AloudSentence } from '@syntax-platform/course/aloud'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { actorOf, toldOf, type Actor, type Now } from './actor'
import { fallIn } from './flight'
import * as pointing from './pointing'
import { tellNote } from './told'

const page = { id: 'p', kind: 'text' as const, input: {} }
/** What was played, in order, and what holds the server's answer back. */
let played: string[], waits: Promise<void>, refuses: boolean
let now: Now, told: (string | undefined)[], speaking: boolean
let actor: Actor | undefined, life: { met: boolean; read: Set<string> }
let under: boolean | undefined, sheet: HTMLElement | null
let canvas: HTMLCanvasElement, press: HTMLButtonElement, lifted: HTMLDivElement

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'requestAnimationFrame', 'cancelAnimationFrame', 'performance'] })
  vi.stubEnv('VITE_SYNTAX_SERVER_URL', 'http://voice.test')
  ;[played, waits, refuses] = [[], Promise.resolve(), false]
  vi.stubGlobal('fetch', vi.fn(async (url: string, sent?: RequestInit) => {
    if (!sent?.body) return { ok: true, blob: async () => decodeURIComponent(url.split('/').at(-1)!) }
    await waits
    const { sentences } = JSON.parse(String(sent.body)) as { sentences: string[] }
    return { ok: true, json: async () => ({ recordings: sentences.map(said => ({ id: encodeURIComponent(said), words: [[0, 1]], mouth: '55' })), more: false }) }
  }))
  Object.assign(URL, { createObjectURL: (said: string) => `blob:${encodeURIComponent(said)}`, revokeObjectURL() {} })
  vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => {})
  vi.spyOn(HTMLMediaElement.prototype, 'play').mockImplementation(function (this: HTMLMediaElement) {
    if (refuses) return Promise.reject(new DOMException('', 'NotAllowedError'))
    player = this
    played.push(decodeURIComponent(this.src.replace('blob:', '')).replaceAll('\n', ' '))
    return Promise.resolve()
  })
  HTMLCanvasElement.prototype.getContext = (() => null) as never
  lifted = document.createElement('div'); press = document.createElement('button'); canvas = document.createElement('canvas')
  lifted.className = 'sx-robot'
  press.append(canvas); lifted.append(press); document.body.replaceChildren(lifted)
  Object.defineProperties(canvas, { clientWidth: { value: 300, configurable: true }, clientHeight: { value: 150 } })
  canvas.getBoundingClientRect = () => new DOMRect(40, 600, 300, 150)
  now = { courseId: 'c', page, turn: 'one', working: false, talks: true, pace: '1', sounds: false }
  ;[under, sheet] = [undefined, null]
  ;[told, speaking, life] = [[], false, { met: true, read: new Set() }]
})
afterEach(() => { actor?.end(); actor = undefined; vi.unstubAllEnvs(); vi.unstubAllGlobals(); vi.restoreAllMocks(); vi.useRealTimers(); document.body.replaceChildren() })

let player: HTMLMediaElement
const stands = () => (actor = actorOf({ canvas, press, lifted, sheet: () => sheet, life, now: () => now, onStands() {}, onSpeaking: on => { speaking = on === 'speaks' }, onTold: text => told.push(text), onUnder: is => { under = is }, onLoud() {} }))
const frames = (ms: number) => vi.advanceTimersByTimeAsync(ms)
/** The sentence it is at has been said, and the breath after it is over. */
const heard = async () => { player.dispatchEvent(new Event('ended')); await frames(1000) }
const touch = (on: Element) => on.dispatchEvent(new Event('pointerup', { bubbles: true }))

it('says each sentence after the one before, and then the page is read', async () => {
  stands().say([...aloud('The first one.'), ...aloud('The second one.')], 'page', 400)
  await frames(300)
  expect([played, speaking]).toEqual([[], false])
  await frames(200)
  expect([played, speaking]).toEqual([['The first one.'], true])
  await heard()
  expect(played).toEqual(['The first one.', 'The second one.'])
  expect(life.read.size).toBe(0)
  await heard()
  expect([speaking, [...life.read]]).toEqual([false, ['one']])
})

it('goes on with the note that stands open when the page is read, and a reply reads no page', async () => {
  const closes = tellNote('A note is open.', press)
  stands().say(aloud('A page with a note.'), 'page', 0)
  await frames(50); await heard()
  expect(played).toEqual(['A page with a note.', 'A note is open.'])
  life.read.clear()
  await heard()
  expect([speaking, life.read.size, played.length]).toEqual([false, 0, 2])
  closes()
})

it('says only the last thing it was given, also when the first is made later', async () => {
  let made = () => {}
  waits = new Promise(done => { made = done })
  stands().say(aloud('Asked for first.'), 'page', 0)
  await frames(50)
  actor!.say(aloud('Asked for last.'), 'reply', 0)
  made()
  await frames(500)
  expect(played).toEqual(['Asked for last.'])
})

it('stopped, it says nothing more: before it began, and between two sentences', async () => {
  stands().say(aloud('It never began.'), 'page', 400)
  await frames(200); actor!.stops(); await frames(2000)
  expect(played).toEqual([])
  actor!.say([...aloud('It began here.'), ...aloud('It stops here.')], 'page', 0)
  await frames(50)
  player.dispatchEvent(new Event('ended'))
  actor!.stops()
  await frames(3000)
  expect([played, speaking, life.read.size]).toEqual([['It began here.'], false, 0])
})

it('says nothing when it was muted while the sound was made', async () => {
  let made = () => {}
  waits = new Promise(done => { made = done })
  stands().say(aloud('Muted in the meantime.'), 'page', 0)
  await frames(50)
  now = { ...now, talks: false }
  made()
  await frames(1000)
  expect([played, speaking]).toEqual([[], false])
})

it('says nothing where it cannot be seen', async () => {
  Object.defineProperty(canvas, 'clientWidth', { value: 0 })
  stands().say(aloud('Nobody sees it.'), 'page', 0)
  await frames(1000)
  expect([played, speaking]).toEqual([[], false])
})

it('speaks once it has landed', async () => {
  life.met = false
  const coming = fallIn(null)
  stands().say(aloud('Said from the ground.'), 'page', 0)
  await frames(2000)
  expect([played, life.met]).toEqual([[], false])
  coming.goes()
  await frames(1500)
  expect([played, life.met]).toEqual([['Said from the ground.'], true])
})

it('holds its tongue in a hand, and goes on when it is back', async () => {
  stands().say(aloud('Picked up while it spoke.'), 'page', 0)
  await frames(50)
  const at = (kind: string) => Object.assign(new MouseEvent(kind, { clientX: 100, clientY: 650, bubbles: true }), { pointerId: 1 })
  press.dispatchEvent(at('pointerdown'))
  await frames(400)
  expect(HTMLMediaElement.prototype.pause).toHaveBeenCalled()
  expect(played.length).toBe(1)
  window.dispatchEvent(at('pointerup'))
  await frames(3000)
  expect([played.length, speaking]).toEqual([2, true])
})

it('refused by the browser, it begins with the first touch, unless that is on the robot itself', async () => {
  const sentences = [...aloud('The browser said no.'), ...aloud('Then it said yes.')]
  refuses = true
  stands().say(sentences, 'page', 0)
  await frames(50)
  expect([played, speaking]).toEqual([[], false])
  refuses = false
  touch(document.body)
  await frames(50)
  expect(played).toEqual(['The browser said no.'])
  touch(document.body)
  await frames(50)
  expect(played.length).toBe(1)

  refuses = true
  actor!.say(sentences, 'page', 0)
  await frames(50)
  refuses = false
  touch(press); touch(document.body)
  await frames(50)
  expect(played.length).toBe(1)
})

it('waits for no touch once it has gone', async () => {
  refuses = true
  stands().say(aloud('Gone before the touch.'), 'page', 0)
  await frames(50)
  actor!.end(); actor = undefined
  refuses = false
  touch(document.body)
  await frames(500)
  expect(played).toEqual([])
})

it('shows the words that are not on the page, a few at a time when there are many', async () => {
  const extra = (text: string, more?: Partial<AloudSentence>) => ({ ...aloud(text)[0]!, extra: true as const, ...more })
  const long = extra('Count the rides on the ticket first, and then take the price of one ride away from it.')
  expect(toldOf(aloud('It is on the page.')[0], 0)).toBeUndefined()
  expect(toldOf(extra('Count the rides.'), 2)).toBe('Count the rides.')
  expect(toldOf(extra('Three and four.', { board: '$3 + 4$' }), 0)).toBe('$3 + 4$')
  expect([toldOf(long, 0), toldOf(long, 17)]).toEqual(['Count the rides on the ticket', 'of one ride away from it.'])
  stands().say([extra('Only said aloud.')], 'page', 0)
  await frames(100)
  expect(told).toContain('Only said aloud.')
  await heard()
  expect(told.at(-1)).toBeUndefined()
})

it('shows no reply of a word or two, for the title beside it says that', async () => {
  const extra = (text: string) => ({ ...aloud(text)[0]!, extra: true as const })
  stands().say([extra("That's it now.")], 'reply', 0)
  await frames(100)
  expect([speaking, told.filter(Boolean)]).toEqual([true, []])
  actor!.say([extra('You worked it out yourself.')], 'reply', 0)
  await frames(100)
  expect(told).toContain('You worked it out yourself.')
})

it('points at what a reply names on the page, and takes no word of a reply for one of the page', async () => {
  Range.prototype.getClientRects = () => [] as unknown as DOMRectList
  Element.prototype.animate ??= () => ({ cancel() {}, finished: Promise.resolve() }) as unknown as Animation
  sheet = document.createElement('div')
  sheet.innerHTML = '<div class="sx-page-text"><p>Each ride costs the same.</p></div>'
  document.body.append(sheet)
  now = { ...now, page: { id: 'p', kind: 'text', input: { body: 'Each ride costs the same.' } } }
  const ink = () => document.querySelector('.sx-robot-ink'), reply = aloud('Each ride is not free.')
  const named = vi.spyOn(pointing, 'thingNamed')
  stands().say(reply, 'reply', 0)
  await frames(50)
  expect([played.length, ink()]).toEqual([1, null])
  actor!.say([...reply, { ...aloud('What does one cost?')[0]!, extra: true, point: 'Each ride' }], 'reply', 0)
  await frames(50)
  expect(ink()).toBeTruthy()
  expect(named.mock.results.map(({ value }) => value?.pen)).toEqual(['under'])
  await heard(); await heard()
  expect([speaking, ink()]).toEqual([false, null])
})

it('says whether the page goes on over its head, for a reply too', async () => {
  sheet = document.createElement('div')
  for (const [left, is] of [[500, false], [0, true]] as const) {
    sheet.getBoundingClientRect = () => new DOMRect(left, 0, 600, 500)
    stands().say(aloud('Where its words stand.'), 'reply', 0)
    await frames(50)
    expect(under).toBe(is)
    actor!.end()
  }
})

it('made to wait, it goes on with the same sentence, and a new page does not wait', async () => {
  stands().say([...aloud('Only half of it.'), ...aloud('And the rest.')], 'page', 0)
  await frames(50)
  actor!.pauses()
  expect(speaking).toBe(false)
  await frames(5000)
  expect(played).toEqual(['Only half of it.'])
  actor!.pauses()
  await frames(50)
  expect([played, speaking]).toEqual([['Only half of it.', 'Only half of it.'], true])
  await heard()
  actor!.pauses()
  actor!.say(aloud('Another page.'), 'page', 0)
  await frames(50)
  expect([played.at(-1), speaking]).toEqual(['Another page.', true])
})

it('waits between two sentences too', async () => {
  stands().say([...aloud('The first one.'), ...aloud('The second one.')], 'page', 0)
  await frames(50)
  player.dispatchEvent(new Event('ended'))
  actor!.pauses()
  await frames(5000)
  expect(played).toEqual(['The first one.'])
})

it('thrown while it waits, it still waits when it is back', async () => {
  stands().say(aloud('A sentence to hold.'), 'page', 0)
  await frames(50)
  actor!.pauses()
  press.dispatchEvent(Object.assign(new MouseEvent('pointerdown', { clientX: 100, clientY: 650, bubbles: true }), { pointerId: 1 }))
  await frames(400)
  window.dispatchEvent(Object.assign(new MouseEvent('pointerup', { clientX: 100, clientY: 650 }), { pointerId: 1 }))
  await frames(4000)
  expect([played, speaking]).toEqual([['A sentence to hold.'], false])
})
