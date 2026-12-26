/**
 * What a program finds around it in the sealed process: a bare realm, without Node. `host` holds functions from outside.
 * Each is kept here inside one that gives back only numbers and text, so nothing of the outside is ever in reach.
 */
export const REALM = String.raw`(function (host) {
  'use strict'
  var outside = {}
  Object.keys(host).forEach(function (name) {
    var work = host[name]
    outside[name] = function (a, b, c) { var said, broke = null; try { said = work(a, b, c) } catch (error) { broke = String(error) } if (broke !== null) throw new Error(broke); return said }
  })
  var g = globalThis, A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'
  var bytesOf = function (text) { var all = new Uint8Array(text.length); for (var i = 0; i < text.length; i++) all[i] = text.charCodeAt(i); return all }
  g.self = g
  g.WorkerGlobalScope = class { static [Symbol.hasInstance]() { return true } }
  g.performance = { now: function () { return outside.now() } }
  g.crypto = { getRandomValues: function (into) { new Uint8Array(into.buffer, into.byteOffset, into.byteLength).set(bytesOf(outside.random(into.byteLength))); return into } }
  g.TextDecoder = class { constructor(kind) { this.kind = String(kind || 'utf-8') } decode(from) { return from === undefined ? '' : outside.decode(ArrayBuffer.isView(from) ? from : new Uint8Array(from), this.kind) } }
  g.TextEncoder = class { encode(text) { return bytesOf(outside.encode(String(text === undefined ? '' : text))) } }
  g.URL = class { constructor(path, base) { this.href = /^\w+:/.test(path) ? String(path) : String(base || '').replace(/[^/]*$/, '') + path; this.pathname = this.href.replace(/^\w+:\/\/[^/]*/, '') } toString() { return this.href } }
  g.console = { log: function () {}, info: function () {}, debug: function () {}, assert: function () {}, warn: function () {}, error: function () {} }
  g.clearTimeout = function () {}
  g.AbortController = class { constructor() { this.signal = { aborted: false, addEventListener: function () {}, removeEventListener: function () {} } } abort() {} }
  g.AbortSignal = { any: function () { return new g.AbortController().signal } }
  g.MessageChannel = class { constructor() { var one = this.port1 = { onmessage: null }; this.port2 = { postMessage: function (data) { Promise.resolve().then(function () { if (one.onmessage) one.onmessage({ data: data }) }) } } } }
  g.btoa = function (text) { for (var out = '', i = 0; i < text.length; i += 3) { var n = text.charCodeAt(i) << 16 | (text.charCodeAt(i + 1) || 0) << 8 | (text.charCodeAt(i + 2) || 0); out += A[n >> 18] + A[n >> 12 & 63] + (i + 1 < text.length ? A[n >> 6 & 63] : '=') + (i + 2 < text.length ? A[n & 63] : '=') } return out }
  g.atob = function (text) { for (var out = '', n = 0, bits = 0, i = 0; i < text.length && text[i] !== '='; i++) { n = n << 6 | A.indexOf(text[i]); bits += 6; if (bits >= 8) { bits -= 8; out += String.fromCharCode(n >> bits & 255) } } return out }
  // Text becomes code only while the engine starts. Java's asks for the same few functions again for every program.
  var own = g.Function, known = new Map()
  g.Function = function () {
    var words = [].slice.call(arguments).map(String), body = words.pop() || ''
    var text = '(function (' + words.join() + '\n) {' + body + '\n})'
    if (!known.has(text)) known.set(text, outside.compile(text))
    return known.get(text)
  }
  g.Function.prototype = own.prototype
  var file = function (name) { var all = new ArrayBuffer(outside.size(name)); outside.read(name, new Uint8Array(all)); return all }
  /** "open" makes of the engine what answers a question. Questions and answers are text. */
  return function (engine, open, names, mostBytes) {
    var parts = { read: function (text) { return outside.compile(String(text)) } }
    JSON.parse(names).forEach(function (name) { parts[name] = file(name) })
    if (parts['pyodide.asm.wasm']) parts['pyodide.asm.wasm'] = new WebAssembly.Module(parts['pyodide.asm.wasm'])
    var made = outside.compile(engine)(parts, mostBytes)
    Promise.resolve(outside.compile(open)(made, outside)).then(function (answer) {
      outside.ready(function (asked) {
        Promise.resolve(asked).then(answer).then(function (said) { outside.answer(String(said)) }, function (error) { outside.failed(String(error && error.stack || error)) })
      })
    }).then(null, function (error) { outside.failed(String(error && error.stack || error)) })
  }
})`
