#!/usr/bin/env node
// Installs and builds only what the course server needs to typecheck and test.
// The website's packages stay out. Two MCP tests read one site file, and that file
// only imports the course package, which is linked at the repository root for them.
import { spawn } from 'node:child_process'
import { mkdirSync, rmSync, symlinkSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('..', import.meta.url))
const courseDir = join(root, 'packages/course')

function run(command, args, cwd = root) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { cwd, stdio: 'inherit' })
    child.on('exit', code => {
      if (code === 0) resolve()
      else reject(new Error(`${command} ${args.join(' ')} failed (${code}).`))
    })
    child.on('error', reject)
  })
}

function linkCourse() {
  const destDir = join(root, 'node_modules/@syntax-platform')
  const dest = join(destDir, 'course')
  mkdirSync(destDir, { recursive: true })
  rmSync(dest, { recursive: true, force: true })
  symlinkSync(courseDir, dest)
}

await run('node', ['scripts/courses.mjs'])
await Promise.all([
  run('npm', ['ci', '--ignore-scripts', '--no-audit', '--no-fund'], courseDir).then(() =>
    run('npm', ['run', 'build'], courseDir),
  ),
  run('npm', ['ci', '--ignore-scripts', '--no-audit', '--no-fund'], join(root, 'packages/mcp')),
  run('npm', ['ci', '--ignore-scripts', '--no-audit', '--no-fund'], join(root, 'server')),
])
linkCourse()
