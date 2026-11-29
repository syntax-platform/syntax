import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createEventLog, newSessionId } from '../../app/src/core/diagnostics/event-log.ts'
import { createJournal, decideStart } from '../../app/src/core/diagnostics/journal.ts'

function clock(start = Date.parse('2026-11-29T12:00:00.000Z')) {
  let t = start
  return { now: () => t, advance: ms => { t += ms } }
}

test('the event log fills every self-contained field and drops debug unless asked', () => {
  const c = clock()
  const log = createEventLog({ syntaxVersion: '0.1.0-test', session: 's_test01', now: c.now })
  assert.equal(log.emit({ level: 'debug', event: 'extension.activate.started' }), undefined)
  const event = log.emit({ level: 'info', event: 'extension.install.succeeded', extensionId: 'example.chem', durationMs: 12.6, data: { files: 3 } })
  assert.deepEqual(event, {
    id: 's_test01.1', time: '2026-11-29T12:00:00.000Z', level: 'info', event: 'extension.install.succeeded', source: 'syntax',
    syntaxVersion: '0.1.0-test', session: 's_test01', extensionId: 'example.chem', durationMs: 13, data: { files: 3 },
  })
  const debugLog = createEventLog({ syntaxVersion: 'x', session: 's_x', keepDebug: true, now: c.now })
  assert.ok(debugLog.emit({ level: 'debug', event: 'extension.activate.started' }))
  assert.match(newSessionId(() => 0.5), /^s_[0-9a-z]{6}$/)
})

test('repeats within 60 seconds fold into one event with a count', () => {
  const c = clock()
  const log = createEventLog({ syntaxVersion: 'x', session: 's_x', now: c.now })
  const input = { level: 'error', event: 'extension.render.failed', extensionId: 'example.chem', code: 'EXT_RENDER_THREW', cause: { name: 'TypeError', message: 'x is undefined' } }
  const first = log.emit(input)
  c.advance(30_000)
  const again = log.emit(input)
  assert.equal(again, first)
  assert.equal(first.count, 2)
  assert.equal(first.lastTime, '2026-11-29T12:00:30.000Z')
  c.advance(59_000)
  log.emit(input)
  assert.equal(first.count, 3, 'the window runs from the last repeat')
  c.advance(61_000)
  const fresh = log.emit(input)
  assert.notEqual(fresh, first)
  assert.equal(log.events().length, 2)
  assert.notEqual(log.emit({ ...input, cause: { name: 'TypeError', message: 'other' } }), fresh, 'a different cause is a different event')
})

test('extension lines are rate limited to 100 per 10 seconds, with one warning per window', () => {
  const c = clock()
  const log = createEventLog({ syntaxVersion: 'x', session: 's_x', now: c.now })
  let kept = 0
  for (let i = 0; i < 105; i++) if (log.emit({ level: 'info', event: 'extension.log', extensionId: 'example.chem', message: `line ${i}` })) kept++
  assert.equal(kept, 100)
  assert.ok(log.emit({ level: 'info', event: 'extension.log', extensionId: 'example.other', message: 'other extensions are not limited by this one' }))
  c.advance(10_000)
  log.emit({ level: 'info', event: 'extension.log', extensionId: 'example.chem', message: 'next window' })
  const warning = log.events().find(e => e.event === 'log.rate-limited')
  assert.equal(warning.code, 'EXT_LOG_RATE_LIMITED')
  assert.deepEqual(warning.data, { dropped: 5, limit: 100 })
  assert.equal(warning.source, 'syntax')
})

test('events are clipped and data keeps only scalars and short arrays', () => {
  const c = clock()
  const log = createEventLog({ syntaxVersion: 'x', session: 's_x', now: c.now, ringSize: 3 })
  const event = log.emit({
    level: 'warn', event: 'command.run.failed', code: 'EXT_START_SLOW', message: 'm'.repeat(300),
    cause: { name: 'Error', message: 'c'.repeat(800), stack: Array.from({ length: 50 }, (_, i) => `at f${i}`).join('\n') },
    data: { ok: true, n: 1, nothing: null, list: ['a', 1], nested: { secret: 'answer' }, long: 'x'.repeat(500) },
  })
  assert.equal(event.message.length, 200)
  assert.equal(event.cause.message.length, 500)
  assert.equal(event.cause.stack.split('\n').length, 31)
  assert.deepEqual(Object.keys(event.data), ['ok', 'n', 'nothing', 'list', 'long'])
  assert.equal(event.data.long.length, 200)
  for (let i = 0; i < 5; i++) {
    c.advance(61_000)
    log.emit({ level: 'info', event: 'lesson.completed', data: { i } })
  }
  assert.equal(log.events().length, 3, 'the ring keeps the newest events')
})

test('a listener that throws never breaks logging', () => {
  const log = createEventLog({ syntaxVersion: 'x', session: 's_x', now: clock().now })
  const seen = []
  log.subscribe(() => { throw new Error('broken listener') })
  log.subscribe(event => seen.push(event.event))
  log.emit({ level: 'info', event: 'app.started' })
  assert.deepEqual(seen, ['app.started'])
})

function memoryStorage(initial = {}) {
  const map = new Map(Object.entries(initial))
  return {
    map,
    get length() { return map.size },
    key: i => [...map.keys()][i] ?? null,
    getItem: k => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => { map.set(k, String(v)) },
    removeItem: k => { map.delete(k) },
  }
}

const KEY = 'syntax-dev-syntax.boot.v1:'
const entry = (id, startedAt, rest = {}) => ({ v: 1, id, startedAt, syntaxVersion: 'x', mode: 'normal', phase: 'closed', hidden: false, ...rest })

test('the journal writes only its own key, reads others newest first, and prunes to 10', () => {
  const others = Object.fromEntries(Array.from({ length: 12 }, (_, i) => [`${KEY}s_old${i}`, JSON.stringify(entry(`s_old${i}`, 1000 + i))]))
  const storage = memoryStorage({ ...others, [`${KEY}s_broken`]: '{not json', 'syntax.boot.v1:s_stable': JSON.stringify(entry('s_stable', 9999)) })
  const c = clock(5000)
  const journal = createJournal({ storage, prefix: 'syntax-dev-', session: 's_mine', syntaxVersion: 'x', now: c.now })
  journal.begin('normal')
  assert.equal(JSON.parse(storage.getItem(`${KEY}s_mine`)).phase, 'booting')
  assert.ok(!storage.map.has(`${KEY}s_broken`), 'a corrupt entry is removed')
  assert.ok(storage.map.has('syntax.boot.v1:s_stable'), 'another channel is never touched')
  const previous = journal.previous()
  assert.equal(previous.length, 10)
  assert.equal(previous[0].id, 's_old11')
  assert.ok(previous.every(s => s.id !== 's_mine'))
  journal.step({ kind: 'activate', extensionId: 'example.chem', version: '1.0.0', buildHash: 'h1' }, () => {
    assert.equal(JSON.parse(storage.getItem(`${KEY}s_mine`)).step.extensionId, 'example.chem', 'the step is on disk while it runs')
  })
  assert.equal(JSON.parse(storage.getItem(`${KEY}s_mine`)).step, undefined, 'and cleared after')
  assert.throws(() => journal.step({ kind: 'command', extensionId: 'example.chem', version: '1', buildHash: 'h1' }, () => { throw new Error('boom') }), /boom/)
  assert.equal(journal.current.step, undefined, 'cleared even when the step throws')
  journal.phase('ready')
  assert.equal(JSON.parse(storage.getItem(`${KEY}s_mine`)).phase, 'ready')
})

test('a journal whose storage fails keeps working in memory', () => {
  const storage = memoryStorage()
  storage.setItem = () => { throw new Error('QuotaExceededError') }
  const journal = createJournal({ storage, prefix: '', session: 's_mine', syntaxVersion: 'x' })
  journal.begin('normal')
  assert.equal(journal.durable, false)
  journal.phase('ready')
  assert.equal(journal.current.phase, 'ready')
  assert.equal(createJournal({ storage: null, prefix: '', session: 's_y', syntaxVersion: 'x' }).durable, false)
})

const url = new URL('https://syntax-platform.github.io/syntax-dev/#/library')
const step = { kind: 'activate', extensionId: 'example.chem', version: '1.0.0', buildHash: 'h1', at: 1 }

test('start decision: healthy, other open tabs, hidden deaths', () => {
  assert.deepEqual(decideStart({ url, previous: [entry('s_a', 2), entry('s_b', 1)], heldLocks: new Set() }).mode, 'normal')
  const openTab = decideStart({ url, previous: [entry('s_a', 2, { phase: 'ready' })], heldLocks: new Set(['s_a']) })
  assert.equal(openTab.reason, 'healthy', 'an unfinished session whose lock is held is another open tab')
  const hidden = decideStart({ url, previous: [entry('s_a', 2, { phase: 'booting', hidden: true, step })], heldLocks: new Set() })
  assert.deepEqual([hidden.reason, hidden.turnOff.length, hidden.ignoredHidden], ['healthy', 0, ['s_a']])
})

test('start decision: a death during a step turns that extension off', () => {
  const d = decideStart({ url, previous: [entry('s_a', 2, { phase: 'booting', step })], heldLocks: new Set() })
  assert.equal(d.mode, 'normal')
  assert.equal(d.reason, 'attributed')
  assert.deepEqual(d.turnOff.map(t => [t.extensionId, t.buildHash, t.sessionId]), [['example.chem', 'h1', 's_a']])
  assert.equal(d.failedStarts, 0, 'the turn-off is the fix, so it is not a failed start')
})

test('start decision: two unattributed failed starts in a row enter Safe Mode', () => {
  const one = decideStart({ url, previous: [entry('s_b', 3, { phase: 'booting' }), entry('s_a', 2)], heldLocks: new Set() })
  assert.deepEqual([one.mode, one.failedStarts], ['normal', 1])
  const two = decideStart({ url, previous: [entry('s_c', 4, { phase: 'ready' }), entry('s_b', 3, { phase: 'booting' })], heldLocks: new Set() })
  assert.deepEqual([two.mode, two.reason, two.failedStarts], ['safe', 'unattributed', 2])
  const reset = decideStart({ url, previous: [entry('s_c', 4, { phase: 'booting' }), entry('s_b', 3, { mode: 'safe', exitSafeMode: true }), entry('s_a', 2, { phase: 'booting' })], heldLocks: new Set() })
  assert.equal(reset.failedStarts, 1, 'leaving Safe Mode resets the count')
  const afterTurnOff = decideStart({ url, previous: [entry('s_c', 4, { phase: 'booting', step, turnedOff: ['example.other'] }), entry('s_b', 3, { phase: 'booting' })], heldLocks: new Set() })
  assert.equal(afterTurnOff.failedStarts, 2, 'a start that died again after a turn-off still counts')
})

test('start decision: crashes after stable, Safe Mode failing, manual Safe Mode, no Web Locks', () => {
  const crash = decideStart({ url, previous: [entry('s_a', 2, { phase: 'stable', screen: { extensionId: 'example.chem', route: '/x/example.chem/:screen' } })], heldLocks: new Set() })
  assert.deepEqual(crash.sessionCrashes, [{ sessionId: 's_a', extensionId: 'example.chem', route: '/x/example.chem/:screen' }])
  assert.equal(crash.failedStarts, 0)
  const safeFailed = decideStart({ url, previous: [entry('s_a', 2, { mode: 'safe', phase: 'booting' })], heldLocks: new Set() })
  assert.deepEqual([safeFailed.mode, safeFailed.reason], ['recovery', 'safe-mode-failed'])
  for (const manual of ['https://x.test/?safeMode=1', 'https://x.test/?safe', 'https://x.test/#/recovery']) {
    assert.equal(decideStart({ url: new URL(manual), previous: [], heldLocks: new Set() }).mode, 'safe', manual)
  }
  const noLocks = decideStart({ url, previous: [entry('s_a', 2, { phase: 'booting', step })], heldLocks: new Set(['s_a']), locksAvailable: false })
  assert.equal(noLocks.turnOff.length, 1, 'without Web Locks an unfinished session counts as dead')
})
