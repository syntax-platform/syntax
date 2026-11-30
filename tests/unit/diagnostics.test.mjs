import assert from 'node:assert/strict'
import { test } from 'node:test'
import { causeOf, createEventLog, newSessionId, stripUrlDetails } from '../../app/src/core/diagnostics/event-log.ts'
import { createJournal, decideStart, wantsSafeMode } from '../../app/src/core/diagnostics/journal.ts'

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
  assert.equal(log.emit(input), first)
  assert.equal(first.count, 2)
  assert.equal(first.lastTime, '2026-11-29T12:00:30.000Z')
  c.advance(59_000)
  log.emit(input)
  assert.equal(first.count, 3, 'the window runs from the last repeat')
  c.advance(61_000)
  const fresh = log.emit(input)
  assert.notEqual(fresh, first)
  assert.notEqual(log.emit({ ...input, cause: { name: 'TypeError', message: 'other' } }), fresh, 'a different cause is a different event')
})

test('extension lines fold only with the same level and message', () => {
  const log = createEventLog({ syntaxVersion: 'x', session: 's_x', keepDebug: true, now: clock().now })
  const debug = log.emit({ level: 'debug', event: 'extension.log', extensionId: 'example.chem', message: 'loading' })
  const error = log.emit({ level: 'error', event: 'extension.log', extensionId: 'example.chem', message: 'save failed' })
  assert.notEqual(error, debug, 'a different line is never hidden inside an earlier one')
  assert.notEqual(log.emit({ level: 'error', event: 'extension.log', extensionId: 'example.chem', message: 'other failure' }), error)
  assert.equal(log.emit({ level: 'error', event: 'extension.log', extensionId: 'example.chem', message: 'save failed' }), error)
})

test('an event evicted from the ring no longer absorbs repeats', () => {
  const c = clock()
  const log = createEventLog({ syntaxVersion: 'x', session: 's_x', now: c.now, ringSize: 2 })
  const first = log.emit({ level: 'info', event: 'lesson.completed' })
  log.emit({ level: 'info', event: 'extension.install.succeeded' })
  log.emit({ level: 'info', event: 'extension.uninstall.succeeded' })
  assert.ok(!log.events().includes(first))
  const again = log.emit({ level: 'info', event: 'lesson.completed' })
  assert.notEqual(again, first)
  assert.ok(log.events().includes(again))
})

test('extension lines are rate limited to 100 per 10 seconds, warning at the first dropped line', () => {
  const c = clock()
  const log = createEventLog({ syntaxVersion: 'x', session: 's_x', now: c.now })
  let kept = 0
  for (let i = 0; i < 105; i++) if (log.emit({ level: 'info', event: 'extension.log', extensionId: 'example.chem', message: `line ${i}` })) kept++
  assert.equal(kept, 100)
  const warnings = log.events().filter(e => e.event === 'log.rate-limited')
  assert.equal(warnings.length, 1, 'one warning, written without waiting for a later window')
  assert.equal(warnings[0].code, 'EXT_LOG_RATE_LIMITED')
  assert.deepEqual(warnings[0].data, { limit: 100, windowMs: 10_000 })
  assert.ok(log.emit({ level: 'info', event: 'extension.log', extensionId: 'example.other', message: 'other extensions are not limited by this one' }))
  c.advance(10_000)
  assert.ok(log.emit({ level: 'info', event: 'extension.log', extensionId: 'example.chem', message: 'next window' }))
})

test('learner data cannot reach an event: thrown values, URLs, nested data', () => {
  const thrown = causeOf({ answer: 'x = 4', url: 'https://x.test/?token=secret' })
  assert.deepEqual(thrown, { name: 'NonError', message: 'A object value was thrown instead of an Error.' })
  const circular = {}
  circular.self = circular
  assert.equal(causeOf(circular).name, 'NonError', 'never throws on circular values')
  assert.equal(causeOf(10n).message, 'A bigint value was thrown instead of an Error.')
  assert.equal(causeOf('the answer is 42').message, 'A string value was thrown instead of an Error.')
  assert.equal(stripUrlDetails('see https://x.test/a.js?token=abc#frag now'), 'see https://x.test/a.js now')
  const log = createEventLog({ syntaxVersion: 'x', session: 's_x', now: clock().now })
  const event = log.emit({
    level: 'error', event: 'app.error.found', code: 'APP_UNCAUGHT_ERROR',
    cause: { name: 'TypeError', message: 'failed at https://x.test/p?answer=4', stack: 'TypeError\n    at blob:https://x.test/abc?x=1:1:2' },
    data: { list: ['ok', 3, { nested: 'answer' }, ['deep'], Infinity], route: 'https://x.test/lesson?answer=4' },
  })
  assert.equal(event.cause.message, 'failed at https://x.test/p')
  assert.ok(!event.cause.stack.includes('?x=1'))
  assert.deepEqual(event.data, { list: ['ok', 3], route: 'https://x.test/lesson' })
})

test('events are clipped and the ring keeps the newest', () => {
  const c = clock()
  const log = createEventLog({ syntaxVersion: 'x', session: 's_x', now: c.now, ringSize: 3 })
  const event = log.emit({
    level: 'warn', event: 'command.run.failed', code: 'EXT_START_SLOW', message: 'm'.repeat(300),
    cause: { name: 'Error', message: 'c'.repeat(800), stack: Array.from({ length: 50 }, (_, i) => `at f${i}`).join('\n') },
    data: { ok: true, n: 1, nothing: null, nested: { secret: 'answer' }, long: 'x'.repeat(500) },
  })
  assert.equal(event.message.length, 200)
  assert.equal(event.cause.message.length, 500)
  assert.equal(event.cause.stack.split('\n').length, 31)
  assert.deepEqual(Object.keys(event.data), ['ok', 'n', 'nothing', 'long'])
  for (let i = 0; i < 5; i++) {
    c.advance(61_000)
    log.emit({ level: 'info', event: 'lesson.completed', data: { i } })
  }
  assert.equal(log.events().length, 3)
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
const entry = (id, startedAt, rest = {}) => ({ v: 1, id, startedAt, syntaxVersion: 'x', mode: 'normal', phase: 'closed', hidden: false, guarded: true, ...rest })
const store = entries => memoryStorage(Object.fromEntries(entries.map(e => [`${KEY}${e.id}`, JSON.stringify(e)])))
const guardedBegin = journal => journal.begin('normal', { guarded: true, hidden: false })

test('the journal writes nothing before begin, then only its own key', () => {
  const storage = memoryStorage()
  const journal = createJournal({ storage, prefix: 'syntax-dev-', session: 's_mine', syntaxVersion: 'x' })
  journal.hidden(true)
  journal.phase('closed')
  assert.equal(storage.map.size, 0, 'lifecycle events before begin publish nothing')
  journal.begin('normal', { guarded: false, hidden: true })
  const written = JSON.parse(storage.getItem(`${KEY}s_mine`))
  assert.deepEqual([written.phase, written.guarded, written.hidden], ['booting', false, true])
})

test('the journal ignores invalid records without editing other sessions', () => {
  const now = Date.parse('2026-11-29T12:00:00Z')
  const finished = Array.from({ length: 12 }, (_, i) => entry(`s_old${i}`, now - 100_000 + i))
  const live = entry('s_live', now - 200_000, { phase: 'ready' })
  const storage = store([...finished, live])
  storage.setItem(`${KEY}s_bad1`, '{not json')
  storage.setItem(`${KEY}s_bad2`, JSON.stringify(entry('s_bad2', now, { phase: 'exploded' })))
  storage.setItem(`${KEY}s_bad3`, JSON.stringify(entry('s_other', now)))
  storage.setItem(`${KEY}s_bad4`, JSON.stringify(entry('s_bad4', now, { step: { kind: 'dance', extensionId: 'a.b', buildHash: 'h' } })))
  storage.setItem('syntax.boot.v1:s_stable', JSON.stringify(entry('s_stable', now)))
  const journal = createJournal({ storage, prefix: 'syntax-dev-', session: 's_mine', syntaxVersion: 'x', now: () => now })
  guardedBegin(journal)
  storage.setItem(`${KEY}s_bad5`, JSON.stringify(entry('s_bad5', now, { handledSessions: [23] })))
  for (const bad of ['s_bad1', 's_bad2', 's_bad3', 's_bad4', 's_bad5']) {
    assert.ok(storage.map.has(`${KEY}${bad}`))
    assert.ok(!journal.previous().some(session => session.id === bad))
  }
  assert.ok(storage.map.has('syntax.boot.v1:s_stable'), 'another channel is never touched')
  assert.ok(storage.map.has(`${KEY}s_live`), 'a record that has not closed is never pruned, even when old')
  const previous = journal.previous()
  assert.equal(previous.filter(s => s.phase === 'closed').length, 12)
  assert.equal(previous[0].id, 's_old11')
})

test('journal steps are on disk while they run and cleared after, even when they throw', () => {
  const storage = memoryStorage()
  const journal = createJournal({ storage, prefix: 'syntax-dev-', session: 's_mine', syntaxVersion: 'x' })
  guardedBegin(journal)
  journal.step({ kind: 'activate', extensionId: 'example.chem', version: '1.0.0', buildHash: 'h1' }, () => {
    assert.equal(JSON.parse(storage.getItem(`${KEY}s_mine`)).step.extensionId, 'example.chem')
  })
  assert.equal(JSON.parse(storage.getItem(`${KEY}s_mine`)).step, undefined)
  assert.throws(() => journal.step({ kind: 'command', extensionId: 'example.chem', version: '1', buildHash: 'h1' }, () => { throw new Error('boom') }), /boom/)
  assert.equal(journal.current.step, undefined)
})

test('a journal whose storage fails keeps working in memory and removes its stale record', () => {
  const storage = memoryStorage()
  const journal = createJournal({ storage, prefix: '', session: 's_mine', syntaxVersion: 'x' })
  guardedBegin(journal)
  assert.ok(storage.map.has('syntax.boot.v1:s_mine'))
  storage.setItem = () => { throw new Error('QuotaExceededError') }
  journal.phase('ready')
  assert.equal(journal.durable, false)
  assert.ok(!storage.map.has('syntax.boot.v1:s_mine'), 'the older booting record would mislead the next start')
  assert.equal(journal.current.phase, 'ready')
})

const url = new URL('https://syntax-platform.github.io/syntax-dev/#/library')
const step = { kind: 'activate', extensionId: 'example.chem', version: '1.0.0', buildHash: 'h1', at: 1 }
const decide = (previous, extra = {}) => decideStart({ url, previous, heldLocks: new Set(), ...extra })

test('Safe Mode URLs follow the runtime rule', () => {
  for (const yes of ['https://x.test/?safeMode=1', 'https://x.test/?safeMode=true', 'https://x.test/?safe', 'https://x.test/#/library?safeMode=1', 'https://x.test/#/recovery']) {
    assert.equal(wantsSafeMode(new URL(yes)), true, yes)
  }
  for (const no of ['https://x.test/?safeMode=0', 'https://x.test/?safeMode=false', 'https://x.test/#/library', 'https://x.test/?safe=0']) {
    assert.equal(wantsSafeMode(new URL(no)), false, no)
  }
})

test('start decision: healthy, open tabs, hidden deaths, unguarded records', () => {
  assert.equal(decide([entry('s_a', 2), entry('s_b', 1)]).reason, 'healthy')
  assert.equal(decide([entry('s_a', 2, { phase: 'ready' })], { heldLocks: new Set(['s_a']) }).reason, 'healthy')
  const hidden = decide([entry('s_a', 2, { phase: 'booting', hidden: true, step })])
  assert.deepEqual([hidden.reason, hidden.turnOff.length, hidden.ignoredHidden], ['healthy', 0, ['s_a']])
  const unguarded = decide([entry('s_b', 3, { phase: 'ready', guarded: false }), entry('s_a', 2, { phase: 'ready', guarded: false })])
  assert.deepEqual([unguarded.mode, unguarded.failedStarts], ['normal', 0], 'a record written without its lock never drives a decision')
  const unknown = decide([entry('s_b', 3, { phase: 'ready' }), entry('s_a', 2, { phase: 'ready' })], { locks: 'unknown' })
  assert.deepEqual([unknown.mode, unknown.failedStarts], ['normal', 0], 'a lock timeout or query failure is not proof of death')
  const missing = decide([entry('s_a', 2, { phase: 'booting', step })], { heldLocks: new Set(['s_a']), locks: 'missing' })
  assert.equal(missing.turnOff.length, 1, 'without Web Locks at all, an unfinished session counts as dead')
})

test('start decision: a death during a step turns that extension off', () => {
  const d = decide([entry('s_a', 2, { phase: 'booting', step })])
  assert.deepEqual([d.mode, d.reason, d.failedStarts], ['normal', 'attributed', 0])
  assert.deepEqual(d.turnOff.map(t => [t.extensionId, t.buildHash, t.sessionId]), [['example.chem', 'h1', 's_a']])
})

test('start decision: failed-start streaks', () => {
  assert.deepEqual(decide([entry('s_b', 3, { phase: 'booting' }), entry('s_a', 2)]).failedStarts, 1)
  const two = decide([entry('s_c', 4, { phase: 'ready' }), entry('s_b', 3, { phase: 'booting' })])
  assert.deepEqual([two.mode, two.reason, two.failedStarts], ['safe', 'unattributed', 2])
  const reset = decide([entry('s_c', 4, { phase: 'booting' }), entry('s_b', 3, { mode: 'safe', exitSafeMode: true }), entry('s_a', 2, { phase: 'booting' })])
  assert.equal(reset.failedStarts, 1, 'leaving Safe Mode ends the streak')
  const turnedOffThenDied = decide([entry('s_b', 3, { phase: 'booting', turnedOff: ['example.chem'] }), entry('s_a', 2, { phase: 'booting', step })])
  assert.deepEqual([turnedOffThenDied.failedStarts, turnedOffThenDied.mode], [2, 'safe'], 'spec 08 row 35: turning the culprit off did not help')
  const turnedOffOther = decide([entry('s_b', 3, { phase: 'booting', turnedOff: ['example.other'] }), entry('s_a', 2, { phase: 'booting', step })])
  assert.equal(turnedOffOther.failedStarts, 1, 'a turn-off of a different extension does not link the deaths')
  const throughLiveTab = decide([entry('s_c', 4, { phase: 'booting' }), entry('s_live', 3, { phase: 'ready' }), entry('s_hidden', 3, { phase: 'ready', hidden: true }), entry('s_a', 2, { phase: 'booting' })], { heldLocks: new Set(['s_live']) })
  assert.equal(throughLiveTab.failedStarts, 2, 'a live tab or a hidden discard does not break a streak')
})

test('start decision: crashes after stable, Safe Mode failing, manual Safe Mode', () => {
  const crash = decide([entry('s_a', 2, { phase: 'stable', screen: { extensionId: 'example.chem', route: '/x/example.chem/:screen' } })])
  assert.deepEqual(crash.sessionCrashes, [{ sessionId: 's_a', extensionId: 'example.chem', route: '/x/example.chem/:screen' }])
  assert.equal(crash.failedStarts, 0)
  assert.deepEqual(Object.values(decide([entry('s_a', 2, { mode: 'safe', phase: 'booting' })])).slice(0, 2), ['recovery', 'safe-mode-failed'])
  const later = decide([entry('s_b', 3), entry('s_a', 2, { mode: 'safe', phase: 'booting' })])
  assert.equal(later.mode, 'normal', 'a healthy start after a failed Safe Mode start clears recovery')
  assert.equal(decideStart({ url: new URL('https://x.test/?safeMode=1'), previous: [], heldLocks: new Set() }).mode, 'safe')
  assert.equal(decideStart({ url: new URL('https://x.test/?safeMode=1'), previous: [], heldLocks: new Set(), locks: 'unknown' }).mode, 'safe')
})

test('ending a nested journal step restores the outer step', () => {
  const journal = createJournal({ storage: memoryStorage(), prefix: '', session: 's_mine', syntaxVersion: 'x' })
  guardedBegin(journal)
  journal.step(step, () => {
    journal.step({ ...step, kind: 'command' }, () => assert.equal(journal.current.step.kind, 'command'))
    assert.equal(journal.current.step?.kind, 'activate')
  })
  assert.equal(journal.current.step, undefined)
})

test('handled crash evidence suppresses a second turn off and still counts failed starts', () => {
  const dead = entry('s_dead', 1, { phase: 'booting', step })
  const handled = entry('s_handled', 2, { phase: 'booting', turnedOff: [step.extensionId], handledSessions: [dead.id] })
  const result = decide([handled, dead])
  assert.deepEqual([result.turnOff, result.failedStarts, result.mode], [[], 2, 'safe'])
})
