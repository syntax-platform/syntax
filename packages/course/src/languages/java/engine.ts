/**
 * Java: javac and TeaVM's compiler, themselves made into WebAssembly, and the running of what they make. It is plain
 * JavaScript in a string because the page's sealed worker and the server's sealed process both run this same text.
 *
 * It is an expression: `parts => { start(), make(job), run(job, tell) }`, given the files in `java/`. Starting it
 * takes a while, and it keeps nothing of a program. What it makes is run somewhere that can be ended.
 *
 * Java made by TeaVM can call JavaScript. A learner's program must not: javac here has no package that leads there
 * (java/library.py), and a program is handed only what plain Java asks of its host.
 */
export const JAVA_ENGINE = String.raw`(function (parts) {
  'use strict'
  var MAX_TEXT = 400000, MAX_LINES = 2000
  var load = (parts.read || (0, eval))(new TextDecoder().decode(parts['runtime.js']))
  var bytes = function (name) { return new Int8Array(parts[name]) }
  var compiler = null, said = []

  // There is no clock to wait by. What sleeps is woken in its order, at once.
  function waiting() {
    var sleepers = [], number = 0, channel = null
    function wake() {
      sleepers.sort(function (a, b) { return a.at - b.at || a.id - b.id })
      var next = sleepers.shift()
      if (next) next.call(next.what)
      return !!next
    }
    return {
      wake: wake,
      /** For what goes on by itself between two steps of ours. */
      alone: function () { channel = new MessageChannel(); channel.port1.onmessage = wake },
      port: {
        offer: function (what, call, at) {
          sleepers.push({ what: what, call: call, at: at, id: ++number })
          if (channel) channel.port2.postMessage(0)
          return number
        },
        kill: function (id) { sleepers = sleepers.filter(function (one) { return one.id !== id }) },
      },
    }
  }
  /** What a plain program asks of the page: to turn a text into Java's, and to read where an error was. */
  function plain(name, one, other) {
    if (name === 'createFunction1') return one === 'str' && other === 'return str;'
    if (name === 'callMethod0') return other === 'getStack'
    return name === 'getProperty' && (typeof other === 'number' || ['length', 'className', 'method', 'file', 'line'].indexOf(other) >= 0)
  }
  function make(files, main) {
    compiler.clearSourceFiles()
    compiler.clearOutputFiles()
    said = []
    files.forEach(function (file) { compiler.addSourceFile(file.name, file.code) })
    if (!compiler.compile()) return Promise.resolve({ said: said, program: null })
    return compiler.generateWebAssembly({ outputName: 'app', mainClass: main }).then(function (ok) {
      return { said: said, program: ok ? new Uint8Array(compiler.getWebAssemblyOutputFile('app.wasm')) : null }
    })
  }
  return {
    start: function () {
      var waits = waiting()
      waits.alone()
      return load(bytes('compiler.bin'), { installImports: function (to) { to.teavmAsync = waits.port } }).then(function (made) {
        compiler = made.exports.createCompiler()
        compiler.setSdk(bytes('library.bin'))
        compiler.setTeaVMClasslib(bytes('classes.bin'))
        compiler.onDiagnostic(function (one) {
          if (one.severity === 'error') said.push({ file: one.fileName, line: one.lineNumber, column: one.columnNumber, message: one.message.replace(/\{\{\w+\}\}/g, 'here') })
        })
      })
    },
    make: function (job) { return make(job.files, job.main) },
    run: function (job, tell) {
      var at = 0
      function next() {
        if (at === job.starts.length) return true
        var text = '', lines = 0, more = false, left = false, start = at++, waits = waiting()
        function put(code) {
          if (more) return
          text += String.fromCharCode(code)
          if (code === 10) lines++
          if (text.length > MAX_TEXT || lines > MAX_LINES) more = true
          if (more) throw new Error('stopped')
          // Seen as it comes, the first time it runs.
          if (code === 10 && !start && lines <= 200) tell({ start: start, ran: { text: text, more: false, threw: null, going: true } })
        }
        function installImports(to) {
          to.teavmConsole = { putcharStdout: put, putcharStderr: put }
          to.teavmAsync = waits.port
          // TeaVM's own would end whatever this runs in.
          to.teavm.kill = function () { left = true; throw new Error('exit') }
          var js = to.teavmJso
          Object.keys(js).forEach(function (name) {
            var own = js[name]
            if (/^(create|call|bind|construct|global|get|set)/.test(name) && name !== 'createClass' && !/^callFunction/.test(name)) js[name] = function () {
              if (!plain(name, arguments[0], arguments[1])) throw new Error('A program here cannot reach JavaScript.')
              return own.apply(js, arguments)
            }
          })
        }
        return load(job.program, { installImports: installImports, noAutoImports: true, stackDeobfuscator: { enabled: true, path: bytes('traces.bin'), infoLocation: 'embedded' } })
          .then(function (made) { return made.exports.main(job.starts[start]) })
          .then(function () { while (waits.wake()); return null })
          .then(null, function (error) { return String(error && error.message || error) })
          .then(function (threw) { tell({ start: start, ran: { text: text, more: more, threw: left ? 'exit' : threw } }); return next() })
      }
      return next()
    },
  }
})`
