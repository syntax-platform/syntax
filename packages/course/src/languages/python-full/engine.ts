import { RUN_IN_PYTHON } from './program.js'

/**
 * Full Python with its libraries. It is plain JavaScript in a string because the page's sealed worker and the server's
 * sealed process both run this same text.
 *
 * It is an expression: `(parts, mostBytes) => Promise<(job, step, late) => RawRun>`. `parts` are the files of
 * `python-full/` by name, with the engine itself compiled, and of the libraries only those that are wanted. Each is let
 * go of once it is used. `mostBytes` is what Python and a program may hold together, when it is not what a page allows.
 * It asks nobody for anything else: where Python would fetch a file, it is handed one of these. Where text may not become code, `parts.read` does that for
 * the files, and for nothing after them.
 */
export const PYTHON_FULL_ENGINE = String.raw`(function (parts, mostBytes) {
  'use strict'
  var read = parts.read || (0, eval)
  var AT = 'http://python/', MOST_BYTES = mostBytes || 768 * 1024 * 1024, NEVER = function () { return false }
  var take = function (name) { var one = parts[name]; delete parts[name]; return one }
  var text = function (name) { return new TextDecoder().decode(take(name)) }
  var here = function (name) { return text(name).split('import.meta.url').join(JSON.stringify(AT + name)) }
  var engine = take('pyodide.asm.wasm'), lock = JSON.parse(text('pyodide-lock.json'))
  var wanted = Object.keys(lock.packages).filter(function (name) { return parts[lock.packages[name].file_name] })

  self.fetch = function (asked) {
    var bytes = take(String(asked && asked.href || asked).split('/').pop())
    var has = bytes instanceof ArrayBuffer
    return Promise.resolve({ ok: has, status: has ? 200 : 404, arrayBuffer: function () { return Promise.resolve(bytes) }, bytes: function () { return Promise.resolve(new Uint8Array(bytes)) } })
  }
  WebAssembly.instantiateStreaming = function (_, imports) {
    return WebAssembly.instantiate(engine, imports).then(function (instance) { return { instance: instance, module: engine } })
  }
  // What the sealed worker lacks: a place, and a clock to wait by.
  if (!self.location) self.location = { href: AT, toString: function () { return AT } }
  if (!self.setTimeout) self.setTimeout = function (work) { Promise.resolve().then(work); return 1 }
  // A program that keeps more and more is told that there is no room, before the device is out of it. What it writes in
  // files counts too. They are not in Python's own memory, so each write says how much more it takes.
  var filed = 0, FEW_BYTES = 16 * 1024 * 1024, room = function (more) { return more + filed <= MOST_BYTES }
  var grow = WebAssembly.Memory.prototype.grow
  WebAssembly.Memory.prototype.grow = function (pages) {
    if (!room(this.buffer.byteLength + pages * 65536)) throw new RangeError('no room')
    return grow.call(this, pages)
  }

  var make = read('(function () {' + here('pyodide.asm.mjs').replace(/export default (\w+);?\s*$/, 'return $1') + '\n})()')
  var load = read('(function () {' + here('pyodide.mjs').replace(/export\s*\{\s*(\w+) as loadPyodide[^}]*\};?/, 'return $1;') + '\n})()')
  var quiet = function () {}, late = NEVER, watched = false, said = 0
  var countFiles = function (python) {
    var FS = python.FS, MEMFS = FS.filesystems.MEMFS, write = MEMFS.ops_table.file.stream.write, resize = MEMFS.resizeFileStorage
    var sizeOf = function (node) {
      if (FS.isDir(node.mode)) return node.contents ? Object.keys(node.contents).reduce(function (sum, name) { return sum + sizeOf(node.contents[name]) }, 0) : 0
      return ArrayBuffer.isView(node.contents) ? node.contents.length : 0
    }
    var before = sizeOf(FS.root), held = function () { return python._module.HEAP8.buffer.byteLength }
    var take = function (node, size) {
      // A file that grows gets an eighth more than it asked for.
      var more = Math.ceil(size * 1.125) - (node.contents ? node.contents.length : 0)
      if (size <= (node.contents ? node.contents.length : 0)) return
      // Counted anew before it is refused, since files are taken away too.
      if (!room(held() + more)) filed = Math.max(0, sizeOf(FS.root) - before)
      // Python never gives memory back, so a few files have room of their own.
      if (!room(held() + more) && filed + more > FEW_BYTES) throw new FS.ErrnoError(51)
      filed += more
    }
    MEMFS.ops_table.file.stream.write = function (stream, buffer, offset, length, position, canOwn) { take(stream.node, position + length); return write.call(this, stream, buffer, offset, length, position, canOwn) }
    MEMFS.resizeFileStorage = function (node, size) { take(node, size); return resize.call(this, node, size) }
  }
  return load({ createPyodideModule: make, lockFileContents: lock, indexURL: AT, packageBaseUrl: AT, stdout: quiet, stderr: quiet, stdin: function () { return null } }).then(function (python) {
    return python.loadPackage(wanted, { messageCallback: quiet, errorCallback: function (said) { throw new Error(said) } }).then(function () {
      var names = python.globals.get('dict')()
      python.runPython(${JSON.stringify(RUN_IN_PYTHON)}, { globals: names })
      python.runPython('import warnings\nwarnings.simplefilter("ignore")\nif "matplotlib" in LIBRARIES:\n    import matplotlib\n    matplotlib.use("agg")\n    import matplotlib.pyplot as plt\n    plt.figure().savefig(io.BytesIO())\n    plt.close("all")\nif "pandas" in LIBRARIES: import pandas\nif "numpy" in LIBRARIES: import numpy\nkeep()'.replace(/LIBRARIES/g, JSON.stringify(wanted)), { globals: names })
      // Python looks here as it goes. 2 is what Ctrl and C would say. It is said again to a program that takes no notice,
      // and not so soon that what ends the program would be stopped itself.
      python.setInterruptBuffer({ get 0() { if (!watched || !late() || Date.now() - said < 100) return 0; said = Date.now(); return 2 }, set 0(_) {} })
      countFiles(python)
      var run = names.get('lesson_run')
      return function (job, step, isLate) {
        late = isLate
        try { return JSON.parse(run(JSON.stringify(job), function (one) { step(JSON.parse(one)) }, function (on) { watched = on })) } finally { late = NEVER }
      }
    })
  })
})`
