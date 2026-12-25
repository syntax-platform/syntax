/**
 * Runs a learner's Python and its tests: the twin of `harness.ts`, with the same answer. Python itself is
 * `python/python.wasm`, which can reach only the four things handed to it here. It is plain JavaScript in a string
 * because the page's sealed worker and the server both run this same text.
 *
 * It is an expression: `(module, job, emit, late) => RawRun`. Each test gets a Python of its own.
 */
export const PYTHON_HARNESS = String.raw`(function (module, job, emit, late) {
  'use strict'
  var MAX_LINES = 200, MAX_TEXT = 2000, SAME = [
    'def lesson_same(a, b):',
    '    n = (int, float)',
    '    if isinstance(a, bool) != isinstance(b, bool): return False',
    '    if isinstance(a, n) and isinstance(b, n): return a == b or abs(a - b) <= 1e-9 * max(1, abs(a), abs(b))',
    '    if isinstance(a, (list, tuple)) and isinstance(b, (list, tuple)): return len(a) == len(b) and all(lesson_same(x, y) for x, y in zip(a, b))',
    '    if isinstance(a, dict) and isinstance(b, dict): return len(a) == len(b) and all(k in a and lesson_same(a[k], b[k]) for k in b)',
    '    return a == b',
  ].join('\n')

  function literal(value) {
    if (value === null || value === undefined) return 'None'
    if (typeof value === 'boolean') return value ? 'True' : 'False'
    if (Array.isArray(value)) return '[' + value.map(literal).join(', ') + ']'
    if (typeof value === 'object') return '{' + Object.keys(value).map(function (key) { return JSON.stringify(key) + ': ' + literal(value[key]) }).join(', ') + '}'
    return JSON.stringify(value)
  }
  // The same program with other values in it, on the lines they stood on.
  function given(source, when) {
    var lines = source.split('\n')
    Object.keys(when || {}).forEach(function (name) {
      for (var i = 0; i < lines.length; i++) {
        var made = /^([A-Za-z_]\w*)\s*=(?!=)/.exec(lines[i])
        if (made && made[1] === name) { lines[i] = name + ' = ' + literal(when[name]); return }
      }
    })
    return lines.join('\n')
  }

  /** One Python. What a program prints is kept apart from what it asks and what is typed back; both are seen. */
  function python(typed, live) {
    var left = (typed || []).slice(), encode = new TextEncoder(), seen = new TextDecoder(), said = new TextDecoder()
    var here = { all: '', printed: '', more: false, error: null }, sent = 0, room = 0
    function add(text) {
      if (room > MAX_LINES * MAX_TEXT) { here.more = true; return }
      room += text.length
      here.all += text
      if (!live) return
      var lines = here.all.split('\n')
      for (; sent < lines.length - 1 && sent < MAX_LINES; sent++) emit({ line: lines[sent].slice(0, MAX_TEXT) })
    }
    function bytes(at, length) { return new Uint8Array(exports.memory.buffer, at, length) }
    var exports = new WebAssembly.Instance(module, { lesson: {
      say: function (what, at, length) {
        if (what === 0) { add(seen.decode(bytes(at, length), { stream: true })); if (!here.more) here.printed += said.decode(bytes(at, length), { stream: true }) }
        else if (what === 4) add(new TextDecoder().decode(bytes(at, length)))
        else if (what === 1) here.error = { name: new TextDecoder().decode(bytes(at, length)), message: '', line: null }
        else if (what === 2) here.error.message = new TextDecoder().decode(bytes(at, length)).slice(0, 300)
        else here.error.line = length || null
      },
      ask: function (at, most) {
        if (!left.length) return -1
        var line = encode.encode(String(left.shift())).slice(0, most)
        bytes(at, most).set(line)
        add(new TextDecoder().decode(line) + '\n')
        return line.length
      },
      seed: function () { return job.seed !== undefined ? job.seed : Math.random() * 4294967296 >>> 0 },
      late: function () { return late() ? 1 : 0 },
    } }).exports
    if (exports._initialize) exports._initialize()
    exports.start()
    here.asked = function () { return (typed || []).length - left.length }
    here.run = function (source) {
      here.error = null
      var text = encode.encode(source)
      if (text.length > exports.room()) return { name: 'MemoryError', message: '', line: null }
      bytes(exports.source(), text.length).set(text)
      try { exports.run(text.length) } catch (error) {
        here.error = /call stack|recursion/i.test(String(error && error.message)) ? { name: 'RuntimeError', message: 'maximum recursion depth exceeded', line: null } : { name: 'TimeLimit', message: 'The program ran too long.', line: null }
      }
      return here.error
    }
    return here
  }
  function lines(text) {
    var all = text.replace(/\n$/, '').split('\n')
    return text === '' ? [] : all.slice(0, MAX_LINES).map(function (line) { return line.slice(0, MAX_TEXT) })
  }
  function tidy(text) { return text.split('\n').map(function (line) { return line.replace(/\s+$/, '') }).join('\n').replace(/\n+$/, '') }

  var count = job.source.replace(/\s+$/, '').split('\n').length
  function stop(error) {
    var line = error.line
    return { name: error.name, message: error.message, line: line ? Math.min(line, count) : null, atEnd: error.name === 'SyntaxError' && line >= count }
  }

  // What is seen first is the program as its first test runs it, with that test's lines typed in.
  var first = job.tests[0] || {}, main = python(first.types, true), stopped = main.run(given(job.source, first.when))
  var out = { printed: lines(main.all), more: main.more || main.all.split('\n').length > MAX_LINES + 1, stopped: stopped ? stop(stopped) : null, tests: [] }
  if (out.stopped) return out

  for (var i = 0; i < job.tests.length; i++) {
    var test = job.tests[i], gives = 'gives' in test && test.gives !== undefined
    var result = { ok: true, got: null, type: null, wanted: null, printed: null, stopped: null }
    var one = i === 0 && !test.run ? main : python(test.types, false)
    var error = one === main ? null : one.run(given(job.source, test.when))
    if (error) error = stop(error)
    if (!error && test.run) {
      one.printed = ''
      error = one.run('lesson_got = (' + test.run + '\n)')
      if (error) error = { name: error.name, message: error.message, line: error.line > 2 ? Math.min(error.line, count) : null }
      if (!error) {
        var printed = one.printed
        var ask = function (code) { one.printed = ''; return one.run(code) ? '' : one.printed.replace(/\n$/, '') }
        result.got = ask('print(repr(lesson_got))').slice(0, 400)
        result.type = { str: 'string', int: 'number', float: 'number', NoneType: 'undefined' }[ask('print(type(lesson_got).__name__)')] || 'other'
        if (gives) {
          result.wanted = ask('print(repr(' + literal(test.gives) + '))')
          if (ask(SAME + '\nprint(lesson_same(lesson_got, ' + literal(test.gives) + '))') !== 'True') result.ok = false
        }
        one.printed = printed
      }
    }
    if (error) { result.ok = false; result.stopped = error }
    if (test.prints !== undefined) {
      result.printed = tidy(one.printed).slice(0, 1000)
      if (result.printed !== tidy(test.prints)) result.ok = false
    }
    // A program of the learner's own: it asks as often as someone types, and says something back.
    if (!error && !test.run && !gives && test.prints === undefined) {
      var wanted = (test.types || []).length, asked = one.asked()
      result.printed = tidy(one.printed).slice(0, 1000)
      if (asked < wanted) result.said = asked ? 'It asks ' + asked + (asked === 1 ? ' question' : ' questions') + ', and it should ask ' + wanted + '.' : 'It asks nothing yet. A question is asked with \x60input()\x60.'
      else if (!result.printed) result.said = 'It asks, and then says nothing back. Print a reply.'
      if (result.said) result.ok = false
    }
    out.tests.push(result)
    emit({ test: result })
  }
  return out
})`
