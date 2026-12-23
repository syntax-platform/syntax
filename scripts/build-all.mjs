// Runs the full Syntax build in parallel:
// 1. Clears dist/
// 2. Runs tsc -b, build:website (into a temp staging dir), vite build (dist/app), and build:mcp-app (dist/mcp-app) in parallel
// 3. Moves staged website files into dist/ without touching dist/app or dist/mcp-app
// 4. Puts Classic beside the app when SYNTAX_CLASSIC names its file (scripts/classic.mjs)
// 5. Runs scripts/check-build.mjs
import { spawn } from 'node:child_process'
import { cpSync, existsSync, readdirSync, renameSync, rmSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)))
const distDir = path.join(root, 'dist')
const websiteStage = path.join(root, '.dist-website-stage')
const tscBin = path.join(root, 'node_modules', 'typescript', 'bin', 'tsc')
const viteBin = path.join(root, 'node_modules', 'vite', 'bin', 'vite.js')

function run(label, cmd, args) {
  return new Promise((resolve, reject) => {
    const start = performance.now()
    const child = spawn(cmd, args, {
      cwd: root,
      stdio: ['ignore', 'pipe', 'pipe'],
      env: process.env,
    })
    let out = ''
    let err = ''
    child.stdout.on('data', chunk => { out += chunk })
    child.stderr.on('data', chunk => { err += chunk })
    child.on('error', reject)
    child.on('close', code => {
      const secs = ((performance.now() - start) / 1000).toFixed(2)
      if (code === 0) {
        if (out.trim()) process.stdout.write(`[${label}] ${secs}s\n${out.trimEnd()}\n`)
        else process.stdout.write(`[${label}] ${secs}s\n`)
        resolve()
      } else {
        if (out.trim()) process.stdout.write(`[${label}] stdout:\n${out.trimEnd()}\n`)
        if (err.trim()) process.stderr.write(`[${label}] stderr:\n${err.trimEnd()}\n`)
        reject(new Error(`${label} failed with exit code ${code} (${secs}s)`))
      }
    })
  })
}

async function main() {
  const totalStart = performance.now()
  rmSync(distDir, { recursive: true, force: true })
  rmSync(websiteStage, { recursive: true, force: true })

  try {
    await Promise.all([
      run('tsc', process.execPath, [tscBin, '-b']),
      run('website', process.execPath, ['website/scripts/astro.mjs', 'build', '--root', 'website', '--outDir', websiteStage]),
      run('app', process.execPath, [viteBin, 'build']),
      run('mcp-app', process.execPath, [viteBin, 'build', '--config', 'vite.mcp-app.config.ts']).then(() => {
        renameSync(path.join(distDir, 'mcp-app', 'app.html'), path.join(distDir, 'mcp-app', 'course-window-1.html'))
      }),
    ])

    if (existsSync(websiteStage)) {
      for (const entry of readdirSync(websiteStage)) {
        if (entry === 'app' || entry === 'mcp-app') {
          throw new Error(`Website build produced reserved directory "${entry}" that conflicts with app/mcp-app output.`)
        }
        const from = path.join(websiteStage, entry)
        const to = path.join(distDir, entry)
        try {
          renameSync(from, to)
        } catch {
          cpSync(from, to, { recursive: true })
          rmSync(from, { recursive: true, force: true })
        }
      }
    }

    const classic = process.env.SYNTAX_CLASSIC
    if (classic) await run('classic', process.execPath, ['scripts/classic.mjs', 'place', classic, path.join(distDir, 'app')])
    await run('check-build', process.execPath, ['scripts/check-build.mjs'])
    console.log(`build-all: done in ${((performance.now() - totalStart) / 1000).toFixed(2)}s`)
  } finally {
    rmSync(websiteStage, { recursive: true, force: true })
  }
}

main().catch(err => {
  console.error(err.message ?? err)
  process.exit(1)
})
