import assert from 'node:assert/strict'
import { test } from 'node:test'
import { zipSync, strToU8 } from 'fflate'
import { readZipEntries, readZipEntry } from '../../app/src/extensions/v1/zip.ts'
import { isPackagePath, readPackage } from '../../app/src/extensions/v1/package.ts'
import { Registry, RegistrationError } from '../../app/src/extensions/v1/registry.ts'
import { prepareModuleGraph, ownerOfUrl } from '../../app/src/extensions/v1/loader.ts'
import { Scope } from '../../app/src/extensions/v1/scope.ts'

const manifest = {
  manifestVersion: 1, id: 'example.chem', name: 'Chemistry', version: '0.1.0', kind: 'course',
  syntax: '^0.1.0', description: 'Atoms and bonds.', author: 'example',
}

/** Builds a .syntax file: text files deflated, media stored, like syntax build does. */
function syntaxFile(files) {
  const entries = {}
  for (const [path, content] of Object.entries(files)) {
    const data = typeof content === 'string' ? strToU8(content) : content
    entries[path] = [data, { level: /\.(png|mp4)$/.test(path) ? 0 : 6 }]
  }
  return new Blob([zipSync(entries, { mtime: new Date(1980, 0, 1) })])
}

const base = { 'syntax.json': JSON.stringify(manifest), 'main.js': 'export default { activate() {} }' }

test('the ZIP reader lists entries and reads stored and deflated files', async () => {
  const png = new Uint8Array(4096).map((_, i) => i % 251)
  const file = syntaxFile({ ...base, 'assets/cover.png': png, 'chunks/a.js': 'export const a = 1'.repeat(200) })
  const entries = await readZipEntries(file)
  assert.deepEqual(entries.map(e => e.path).sort(), ['assets/cover.png', 'chunks/a.js', 'main.js', 'syntax.json'])
  const stored = entries.find(e => e.path === 'assets/cover.png')
  assert.equal(stored.method, 0)
  assert.deepEqual(new Uint8Array(await (await readZipEntry(file, stored, 'image/png')).arrayBuffer()), png)
  const deflated = entries.find(e => e.path === 'chunks/a.js')
  assert.equal(deflated.method, 8)
  assert.equal(await (await readZipEntry(file, deflated)).text(), 'export const a = 1'.repeat(200))
})

test('a valid package reads with its manifest, typed files and a SHA-256 revision', async () => {
  const result = await readPackage(syntaxFile({ ...base, 'styles.css': '.x{}' }), '0.1.0')
  assert.equal(result.ok, true)
  assert.equal(result.pkg.manifest.id, 'example.chem')
  assert.match(result.pkg.revision, /^[0-9a-f]{64}$/)
  assert.equal(result.pkg.files.get('main.js').type, 'text/javascript')
  assert.equal(result.pkg.files.get('styles.css').type, 'text/css')
  const again = await readPackage(syntaxFile({ ...base, 'styles.css': '.x{}' }), '0.1.0')
  assert.equal(again.pkg.revision, result.pkg.revision, 'the same file gives the same revision')
})

test('every package problem is refused with its catalogued code', async () => {
  const code = async (file, api = '0.1.0') => (await readPackage(file, api)).diagnostics?.[0]?.code
  assert.equal(await code(new Blob(['not a zip at all, just text that is long enough'])), 'PKG_NOT_ZIP')
  assert.equal(await code(syntaxFile({ 'manifest.json': '{}', 'index.js': '' })), 'PKG_LEGACY_FORMAT')
  assert.equal(await code(syntaxFile({ 'main.js': '' })), 'PKG_MANIFEST_MISSING')
  assert.equal(await code(syntaxFile({ 'syntax.json': JSON.stringify(manifest) })), 'PKG_MAIN_MISSING')
  assert.equal(await code(syntaxFile({ ...base, 'syntax.json': '{ broken' })), 'MANIFEST_NOT_JSON')
  assert.equal(await code(syntaxFile({ ...base, 'syntax.json': JSON.stringify({ ...manifest, id: 'Bad' }) })), 'MANIFEST_ID_INVALID')
  assert.equal(await code(syntaxFile(base), '0.2.0'), 'MANIFEST_SYNTAX_INCOMPATIBLE')
  assert.equal(await code(syntaxFile({ ...base, '../escape.js': '' })), 'PKG_PATH_INVALID')
  assert.equal(await code(syntaxFile({ ...base, 'a/B.js': '', 'a/b.js': '' })), 'PKG_PATH_INVALID')
  assert.equal(isPackagePath('chunks/ScratchWorkspace-D7VQYswo.js'), true)
  for (const bad of ['/abs.js', 'a\\b.js', 'a/../b.js', 'a//b.js', 'with space.js', '']) assert.equal(isPackagePath(bad), false, bad)
})

test('the registry namespaces ids, refuses duplicates and bad ids, and notifies once per change burst', async () => {
  const registry = new Registry('syntax:screen')
  let notified = 0
  registry.subscribe(() => notified++)
  const a = registry.register('example.chem', 'home', 'A')
  registry.register('example.chem', 'lesson/atoms', 'B')
  assert.equal(a.id, 'example.chem:home')
  assert.equal(registry.get('example.chem:lesson/atoms'), 'B')
  assert.throws(() => registry.register('example.chem', 'home', 'C'), err => err instanceof RegistrationError && err.code === 'REGISTRY_DUPLICATE_ID' && err.values.owner === 'example.chem')
  assert.throws(() => registry.register('example.chem', 'Lesson 2', 'D'), err => err instanceof RegistrationError && err.code === 'REGISTRY_ID_INVALID')
  registry.register('example.other', 'home', 'E')
  assert.deepEqual(registry.entries().map(e => e.id), ['example.chem:home', 'example.chem:lesson/atoms', 'example.other:home'])
  await Promise.resolve()
  assert.equal(notified, 1, 'changes in one burst produce one notification')
  const before = registry.entries()
  a.dispose()
  a.dispose()
  assert.notEqual(registry.entries(), before)
  assert.deepEqual(registry.ownedBy('example.chem'), ['example.chem:lesson/atoms'])
})

test('a scope undoes children first, then cleanups in reverse, and reports failures', async () => {
  const order = []
  const scope = new Scope('example.chem')
  scope.add(() => order.push('first'))
  scope.add(() => { throw new Error('broken cleanup') }, 'listener')
  const child = scope.child('screen')
  child.add(() => order.push('child'))
  scope.add(() => order.push('last'))
  const early = scope.add(() => order.push('early'))
  early()
  await Promise.resolve()
  const failures = await scope.dispose()
  assert.deepEqual(order, ['early', 'child', 'last', 'first'])
  assert.deepEqual(failures.map(f => f.label), ['listener'])
  assert.equal(scope.signal.aborted, true)
  assert.throws(() => scope.add(() => {}), /has stopped/)
  assert.deepEqual(await scope.dispose(), [], 'disposing twice is harmless')
})

test('ZIP rejects damaged stored and deflated members and trailing bytes', async () => {
  const file = syntaxFile({ 'asset.png': 'stored bytes', 'main.js': 'deflated bytes'.repeat(100) })
  const entries = await readZipEntries(file)
  for (const entry of entries) {
    const bytes = new Uint8Array(await file.arrayBuffer())
    const view = new DataView(bytes.buffer)
    const directory = view.getUint32(bytes.length - 6, true)
    const central = entry.path === 'asset.png' ? directory : directory + 46 + 'asset.png'.length
    view.setUint32(central + 16, view.getUint32(central + 16, true) ^ 1, true)
    const corrupt = new Blob([bytes])
    const candidate = (await readZipEntries(corrupt)).find(value => value.path === entry.path)
    await assert.rejects(readZipEntry(corrupt, candidate), { reason: 'corrupt' })
  }
  await assert.rejects(readZipEntries(new Blob([file, 'trailing'])), { reason: 'not-zip' })
})

test('a disposed module graph cannot make a fresh asset URL', async () => {
  const owner = 'example.chem'
  const files = new Map([['main.js', new Blob([base['main.js']])], ['asset.txt', new Blob(['asset'])]])
  const graph = await prepareModuleGraph({ owner, files, host: {} })
  const url = await graph.asset('asset.txt')
  assert.equal(ownerOfUrl(url), owner)
  graph.dispose()
  assert.equal(ownerOfUrl(url), undefined)
  await assert.rejects(graph.asset('asset.txt'), { code: 'EXT_CONTEXT_STOPPED' })
})
