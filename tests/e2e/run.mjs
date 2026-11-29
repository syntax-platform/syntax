import { spawn } from 'node:child_process'
import { createHash, randomUUID } from 'node:crypto'
import { mkdir, readFile, readdir, rename, unlink, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { splitByDuration } from './shards.mjs'

const root = resolve(import.meta.dirname, '../..')
const timings = JSON.parse(await readFile(join(import.meta.dirname, 'timings.json'), 'utf8'))
const { values, positionals } = parseArgs({
  options: {
    browser: { type: 'string', default: process.env.SYNTAX_E2E_ENGINE ?? 'chromium' },
    shard: { type: 'string', default: '1/1' },
    'with-course': { type: 'boolean' },
    list: { type: 'boolean' },
  },
  allowPositionals: true,
})

if (!['chromium', 'firefox'].includes(values.browser)) throw new Error('Use --browser chromium or --browser firefox.')
const shard = /^(\d+)\/(\d+)$/.exec(values.shard)
if (!shard) throw new Error('Use --shard INDEX/COUNT with one-based indices.')
const [, index, count] = shard.map(Number)

const files = (await readdir(import.meta.dirname)).filter(name => name.endsWith('.test.mjs')).sort()
const requested = positionals.length ? positionals : files
if (new Set(requested).size !== requested.length || requested.some(file => !files.includes(file))) {
  throw new Error('Pass each requested test file by its name in tests/e2e, once.')
}
const selected = splitByDuration(requested, timings, count)[index - 1]
if (!selected) throw new Error('--shard INDEX must be between 1 and COUNT.')
if (values.list) {
  console.log(JSON.stringify(selected))
} else {
  const env = { ...process.env, SYNTAX_E2E_ENGINE: values.browser }
  if (values['with-course'] && selected.includes('mpm2d-v3.test.mjs') && !env.SYNTAX_E2E_MPM2D) {
    env.SYNTAX_E2E_MPM2D = await getCourseArchive()
  }
  console.log(`Running ${values.browser} shard ${values.shard}: ${selected.join(', ')}`)
  const child = spawn(process.execPath, [
    '--test', '--test-concurrency=1', ...selected.map(file => join('tests', 'e2e', file)),
  ], { cwd: root, env, stdio: 'inherit' })
  child.on('error', error => {
    console.error(error)
    process.exitCode = 1
  })
  child.on('exit', code => { process.exitCode = code ?? 1 })
}

async function getCourseArchive() {
  const expected = 'b9240249c612d6b9ac3965121e5059eef00527d6f92114ec70679343af055353'
  const url = 'https://github.com/syntax-platform/syntax-official-extensions/releases/download/analytic-geometry-mpm2d-v3.0.0/analytic-geometry-mpm2d.syntax'
  const directory = join(root, 'test-results', 'fixtures')
  const path = join(directory, `mpm2d-${expected}.syntax`)
  const digest = bytes => createHash('sha256').update(bytes).digest('hex')
  const cached = await readFile(path).catch(error => {
    if (error.code !== 'ENOENT') throw error
  })
  if (cached && digest(cached) === expected) return path
  const response = await fetch(url, { signal: AbortSignal.timeout(60000) })
  if (!response.ok) throw new Error(`Could not fetch packaged MPM2D: HTTP ${response.status}`)
  const bytes = Buffer.from(await response.arrayBuffer())
  if (digest(bytes) !== expected) throw new Error('The packaged MPM2D checksum does not match the pinned release.')
  await mkdir(directory, { recursive: true })
  const temporary = `${path}.${randomUUID()}.tmp`
  try {
    await writeFile(temporary, bytes)
    await rename(temporary, path)
  } finally {
    await unlink(temporary).catch(error => {
      if (error.code !== 'ENOENT') throw error
    })
  }
  return path
}
