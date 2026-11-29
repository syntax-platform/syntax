// S0 gate: the original app (tag baseline-original) must match itself exactly across two
// independent runs of every parity check. Proves the harness is deterministic before anything
// is compared with it.
//
//   node tests/parity/baseline-gate.mjs [--worktree ../syntax-baseline] [--port 5190]
//
// Creates the baseline worktree if needed, installs its dependencies, serves it with Vite, then:
//   1. golden outputs of the pure modules (goldens.mjs), evaluated in two separate processes;
//   2. behavior traces on a fixed clock (trace.mjs), recorded in two separate browser runs;
//   3. page screenshots (capture.mjs), two runs, zero allowed differing pixels.
import { execFile, execFileSync, spawn, spawnSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { parseArgs, promisify } from 'node:util'
import { setTimeout as delay } from 'node:timers/promises'

const repo = path.resolve(import.meta.dirname, '../..')
const { values: args } = parseArgs({
  options: {
    worktree: { type: 'string', default: path.resolve(repo, '..', 'syntax-baseline') },
    port: { type: 'string', default: '5190' },
    out: { type: 'string', default: path.join(repo, '.parity') },
    parallel: { type: 'boolean' },
  },
})
const log = (event, data = {}) => console.log(JSON.stringify({ event, ...data }))
const run = (cmd, cmdArgs, opts = {}) => {
  const r = spawnSync(cmd, cmdArgs, { stdio: 'inherit', ...opts })
  if (r.error) throw r.error
  if (r.status !== 0) throw new Error(`${cmd} ${cmdArgs.join(' ')} failed with exit code ${r.status}`)
}
const git = (cwd, ...args) => execFileSync('git', ['-C', cwd, ...args], { encoding: 'utf8' }).trim()
const original = git(repo, 'rev-parse', 'eb8d860^{commit}')
const baseline = git(repo, 'rev-parse', 'baseline-original^{commit}')
if (baseline !== original) throw new Error('baseline-original must point at eb8d860.')

if (!fs.existsSync(path.join(args.worktree, 'package.json'))) {
  log('parity.baseline.worktree.create', { path: args.worktree })
  run('git', ['-C', repo, 'worktree', 'add', '--detach', args.worktree, 'baseline-original'])
}
if (git(args.worktree, 'rev-parse', 'HEAD') !== baseline || git(args.worktree, 'status', '--porcelain')) {
  throw new Error('Use a clean baseline-original worktree for captures.')
}
const vite = path.resolve(args.worktree, 'node_modules/vite/bin/vite.js')
if (!fs.existsSync(vite)) {
  log('parity.baseline.install', { path: args.worktree })
  if (process.platform === 'win32') {
    run('cmd.exe', ['/d', '/c', 'npm ci --no-audit --no-fund'], { cwd: args.worktree })
  } else {
    run('npm', ['ci', '--no-audit', '--no-fund'], { cwd: args.worktree })
  }
}

// Serve a production build, not the dev server: the dev server can reload the page while it
// optimizes dependencies on a cold start, which shifts the paused clock and breaks traces.
// The build goes outside the worktree so the checkout stays clean.
fs.mkdirSync(args.out, { recursive: true })
const output = fs.mkdtempSync(path.join(path.resolve(args.out), 'baseline-'))
const dist = path.join(output, 'original-dist')
log('parity.baseline.build', { commit: baseline, out: dist })
run(process.execPath, [vite, 'build', '--outDir', dist, '--emptyOutDir', '--logLevel', 'warn'], { cwd: args.worktree })

const url = `http://127.0.0.1:${args.port}/`
log('parity.baseline.serve', { url, commit: baseline })
const server = spawn(process.execPath, [vite, 'preview', '--outDir', dist, '--host', '127.0.0.1', '--port', args.port, '--strictPort'], {
  cwd: args.worktree,
  stdio: ['ignore', 'pipe', 'pipe'],
  env: { ...process.env, NO_COLOR: '1', FORCE_COLOR: '0' },
})
let serverLog = ''
// Color codes are stripped so the ready check sees the plain URL whatever the terminal.
const plain = data => String(data).replace(/\x1b\[[0-9;]*m/g, '')
server.stdout.on('data', data => { serverLog += plain(data) })
server.stderr.on('data', data => { serverLog += plain(data) })
// Stop the preview server when the gate is interrupted, not only when it finishes.
for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => {
    server.kill()
    log('parity.baseline.interrupted', { signal })
    process.exit(130)
  })
}

try {
  for (let i = 0; !serverLog.includes(url); i++) {
    if (server.exitCode !== null || i === 120) throw new Error(`The baseline app did not start.\n${serverLog}`)
    await delay(500)
  }
  const execute = promisify(execFile)
  const check = async (name, ...flags) => {
    const command = [path.join(import.meta.dirname, name), ...flags]
    if (!args.parallel) return run(process.execPath, command)
    try {
      const { stdout, stderr } = await execute(process.execPath, command)
      process.stdout.write(stdout)
      process.stderr.write(stderr)
    } catch (error) {
      process.stdout.write(error.stdout ?? '')
      process.stderr.write(error.stderr ?? '')
      throw error
    }
  }
  const goldens = () => check('goldens.mjs', '--a', args.worktree, '--b', args.worktree, '--out', output)
  const trace = suffix => check('trace.mjs', '--url', url, '--out', path.join(output, `trace-${suffix}`))
  if (args.parallel) {
    // Fixed-clock traces have separate browsers and output directories.
    const results = await Promise.allSettled([goldens(), trace('a'), trace('b')])
    const failures = results.filter(result => result.status === 'rejected').map(result => result.reason)
    if (failures.length) throw new AggregateError(failures, 'Parity recordings failed.')
  } else {
    await goldens()
    await trace('a')
    await trace('b')
  }
  await check('trace.mjs', '--a', path.join(output, 'trace-a'), '--b', path.join(output, 'trace-b'))
  // Screenshot rasterization stays serial so CPU contention cannot shift pixels.
  await check('capture.mjs', '--url', url, '--out', path.join(output, 'run-a'))
  await check('capture.mjs', '--url', url, '--out', path.join(output, 'run-b'))
  await check('compare.mjs', '--a', path.join(output, 'run-a'), '--b', path.join(output, 'run-b'), '--max-pixels', '0')
  log('parity.baseline.gate', { passed: true, commit: baseline, out: output })
} finally {
  server.kill()
}
