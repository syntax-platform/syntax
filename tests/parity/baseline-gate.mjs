// S0 gate: the original app (tag baseline-original) must match itself pixel for pixel across two
// independent captures. Proves the harness is deterministic before anything is compared with it.
//
//   node tests/parity/baseline-gate.mjs [--worktree ../syntax-baseline] [--port 5190]
//
// Creates the baseline worktree if needed, installs its dependencies, serves it with Vite,
// captures twice, and compares the runs with zero allowed differing pixels.
import { execFileSync, spawn, spawnSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { parseArgs } from 'node:util'
import { setTimeout as delay } from 'node:timers/promises'

const repo = path.resolve(import.meta.dirname, '../..')
const { values: args } = parseArgs({
  options: {
    worktree: { type: 'string', default: path.resolve(repo, '..', 'syntax-baseline') },
    port: { type: 'string', default: '5190' },
    out: { type: 'string', default: path.join(repo, '.parity') },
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

const url = `http://127.0.0.1:${args.port}/`
log('parity.baseline.serve', { url, commit: baseline })
const server = spawn(process.execPath, [vite, '--host', '127.0.0.1', '--port', args.port, '--strictPort'], {
  cwd: args.worktree,
  stdio: ['ignore', 'pipe', 'pipe'],
})
let serverLog = ''
server.stdout.on('data', data => { serverLog += data })
server.stderr.on('data', data => { serverLog += data })

try {
  for (let i = 0; !serverLog.includes(url); i++) {
    if (server.exitCode !== null || i === 120) throw new Error(`The baseline app did not start.\n${serverLog}`)
    await delay(500)
  }
  fs.mkdirSync(args.out, { recursive: true })
  const output = fs.mkdtempSync(path.join(path.resolve(args.out), 'baseline-'))
  const capture = dir => run(process.execPath, [path.join(import.meta.dirname, 'capture.mjs'), '--url', url, '--out', dir])
  const runA = path.join(output, 'run-a')
  const runB = path.join(output, 'run-b')
  capture(runA)
  capture(runB)
  run(process.execPath, [path.join(import.meta.dirname, 'compare.mjs'), '--a', runA, '--b', runB, '--max-pixels', '0'])
  log('parity.baseline.gate', { passed: true, commit: baseline })
} finally {
  server.kill()
}
