// Makes a fresh checkout ready to run: every package and the course rules. T3 Code runs it for each new thread's
// worktree (t3.json). Where another checkout on this computer already holds the same packages, they are copied from
// there: on a Mac that takes seconds and no disk space. Running it again only does what is missing.
import { spawnSync } from 'node:child_process'
import { existsSync, readFileSync, rmSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('..', import.meta.url))
const FOLDERS = ['.', 'packages/course', 'packages/mcp', 'server']

function run(command, args, cwd = root) {
  const done = spawnSync(command, args, { cwd, stdio: 'inherit' })
  if (done.status !== 0) throw new Error(`${command} ${args.join(' ')} failed in ${path.relative(root, cwd) || 'the top folder'}.`)
}
const json = file => (existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : null)
/** Whether what is installed in a checkout's folder is what this checkout's lock file names, package by package. */
function holds(checkout, folder, wanted) {
  const installed = json(path.join(checkout, folder, 'node_modules/.package-lock.json'))?.packages
  if (!installed) return false
  const same = (one, other) => one?.version === other?.version && one?.integrity === other?.integrity && one?.resolved === other?.resolved
  return Object.entries(installed).every(([name, one]) => same(one, wanted[name]))
    && Object.entries(wanted).every(([name, one]) => !name.startsWith('node_modules/') || one.optional || one.peer || name in installed)
}
const others = (spawnSync('git', ['worktree', 'list', '--porcelain'], { cwd: root, encoding: 'utf8' }).stdout ?? '')
  .split('\n').filter(line => line.startsWith('worktree ')).map(line => line.slice('worktree '.length))
  .filter(checkout => path.resolve(checkout) !== path.resolve(root) && existsSync(checkout))

/** Copies without taking room where the disk can (Mac, some Linux). False leaves nothing behind. */
function copyFrom(checkout, folder) {
  const [from, to] = [checkout, root].map(one => path.join(one, folder, 'node_modules'))
  const how = process.platform === 'darwin' ? ['-c', '-R'] : ['--reflink=always', '-R']
  const copied = spawnSync('cp', [...how, from, to], { stdio: 'ignore' }).status === 0
  // What a tool worked out for the other checkout.
  for (const own of copied ? ['.vite', '.vite-temp', '.experimental-vitest-cache'] : ['']) rmSync(path.join(to, own), { recursive: true, force: true })
  return copied
}

for (const folder of FOLDERS) {
  const wanted = json(path.join(root, folder, 'package-lock.json'))?.packages
  if (!wanted || holds(root, folder, wanted)) continue
  rmSync(path.join(root, folder, 'node_modules'), { recursive: true, force: true })
  const from = others.find(checkout => holds(checkout, folder, wanted))
  const name = folder === '.' ? 'the app' : folder
  if (from && copyFrom(from, folder)) console.log(`Packages of ${name}: copied from ${from}`)
  else {
    console.log(`Packages of ${name}: installing`)
    run('npm', ['ci', '--ignore-scripts', '--no-audit', '--no-fund'], path.join(root, folder))
  }
}
run(process.execPath, ['scripts/courses.mjs'])
run(process.execPath, ['scripts/simulations.mjs'])
run('npm', ['run', '-s', 'build'], path.join(root, 'packages/course'))
console.log('Syntax is ready. npm run dev opens it.')
