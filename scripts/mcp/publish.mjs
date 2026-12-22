// Puts the MCP in its own repository, syntax-platform/syntax-mcp, from the code here. .github/workflows/mcp.yml runs
// it; nothing is edited there by hand.
//   node scripts/mcp/publish.mjs pack <clone> <main|stable> [version]   writes the published form over the clone
//   node scripts/mcp/publish.mjs send <clone> <main|stable> [version]   commits it, naming the Syntax commit, and pushes
// `send --dry-run` commits and stops there.
import { execFileSync } from 'node:child_process'
import { cpSync, existsSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../..', import.meta.url))
const here = (...parts) => path.join(root, ...parts)
const readJson = file => JSON.parse(readFileSync(file, 'utf8'))
const writeJson = (file, value) => writeFileSync(file, JSON.stringify(value, null, 2) + '\n')
const git = (cwd, ...args) => execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] }).trim()

/** What the MCP is made of. .github/workflows/mcp.yml watches the same folders. */
const SOURCES = ['packages/mcp', 'packages/course', 'src/site/create/aiWindow', 'server/src/mcp.ts', 'server/src/mcp']

/** The merged pull requests that touched the MCP, newest first, in their own words. */
export function changelog(merges) {
  const days = new Map()
  for (const { date, subject, body } of merges) {
    const number = /^Merge pull request #(\d+)/.exec(subject)?.[1]
    const title = body.trim().split('\n')[0]?.replace(/^\w+(\([^)]*\))?!?: */, '')
    if (!number || !title) continue
    days.set(date, [...days.get(date) ?? [], `- ${title[0].toUpperCase()}${title.slice(1)} ([#${number}](https://github.com/syntax-platform/syntax/pull/${number}))`])
  }
  return `# Changelog\n\nEach line is a pull request in the Syntax repository that changed this package.\n${[...days].map(([date, lines]) => `\n## ${date}\n\n${lines.join('\n')}\n`).join('')}`
}

function pack(out, channel, version) {
  const card = here('dist/mcp-app/course-window-1.html')
  if (!existsSync(card)) throw new Error('The card is not built. Run npm run build:mcp-app first.')
  for (const name of readdirSync(out)) if (name !== '.git') rmSync(path.join(out, name), { recursive: true })

  for (const name of ['README.md', 'src', 'test', 'tsconfig.json']) cpSync(here('packages/mcp', name), path.join(out, name), { recursive: true })
  for (const name of ['README.md', 'LICENSE', 'NOTICE', 'directions', 'skills', 'src', 'tsconfig.json']) {
    cpSync(here('packages/course', name), path.join(out, 'course', name), { recursive: true })
  }
  cpSync(here('packages/course/LICENSE'), path.join(out, 'LICENSE'))
  cpSync(here('THIRD-PARTY-NOTICES.md'), path.join(out, 'THIRD-PARTY-NOTICES.md'))
  cpSync(card, path.join(out, 'card.html'))
  writeFileSync(path.join(out, '.gitignore'), 'node_modules/\ncourse/dist/\n')
  // 0cecb74a is the first pull request after main was joined back together, and what Stable 0.2.1 runs.
  writeFileSync(path.join(out, 'CHANGELOG.md'), changelog(
    git(root, 'log', '--first-parent', '-m', '--format=%cs%x1f%s%x1f%b%x1e', '0cecb74a^..HEAD', '--', ...SOURCES).split('\x1e').filter(entry => entry.trim())
      .map(entry => entry.trim().split('\x1f')).map(([date, subject, body = '']) => ({ date, subject, body })),
  ))

  const course = readJson(here('packages/course/package.json'))
  delete course.devDependencies.vitest
  course.private = true
  course.scripts = { build: course.scripts.build, prepare: course.scripts.prepare }
  writeJson(path.join(out, 'course/package.json'), course)

  const { name, version: _, ...mcp } = readJson(here('packages/mcp/package.json'))
  writeJson(path.join(out, 'package.json'), {
    name, version: version || '0.0.0-main', ...mcp,
    repository: { type: 'git', url: 'git+https://github.com/syntax-platform/syntax-mcp.git' },
    workspaces: ['course'],
    dependencies: { ...mcp.dependencies, '@syntax-platform/course': course.version },
    syntax: { channel: channel === 'stable' ? 'stable' : 'beta' },
  })
  // Starting from the lock files the code was tested with keeps every version in them.
  const lock = readJson(here('packages/mcp/package-lock.json'))
  lock.packages['node_modules/@syntax-platform/course'].resolved = 'course'
  lock.packages.course = lock.packages['../course']
  delete lock.packages['../course']
  for (const [at, entry] of Object.entries(readJson(here('packages/course/package-lock.json')).packages)) {
    if (at) lock.packages[`course/${at}`] = entry
  }
  writeJson(path.join(out, 'package-lock.json'), lock)
  execFileSync('npm', ['install', '--package-lock-only', '--ignore-scripts', '--no-audit', '--no-fund'], { cwd: out, stdio: ['ignore', 'ignore', 'inherit'] })
}

function send(out, branch, version, dryRun) {
  const sha = git(root, 'rev-parse', 'HEAD')
  // An older run that finishes late must not put older code back. The first Stable starts from `main`, so it has none before it.
  const begun = git(out, 'branch', '-r', '--list', `origin/${branch}`)
  const before = begun && git(out, 'log', '-1', '--format=%(trailers:key=Syntax-Commit,valueonly)', `origin/${branch}`)
  if (before && git(root, 'merge-base', before, sha) !== before) {
    return console.log(`Nothing sent: ${branch} already has Syntax ${before.slice(0, 8)}, which is newer than ${sha.slice(0, 8)}.`)
  }
  git(out, 'add', '-A')
  if (!git(out, 'status', '--porcelain')) return console.log(`Nothing sent: ${branch} already has this MCP.`)
  const [subject, ...rest] = git(root, 'log', '-1', '--format=%B').split('\n')
  const title = /^Merge pull request/.test(subject) ? rest.find(line => line.trim()) ?? subject : subject
  git(out, '-c', 'user.name=Syntax', '-c', 'user.email=noreply@syntax1.one', 'commit', '-q',
    '-m', version ? `Syntax ${version}` : title, '-m', `Syntax-Commit: ${sha}`)
  const tag = version && `v${version}`
  if (tag) git(out, 'tag', tag)
  console.log(git(out, 'show', '--stat', '--format=%H%n%B', 'HEAD'))
  if (dryRun) return console.log(`Dry run: nothing was pushed to ${branch}${tag ? `, and ${tag} was not made` : ''}.`)
  git(out, 'push', 'origin', `HEAD:refs/heads/${branch}`, ...(tag ? [`refs/tags/${tag}`] : []))
  console.log(`Sent to ${branch}.`)
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [, , doing, folder, branch, ...more] = process.argv
  const dryRun = more.includes('--dry-run')
  const version = more.find(word => /^\d+\.\d+\.\d+$/.test(word))
  if (!['pack', 'send'].includes(doing) || !folder || !['main', 'stable'].includes(branch)) throw new Error('Usage: publish.mjs pack|send <clone> main|stable [version] [--dry-run]')
  if (branch === 'stable' && !version) throw new Error('Stable needs its version, such as 0.3.0.')
  const out = path.resolve(folder)
  if (!existsSync(path.join(out, '.git'))) throw new Error(`${out} is not a clone of syntax-mcp.`)
  if (doing === 'pack') pack(out, branch, version)
  else send(out, branch, version, dryRun)
}
