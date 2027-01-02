#!/usr/bin/env node
// Runs the course server of the next release before anybody has it, on a database the release before it filled:
//   node scripts/rehearse.mjs --before <checkout> --next <checkout, or image:name> --then "node scripts/play.mjs ..."
// The server before starts on an empty database, and a made-up person saves a course and progress through it. The next one
// then starts on that same database, as it will on Railway: its migrations have to run and nothing saved may change. The one
// before has to go on working beside it, because for half a minute both run, and after Go Back it runs alone. Then the
// command in --then has the next server, at http://127.0.0.1:18787.
// DATABASE_URL is an empty Postgres. Without one it uses a folder of its own, which only one server at a time can open.
import { execFileSync, spawn } from 'node:child_process'
import { createPublicKey, createSign, generateKeyPairSync } from 'node:crypto'
import { mkdtempSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { setTimeout as wait } from 'node:timers/promises'
import { parseArgs } from 'node:util'

const { values: options } = parseArgs({ options: { before: { type: 'string' }, next: { type: 'string' }, then: { type: 'string' } } })
const { before, next } = options
if (!next) throw new Error('Say which server is next: --next <checkout>, or --next image:<name>.')
const SITE = 'https://beta.syntax1.one'
const database = process.env.DATABASE_URL || join(mkdtempSync(join(tmpdir(), 'syntax-rehearsal-')), 'pg')
const together = /^postgres/.test(database)

const { publicKey, privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 })
/** A robot that signs in for real has a pass from Clerk, so the servers take those as well. Clerk's public keys are public. */
async function clerkKeys() {
  const key = process.env.VITE_CLERK_PUBLISHABLE_KEY
  if (!key) return ''
  const host = Buffer.from(key.split('_')[2], 'base64').toString().replace(/\$$/, '')
  const { keys } = await (await fetch(`https://${host}/.well-known/jwks.json`, { signal: AbortSignal.timeout(20_000) })).json()
  return keys.map(jwk => createPublicKey({ key: jwk, format: 'jwk' }).export({ type: 'spki', format: 'pem' })).join('')
}
const jwtKey = publicKey.export({ type: 'spki', format: 'pem' }) + await clerkKeys()

function pass() {
  const now = Math.floor(Date.now() / 1000)
  const text = [{ alg: 'RS256', typ: 'JWT', kid: 'rehearsal', cat: 'cl_B7d4PD111AAA' }, { sub: 'rehearsal', sid: 'sess_rehearsal', azp: SITE, iss: 'https://clerk.test', iat: now - 10, nbf: now - 10, exp: now + 300 }]
    .map(part => Buffer.from(JSON.stringify(part)).toString('base64url')).join('.')
  return `${text}.${createSign('RSA-SHA256').update(text).sign(privateKey, 'base64url')}`
}

const running = new Set()
const stopAll = () => running.forEach(server => server.stop())
process.once('exit', stopAll)
for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, () => process.exit(1))

async function start(name, from, port) {
  const env = {
    PORT: String(port), DATABASE_URL: database, CLERK_JWT_KEY: jwtKey, CLERK_SECRET_KEY: '', SYNTAX_SERVER_URL: 'https://api.syntax1.one',
    SYNTAX_SITE_URL: SITE, SYNTAX_ORIGINS: `${SITE},https://app.syntax1.one`, SYNTAX_ADMIN_USER_IDS: '',
  }
  const image = /^image:(.+)$/.exec(from)?.[1]
  const [command, args, how] = image
    ? ['docker', ['run', '--rm', '--name', 'syntax-rehearsal', '-m', '1g', '--network', 'host', ...Object.entries(env).flatMap(([key, value]) => ['-e', `${key}=${value}`]), image], {}]
    : [process.execPath, ['src/main.ts'], { cwd: join(resolve(from), 'server'), env: { ...process.env, ...env, HOST: '127.0.0.1' } }]
  const child = spawn(command, args, { ...how, stdio: ['ignore', 'pipe', 'pipe'] })
  let said = ''
  for (const stream of [child.stdout, child.stderr]) stream.on('data', chunk => { said = (said + chunk).slice(-6000) })
  const gone = new Promise(done => child.once('exit', done))
  const server = {
    at: `http://127.0.0.1:${port}`,
    stop() { running.delete(server); if (image) { try { execFileSync('docker', ['stop', '-t', '10', 'syntax-rehearsal'], { stdio: 'ignore' }) } catch { /* It stopped already. */ } } else child.kill(); return gone },
  }
  running.add(server)
  for (let tries = 0; ; tries++) {
    const health = await fetch(`${server.at}/health`, { signal: AbortSignal.timeout(5_000) }).then(answer => answer.json()).catch(() => null)
    if (health?.ok && health.db === 'ok') break
    if (tries > 120 || child.exitCode !== null) throw new Error(`The server ${name} did not start:\n${said}`)
    await wait(500)
  }
  console.log(`The server ${name} runs.`)
  return server
}

async function ask({ at }, method, path, body) {
  const answer = await fetch(at + path, { method, headers: { authorization: `Bearer ${pass()}`, origin: SITE, ...(body ? { 'content-type': 'application/json' } : {}) }, body: body && JSON.stringify(body), signal: AbortSignal.timeout(60_000) })
  if (!answer.ok) throw new Error(`${method} ${path} answered ${answer.status}: ${(await answer.text()).slice(0, 400)}`)
  return answer.json()
}

/** One of the courses that came with the release before, saved by a person as their own. */
const course = { ...JSON.parse(readFileSync(join(before ?? '.', 'courses/sample-modular-clocks.syntax'), 'utf8')), id: 'rehearsal-course' }
const lesson = course.lessons[0].id
async function holds(server, name, id) {
  const read = await ask(server, 'GET', `/api/courses/${id}/outline`)
  if (!JSON.stringify(read).includes(course.name)) throw new Error(`The server ${name} no longer has the course that was saved.`)
  const { progress } = await ask(server, 'GET', '/api/progress')
  if (!progress?.[id]?.completedLessonIds?.includes(lesson)) throw new Error(`The server ${name} no longer has the progress that was saved.`)
}
const work = id => ({ progress: { [id]: { completedLessonIds: [lesson], lastOpenedLessonId: lesson, lastOpenedAt: Date.now(), lastPlayedAt: Date.now(), finishedAt: null } }, activity: [{ courseId: id, lessonId: lesson, localDay: '2026-12-31' }] })

try {
  let old = null, id = null
  if (before) {
    old = await start('before', before, 18788)
    id = (await ask(old, 'POST', '/api/courses', { course })).id
    await ask(old, 'POST', '/api/progress', work(id))
    await holds(old, 'before', id)
    if (!together) { await old.stop(); old = null }
  }
  const now = await start('next', next, 18787)
  if (id) await holds(now, 'next', id)
  const mine = (await ask(now, 'POST', '/api/courses', { course: { ...course, id: 'rehearsal-second' } })).id
  await ask(now, 'POST', '/api/progress', work(mine))
  await holds(now, 'next', mine)
  if (old) {
    await holds(old, 'before', id)
    await ask(old, 'POST', '/api/progress', work(id))
    await old.stop()
  }
  console.log(`What was saved before is still there, and ${together ? 'both servers' : 'the next server'} can save.`)
  if (options.then) {
    const code = await new Promise(done => spawn(options.then, { shell: true, stdio: 'inherit' }).once('exit', done))
    if (code !== 0) throw new Error('The next release did not get through.')
  }
} catch (error) {
  console.error(error.message)
  process.exitCode = 1
} finally {
  await Promise.all([...running].map(server => server.stop()))
}
