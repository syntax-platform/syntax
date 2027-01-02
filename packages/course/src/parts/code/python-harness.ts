/**
 * Runs a learner's Python and its tests: the twin of `harness.ts`, with the same answer. Python itself is
 * `python/python.wasm`, which can reach only the four things handed to it here. It is plain JavaScript in a string
 * because the page's sealed worker and the server both run this same text.
 *
 * It is an expression: `(module, job, emit, late) => RawRun`. Each test gets a Python of its own.
 *
 * `job.files` are the other files of a program, which it brings in with `import`. This Python knows no files and tells
 * only the line of a mistake, so each file is given a stretch of lines of its own, and the line says which file it was.
 *
 * With `job.each` a program that stops on its way does not hide the tests of the functions it had made by then.
 */
export const PYTHON_HARNESS = String.raw`(function (module, job, emit, late) {
  'use strict'
  var MAX_LINES = 200, MAX_TEXT = 2000, ENDLESS = 2000, LOOK_MS = 250, SAME = [
    'def lesson_same(a, b):',
    '    n = (int, float)',
    '    if isinstance(a, bool) != isinstance(b, bool): return False',
    '    if isinstance(a, n) and isinstance(b, n): return a == b or abs(a - b) <= 1e-9 * max(1, abs(a), abs(b))',
    '    if isinstance(a, (list, tuple)) and isinstance(b, (list, tuple)): return len(a) == len(b) and all(lesson_same(x, y) for x, y in zip(a, b))',
    '    if isinstance(a, dict) and isinstance(b, dict): return len(a) == len(b) and all(k in a and lesson_same(a[k], b[k]) for k in b)',
    '    return a == b',
  ].join('\n')

  // Lines of the main file, then of a test's own call, then of each other file, and last of what brings them in.
  var CALL = 9000, EACH = 10000, files = job.files || []
  var BRING = [
    'import builtins',
    'made = {}',
    'own = builtins.__import__',
    'class File:',
    '    def __init__(self, names): self.names = names',
    '    def __getattr__(self, name):',
    '        if name in self.names: return self.names[name]',
    '        raise AttributeError("module \'" + self.names["__name__"] + "\' has no attribute \'" + name + "\'")',
    'def bring(name, g=None, l=None, wanted=None, level=0):',
    '    if name not in files: return own(name, g, l, wanted, level)',
    '    if wanted and "*" in wanted: raise ImportError("import the names you need from \'" + name + "\', not *")',
    '    if name not in made:',
    '        names = {"__name__": name}',
    '        made[name] = File(names)',
    '        start, text = files[name]',
    '        exec("\\n" * start + text, names)',
    '    return made[name]',
    'builtins.__import__ = bring',
  ].join('\n')
  function bringing(watched) {
    return !files.length ? '' : 'exec("\\n" * ' + EACH * (files.length + 1) + ' + ' + JSON.stringify(BRING) + ', {"files": {' + files.map(function (file, i) {
      return JSON.stringify(file.name) + ': (' + EACH * (i + 1) + ', ' + JSON.stringify(watched ? told(file.code, EACH * (i + 1)) : file.code) + ')'
    }).join(', ') + '}})'
  }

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

  // A program with every loop saying its line each time round, to find the one that never ends.
  var WATCH = 'import builtins\ndef loop(n): print("\\x01" + str(n) + "\\x02", end="")\ndef each(n, all):\n    for one in all:\n        loop(n)\n        yield one\nbuiltins.lesson_loop = loop\nbuiltins.lesson_each = each'
  function told(source, from) {
    return source.split('\n').map(function (line, i) {
      return line.replace(/^(\s*while)\b(.+):\s*(?:#.*)?$/, function (_, begin, asked) { return begin + ' lesson_loop(' + (from + i + 1) + ') or (' + asked + '):' })
        .replace(/^(\s*for\s.+?\sin)\b(.+):\s*(?:#.*)?$/, function (_, begin, all) { return begin + ' lesson_each(' + (from + i + 1) + ', (' + all + ')):' })
    }).join('\n')
  }
  function endless(source, call, typed) {
    var one = python(typed, false, Date.now() + 4 * LOOK_MS)
    one.run(WATCH)
    // Its time begins when it does. On a slow computer, starting Python takes much of it.
    one.until(Date.now() + LOOK_MS)
    if (!one.run(told(source, 0)) && call) one.run(call)
    // Of the loops it was in at the end, the outermost that nothing but its own question can end.
    var last = one.loops.slice(one.loops.length >> 1), kinds = last.map(function (n) {
      var file = files[Math.floor(n / EACH) - 1], text = (file ? file.code : source).split('\n')[n % EACH - 1] || ''
      return { line: n, deep: /^\s*/.exec(text)[0].length, asks: /^\s*while\b/.test(text) }
    })
    var asking = kinds.filter(function (loop) { return loop.asks })
    return (asking.length ? asking : kinds).sort(function (a, b) { return a.deep - b.deep })[0] || null
  }

  /** One Python. What a program prints is kept apart from what it asks and what is typed back; both are seen. */
  function python(typed, live, until) {
    var left = (typed || []).slice(), encode = new TextEncoder(), seen = new TextDecoder(), said = new TextDecoder()
    var here = { all: '', printed: '', shown: '', more: false, error: null, loops: [] }, sent = 0, room = 0, breaks = 0, rest = ''
    function add(text) {
      if (until) {
        text.replace(/\x01(\d+)\x02/g, function (_, line) { here.loops.push(Number(line)) })
        if (here.loops.length > 4000) here.loops = here.loops.slice(2000)
        return
      }
      if (room > MAX_LINES * MAX_TEXT || breaks > ENDLESS) { here.more = true; return }
      room += text.length
      here.all += text
      var lines = (rest + text).split('\n')
      rest = lines.pop()
      breaks += lines.length
      if (live) for (var i = 0; i < lines.length && sent < MAX_LINES; i++, sent++) emit({ line: lines[i].slice(0, MAX_TEXT) })
    }
    function bytes(at, length) { return new Uint8Array(exports.memory.buffer, at, length) }
    var exports = new WebAssembly.Instance(module, { lesson: {
      say: function (what, at, length) {
        if (what === 0) { var text = said.decode(bytes(at, length), { stream: true }); add(seen.decode(bytes(at, length), { stream: true })); if (!here.more) { here.printed += text; here.shown += text } }
        // What input() shows before it waits. A test may be written with it or without it.
        else if (what === 4) { var asked = new TextDecoder().decode(bytes(at, length)); add(asked); if (!here.more) here.shown += asked }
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
      late: function () { return (until ? Date.now() > until : here.more || late()) ? 1 : 0 },
    } }).exports
    if (exports._initialize) exports._initialize()
    exports.start()
    here.until = function (time) { until = time }
    here.asked = function () { return (typed || []).length - left.length }
    here.run = function (source) {
      here.error = null
      var text = encode.encode(source)
      if (text.length > exports.room()) return { name: 'MemoryError', message: '', line: null }
      bytes(exports.source(), text.length).set(text)
      try { exports.run(text.length) } catch (error) {
        here.error = /call stack|recursion/i.test(String(error && error.message)) ? { name: 'RuntimeError', message: 'maximum recursion depth exceeded', line: null } 
          : here.more ? { name: 'PrintLimit', message: 'The program printed too much.', line: null } : { name: 'TimeLimit', message: 'The program ran too long.', line: null }
      }
      return here.error
    }
    if (files.length) here.run(bringing(until))
    return here
  }
  function lines(text) {
    var all = text.replace(/\n$/, '').split('\n')
    return text === '' ? [] : all.slice(0, MAX_LINES).map(function (line) { return line.slice(0, MAX_TEXT) })
  }
  function tidy(text) { return text.split('\n').map(function (line) { return line.replace(/\s+$/, '') }).join('\n').replace(/\n+$/, '') }

  function last(source) { return source.replace(/\s+$/, '').split('\n').length }
  /** Where something that could not be brought in is asked for: Python names the line that brings, which is ours. */
  function asked(message) {
    var name = /'([^']+)'[^']*$/.exec(message), all = [{ code: job.source }].concat(files)
    var word = name && name[1].replace(/\W/g, ''), looks = word && new RegExp('^\\s*(from|import)\\b.*\\b' + word + '\\b|\\.' + word + '\\b')
    for (var i = 0; looks && i < all.length; i++) {
      var at = all[i].code.split('\n').findIndex(function (line) { return looks.test(line) })
      if (at >= 0) return { file: all[i].name, line: at + 1, end: last(all[i].code) }
    }
    return { line: null }
  }
  function stop(error, source, call, typed) {
    var over = error.name === 'TimeLimit' || error.name === 'PrintLimit', loop = over ? endless(source, call, typed) : null
    var line = (loop ? loop.line : error.line) || 0, of = Math.floor(line / EACH), file = files[of - 1]
    var at = of > files.length ? asked(error.message) : of ? { file: file.name, line: line % EACH, end: last(file.code) } : { line: line > CALL ? null : line, end: last(job.source) }
    var said = { name: error.name, message: error.message, line: at.line ? Math.min(at.line, at.end) : null, atEnd: error.name === 'SyntaxError' && at.line >= at.end }
    if (at.file) said.file = at.file
    return said
  }

  /** What chance gives in a test, in order, in place of the random module. */
  function fixed(one, values) {
    if (values && values.length) one.run(['import builtins', 'def lesson_chance(values, own):', '    class Chance:', '        n = 0', '        def next(self, *_, **__):', '            Chance.n += 1', '            return values[(Chance.n - 1) % len(values)]', '        def seed(self, *_): pass', '    Chance.randint = Chance.randrange = Chance.choice = Chance.random = Chance.uniform = Chance.next', '    chance = Chance()', '    def bring(name, *rest):', '        return chance if name == "random" else own(name, *rest)', '    builtins.__import__ = bring', 'lesson_chance(' + literal(values) + ', builtins.__import__)', 'del lesson_chance, builtins'].join('\n'))
    return one
  }
  // What is seen first is the program as its first test runs it, with that test's lines typed in.
  var first = job.tests[0] || {}, main = fixed(python(first.types, true), first.random), began = given(job.source, first.when), stopped = main.run(began)
  if (stopped) stopped = stop(stopped, began, '', first.types)
  var out = { printed: lines(main.all), more: main.more || main.all.split('\n').length > MAX_LINES + 1, stopped: stopped, tests: [] }
  if (stopped && (!job.each || /^(SyntaxError|IndentationError|TimeLimit|PrintLimit)$/.test(stopped.name))) return out

  for (var i = 0; i < job.tests.length; i++) {
    var test = job.tests[i], gives = 'gives' in test && test.gives !== undefined
    var result = { ok: true, got: null, type: null, wanted: null, printed: null, stopped: null }
    var one = i === 0 && !test.run ? main : fixed(python(test.types, false), test.random), source = given(job.source, test.when)
    var error = one === main ? stopped : one.run(source), before = null
    if (error && one !== main) error = stop(error, source, '', test.types)
    // It stopped after making its functions, so they can still be asked.
    if (error && job.each && test.run && !/Limit$/.test(error.name)) { before = error; error = null }
    if (!error && test.run) {
      one.printed = ''
      one.shown = ''
      var call = '\n'.repeat(CALL) + 'lesson_got = (' + test.run + '\n)'
      error = one.run(call)
      if (error) error = before && error.name === 'NameError' && error.line > CALL ? before : stop(error, source, call, test.types)
      if (!error) {
        var printed = one.printed, shown = one.shown
        var ask = function (code) { one.printed = ''; return one.run(code) ? '' : one.printed.replace(/\n$/, '') }
        result.got = ask('print(repr(lesson_got))').slice(0, 400)
        result.type = { str: 'string', int: 'number', float: 'number', NoneType: 'undefined' }[ask('print(type(lesson_got).__name__)')] || 'other'
        if (gives) {
          result.wanted = ask('print(repr(' + literal(test.gives) + '))')
          if (ask(SAME + '\nprint(lesson_same(lesson_got, ' + literal(test.gives) + '))') !== 'True') result.ok = false
        }
        one.printed = printed
        one.shown = shown
      }
    }
    if (error) { result.ok = false; result.stopped = error }
    if (test.prints !== undefined) {
      result.printed = tidy(one.printed).slice(0, 1000)
      if (result.printed !== tidy(test.prints) && tidy(one.shown) !== tidy(test.prints)) result.ok = false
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
