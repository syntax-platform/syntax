import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  ACTION_LABELS, HOST_EVENTS, diagnostic, didYouMean, formatIdentifier, isExtensionId,
  isWellFormedEventName, messages, packageFileName, parseIdentifier, parseManifest, supportsSyntaxVersion,
} from '../src/index.ts'

const DASHES = /[\u2013\u2014]/

test('every catalogued message has copy, a hint, known actions and no em or en dashes', () => {
  const codes = Object.keys(messages)
  assert.ok(codes.length >= 40, `expected the S0.5 catalogue, found ${codes.length} codes`)
  for (const [code, spec] of Object.entries(messages)) {
    assert.match(code, /^[A-Z][A-Z0-9]*(_[A-Z0-9]+)+$/, `${code}: codes are UPPER_SNAKE with an area word`)
    for (const field of ['title', 'body', 'hint']) {
      assert.equal(typeof spec[field], 'string', `${code}.${field} missing`)
      assert.ok(spec[field].trim().length > 0, `${code}.${field} is empty`)
      assert.ok(!DASHES.test(spec[field]), `${code}.${field} contains an em or en dash`)
    }
    for (const action of spec.actions) assert.ok(action in ACTION_LABELS, `${code} uses unknown action ${action}`)
    if (spec.surface !== 'cli' && spec.surface !== 'log') {
      assert.ok(!/\b(activate|manifest|IndexedDB|zod|stack)\b/i.test(spec.title + ' ' + spec.body), `${code}: learner copy uses developer words`)
    }
  }
})

test('host event names follow the naming rule and are unique', () => {
  assert.equal(new Set(HOST_EVENTS).size, HOST_EVENTS.length)
  for (const name of HOST_EVENTS) assert.ok(isWellFormedEventName(name), `${name} breaks the naming rule`)
})

test('diagnostic() fills the catalogued copy and keeps unknown placeholders visible', () => {
  const d = diagnostic('EXT_START_THREW', { name: 'Chemistry' })
  assert.equal(d.severity, 'error')
  assert.equal(d.message, 'Chemistry could not start')
  assert.match(d.hint, /activate\(\) threw/)
  assert.equal(diagnostic('MANIFEST_SYNTAX_INCOMPATIBLE').message, '{name} needs a different version of Syntax')
})

test('extension ids are publisher.name with segments of 2 to 40 characters', () => {
  for (const id of ['example.intro-to-chemistry', 'syntax.choice', 'ab.cd']) assert.ok(isExtensionId(id), id)
  for (const id of ['example', 'Example.course', 'a.course', 'ex.course.extra', 'ex.-course', 'ex.course-', 'ex.co--urse', `ex.${'a'.repeat(41)}`]) {
    assert.ok(!isExtensionId(id), id)
  }
  assert.equal(formatIdentifier('example.chem', 'lesson/atoms'), 'example.chem:lesson/atoms')
  assert.throws(() => formatIdentifier('example.chem', 'Lesson 2'), /not a valid id.*lesson-2/)
  assert.deepEqual(parseIdentifier('welcome', 'example.chem'), { owner: 'example.chem', path: 'welcome', id: 'example.chem:welcome' })
  assert.equal(parseIdentifier('syntax:choice').owner, 'syntax')
  assert.throws(() => parseIdentifier('welcome'), /has no owner/)
})

const valid = {
  manifestVersion: 1,
  id: 'example.intro-to-chemistry',
  name: 'Intro to Chemistry',
  version: '0.1.0',
  kind: 'course',
  syntax: '^0.1.0',
  description: 'Atoms, bonds, and reactions.',
  author: 'example',
}

test('a valid syntax.json parses, from text or a value', () => {
  const fromText = parseManifest(JSON.stringify(valid))
  assert.equal(fromText.ok, true)
  assert.deepEqual(fromText.ok && fromText.manifest, valid)
  assert.equal(parseManifest('\uFEFF' + JSON.stringify(valid)).ok, true, 'a UTF-8 byte order mark is tolerated')
  assert.equal(packageFileName(valid), 'example.intro-to-chemistry-0.1.0.syntax')
})

test('every manifest problem gets its own catalogued code, all at once', () => {
  const codes = input => parseManifest(input).diagnostics.map(d => d.code)
  assert.deepEqual(codes('{ not json'), ['MANIFEST_NOT_JSON'])
  assert.deepEqual(codes('[]'), ['MANIFEST_FIELD_INVALID'])
  assert.deepEqual(codes({ ...valid, manifestVersion: 2 }), ['MANIFEST_VERSION_INVALID'])
  assert.deepEqual(codes({ ...valid, id: 'Intro' }), ['MANIFEST_ID_INVALID'])
  assert.deepEqual(codes({ ...valid, version: '1.0' }), ['MANIFEST_VERSION_NOT_SEMVER'])
  assert.deepEqual(codes({ ...valid, kind: 'plugin' }), ['MANIFEST_KIND_INVALID'])
  assert.deepEqual(codes({ ...valid, syntax: 'latest' }), ['MANIFEST_SYNTAX_RANGE_INVALID'])
  assert.deepEqual(codes({ ...valid, name: '  ', description: '' }), ['MANIFEST_NAME_EMPTY', 'MANIFEST_DESCRIPTION_EMPTY'])
  assert.deepEqual(codes({ ...valid, requires: { 'ex.lib': 'one' } }), ['MANIFEST_RELATION_INVALID'])
  assert.deepEqual(codes({ ...valid, requires: { 'ex.lib': '^1.0.0' }, breaks: { 'ex.lib': '^1.0.0' } }), ['MANIFEST_RELATION_CONFLICT'])
  assert.deepEqual(codes({ ...valid, icon: 5 }), ['MANIFEST_FIELD_INVALID'])
  const unknown = parseManifest({ ...valid, require: { 'ex.lib': '^1.0.0' } })
  assert.equal(unknown.ok, false)
  assert.equal(unknown.diagnostics[0].code, 'MANIFEST_KEY_UNKNOWN')
  assert.match(unknown.diagnostics[0].hint, /Did you mean "requires"\?/)

  const mixed = parseManifest({ ...valid, id: 'Intro', icon: 5, author: { name: 'example', extra: true } })
  assert.equal(mixed.ok, false)
  assert.deepEqual(mixed.diagnostics.map(d => d.code), [
    'MANIFEST_ID_INVALID', 'MANIFEST_FIELD_INVALID', 'MANIFEST_FIELD_INVALID',
  ])
  assert.ok(mixed.diagnostics.some(d => d.hint.includes('"icon"')))
  assert.ok(mixed.diagnostics.some(d => d.hint.includes('"author"')))

  const invalidValue = { toString: null, valueOf: null }
  assert.deepEqual(codes(JSON.stringify({ ...valid, id: invalidValue, requires: { 'ex.lib': invalidValue } })), [
    'MANIFEST_ID_INVALID', 'MANIFEST_RELATION_INVALID',
  ])
})

test('the syntax range check includes prereleases and rejects other majors', () => {
  assert.equal(supportsSyntaxVersion({ syntax: '^0.1.0' }, '0.1.0'), true)
  assert.equal(supportsSyntaxVersion({ syntax: '^0.1.0' }, '0.1.5-beta.2'), true)
  assert.equal(supportsSyntaxVersion({ syntax: '^0.1.0' }, '0.2.0'), false)
  assert.equal(didYouMean('zzzz', ['requires']), '')
})
