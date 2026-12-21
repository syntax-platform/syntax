import assert from 'node:assert/strict'
import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { it } from 'node:test'
import { readBuild } from '../src/build.ts'

const file = (text: string) => {
  const at = path.join(mkdtempSync(path.join(tmpdir(), 'syntax-build-')), 'build.json')
  writeFileSync(at, text)
  return pathToFileURL(at)
}

it('reads the release a server was deployed as, and nothing for a server put up by hand', () => {
  const build = { tag: 'v0.1.1-beta.20261221.42', channel: 'beta', commit: 'a'.repeat(40) }
  assert.deepEqual(readBuild(file(JSON.stringify(build))), build)
  assert.equal(readBuild(new URL('file:///no/such/build.json')), null)
})

it('refuses a build file it cannot read, so a broken release fails its health check instead of lying', () => {
  assert.throws(() => readBuild(file('{"tag":"v0.1.0"}')))
  assert.throws(() => readBuild(file('not json')))
})
