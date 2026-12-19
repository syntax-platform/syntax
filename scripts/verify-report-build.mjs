import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { gzipSync } from 'node:zlib'

const [directory = 'dist/app', channel = 'stable'] = process.argv.slice(2)
const files = readdirSync(directory + '/assets').filter(file => file.endsWith('.js'))
assert.ok(files.length)
const signatures = ['syntax.problem.v1.', '/api/reports', 'syntax-report', 'animation-skip', 'Report a Problem', '#/dev/reports']
const found = new Set()
for (const file of files) {
  const code = readFileSync(directory + '/assets/' + file, 'utf8')
  for (const marker of signatures) if (code.includes(marker)) found.add(marker)
  if (/^(record|transport|Reports|index)-/.test(file)) console.log(file, gzipSync(code).length, 'bytes gzip')
}
assert.equal(found.size, channel === 'dev' ? signatures.length : 0)
console.log(channel, files.length, 'scripts checked,', found.size, 'report markers')
