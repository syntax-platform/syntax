/**
 * Runs a learner's program and its tests. It is plain JavaScript in a string because it is handed to a place that
 * shares nothing with this file: a worker in a sealed frame on the page, and QuickJS when a course is worked out.
 * Both run this same text, so a test means the same thing to the author and to the learner.
 *
 * It is an expression: `async (job, emit) => RawRun`. Each test gets the program fresh, so one cannot spoil the next.
 */
export const HARNESS = String.raw`(async function (job, emit) {
  'use strict'
  var MAX_LINES = 200, MAX_TEXT = 2000
  var sink = null

  function show(value, depth, seen) {
    depth = depth || 0
    seen = seen || []
    if (typeof value === 'string') return JSON.stringify(value)
    if (typeof value === 'function') return value.name ? 'function ' + value.name : 'a function'
    if (typeof value === 'bigint') return value + 'n'
    if (typeof value === 'symbol') return String(value)
    if (value === null || typeof value !== 'object') return Object.is(value, -0) ? '0' : String(value)
    if (seen.indexOf(value) >= 0) return '(itself)'
    var inside = seen.concat([value])
    if (value instanceof Error) return value.name + ': ' + value.message
    if (value instanceof Date) return String(value)
    if (depth > 3) return Array.isArray(value) ? '[...]' : '{...}'
    var each = function (item) { return show(item, depth + 1, inside) }
    var cut = function (list) { return list.length > 40 ? list.slice(0, 40).concat(['...']) : list }
    if (Array.isArray(value)) return '[' + cut(Array.from(value, each)).join(', ') + ']'
    if (value instanceof Set) return 'Set {' + cut(Array.from(value, each)).join(', ') + '}'
    if (value instanceof Map) return 'Map {' + cut(Array.from(value, function (pair) { return each(pair[0]) + ' => ' + each(pair[1]) })).join(', ') + '}'
    var fields = Object.keys(value).map(function (key) { return (/^[A-Za-z_$][\w$]*$/.test(key) ? key : JSON.stringify(key)) + ': ' + each(value[key]) })
    return fields.length ? '{ ' + cut(fields).join(', ') + ' }' : '{}'
  }

  function same(got, want) {
    if (typeof got === 'number' && typeof want === 'number') {
      return got === want || Math.abs(got - want) <= 1e-9 * Math.max(1, Math.abs(got), Math.abs(want))
    }
    if (got === null || want === null || typeof got !== 'object' || typeof want !== 'object') return got === want
    if (Array.isArray(got) !== Array.isArray(want)) return false
    var a = Object.keys(got), b = Object.keys(want)
    return a.length === b.length && b.every(function (key) { return Object.prototype.hasOwnProperty.call(got, key) && same(got[key], want[key]) })
  }

  function print() {
    if (!sink) return
    var words = Array.prototype.map.call(arguments, function (value) { return typeof value === 'string' ? value : show(value) }).join(' ')
    var lines = words.slice(0, MAX_TEXT).split('\n')
    for (var i = 0; i < lines.length; i++) {
      if (sink.lines.length >= MAX_LINES) { sink.more = true; return }
      sink.lines.push(lines[i])
      if (sink.live) emit({ line: lines[i] })
    }
  }
  var learnerConsole = Object.freeze({ log: print, info: print, warn: print, error: print, debug: print, table: print })

  function build(source, run) {
    return new Function('console', "'use strict'; " + source + '\n;return ' + (run ? '() => (' + run + '\n)' : 'null') + '\n//# sourceURL=lesson.js')
  }
  // The same program with other values in it. The line stays the line it was, so a mistake is still found on it.
  function given(source, when) {
    var lines = source.split('\n')
    Object.keys(when || {}).forEach(function (name) {
      for (var i = 0; i < lines.length; i++) {
        var made = /^(\s*(?:let|const|var)\s+([\w$]+)\s*=\s*)/.exec(lines[i])
        if (made && made[2] === name) { lines[i] = made[1] + JSON.stringify(when[name]) + ';'; return }
      }
    })
    return lines.join('\n')
  }
  function rawLine(error) {
    var stack = String((error && error.stack) || '')
    var match = /(?:lesson\.js|<input>|<anonymous>|anonymous)[^\d\n]{0,3}:(\d+)/.exec(stack)
    return match ? Number(match[1]) : 0
  }
  // Each engine counts the wrapper's own lines differently, so ask it once with an error whose line is known.
  var before = 0
  try { build('throw new Error("line")', null)() } catch (error) { before = Math.max(0, rawLine(error) - 1) }
  var count = job.source.split('\n').length

  function stop(error) {
    var line = rawLine(error) - before
    return {
      name: String((error && error.name) || 'Error'),
      message: String(error && error.message !== undefined ? error.message : error).slice(0, 300),
      line: line >= 1 && line <= count ? line : null,
    }
  }
  async function settle() { for (var i = 0; i < 20; i++) await null }
  function text(lines) { return lines.join('\n').split('\n').map(function (line) { return line.replace(/\s+$/, '') }).join('\n').replace(/\n+$/, '') }

  var main = { lines: [], more: false, live: true }
  var out = { printed: main.lines, more: false, stopped: null, tests: [] }
  sink = main
  try { build(job.source, null)(learnerConsole); await settle() } catch (error) { out.stopped = stop(error) }
  out.more = main.more
  sink = null
  if (out.stopped) return out

  for (var i = 0; i < job.tests.length; i++) {
    var test = job.tests[i]
    var has = function (key) { return Object.prototype.hasOwnProperty.call(test, key) && test[key] !== undefined }
    var result = { ok: true, got: null, type: null, wanted: has('gives') ? show(test.gives) : null, printed: null, stopped: null }
    var heard = { lines: main.lines }
    try {
      var source = given(job.source, test.when)
      if (!test.run && test.when) {
        heard = sink = { lines: [], more: false, live: false }
        build(source, null)(learnerConsole)
        await settle()
      }
      if (test.run) {
        var call = build(source, test.run)(learnerConsole)
        heard = sink = { lines: [], more: false, live: false }
        var value = await call()
        await settle()
        result.got = show(value).slice(0, 400)
        result.type = value === null ? 'null' : Array.isArray(value) ? 'array' : typeof value
        if (has('gives') && !same(value, test.gives)) result.ok = false
      }
    } catch (error) {
      result.ok = false
      result.stopped = stop(error)
    }
    sink = null
    if (has('prints')) {
      result.printed = text(heard.lines).slice(0, 1000)
      if (result.printed !== text([test.prints])) result.ok = false
    }
    out.tests.push(result)
    emit({ test: result })
  }
  return out
})`
