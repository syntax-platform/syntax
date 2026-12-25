// The MCP as a project of its own: its code (packages/mcp), the course rules it uses (packages/course) and the built
// card, in one folder that installs, tests and packs by itself. stable.mjs packs Stable's from it, and a merge to main
// puts it in syntax-platform/syntax-mcp, where people read it. Nothing is written there by hand.
//   node scripts/mcp/alone.mjs <folder>            writes it there; a clone keeps its own .git and .github
//   node scripts/mcp/alone.mjs <clone> --push      commits what changed, naming the Syntax commit, and pushes main
import { execFileSync } from 'node:child_process'
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../..', import.meta.url))
const MCP = ['README.md', 'LICENSE', 'THIRD-PARTY-NOTICES.md', 'apps', 'card.html', 'scripts', 'src', 'test', 'tsconfig.json', 'tsconfig.build.json']
const RULES = ['README.md', 'LICENSE', 'NOTICE', 'directions', 'skills', 'src', 'tsconfig.json']
const read = file => JSON.parse(readFileSync(path.join(root, file), 'utf8'))
const git = (cwd, ...args) => execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] }).trim()

export function writeAlone(out) {
  if (!existsSync(path.join(root, 'packages/mcp/card.html'))) throw new Error('The card is not built. Run npm run build:mcp-app first.')
  mkdirSync(out, { recursive: true })
  const put = (from, names, to) => {
    for (const name of names) {
      rmSync(path.join(to, name), { recursive: true, force: true })
      cpSync(path.join(root, from, name), path.join(to, name), { recursive: true })
    }
  }
  const json = (file, about) => writeFileSync(path.join(out, file), JSON.stringify(about, null, 2) + '\n')
  rmSync(path.join(out, 'course'), { recursive: true, force: true })
  put('packages/mcp', MCP, out)
  put('packages/course', RULES, path.join(out, 'course'))
  writeFileSync(path.join(out, '.gitignore'), 'node_modules/\ndist/\nrelease/\n')

  const rules = read('packages/course/package.json')
  delete rules.devDependencies.vitest
  json('course/package.json', { ...rules, private: true, scripts: { build: rules.scripts.build, prepare: rules.scripts.prepare } })
  const { private: _, ...mcp } = read('packages/mcp/package.json')
  json('package.json', {
    ...mcp,
    exports: Object.fromEntries(Object.entries(mcp.exports).map(([name, file]) => {
      const built = file.replace('./src/', './dist/').replace(/\.ts$/, '')
      return [name, { types: `${built}.d.ts`, default: `${built}.js` }]
    })),
    files: ['dist', 'apps', 'card.html', 'THIRD-PARTY-NOTICES.md'],
    scripts: { ...mcp.scripts, build: 'tsc -p tsconfig.build.json', release: 'node scripts/pack.mjs' },
    workspaces: ['course'],
    // The exact rules it goes with, so npm never fetches an older copy of them in their place.
    dependencies: { ...mcp.dependencies, [rules.name]: rules.version },
    bundleDependencies: [rules.name],
  })
  execFileSync('npm', ['install', '--package-lock-only', '--ignore-scripts', '--no-audit', '--no-fund'], { cwd: out, stdio: ['ignore', 'ignore', 'inherit'] })
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (!process.argv[2]) throw new Error('Say which folder.')
  const out = path.resolve(process.argv[2])
  if (!process.argv.includes('--push')) writeAlone(out)
  else {
    git(out, 'add', '-A')
    if (!git(out, 'diff', '--cached', '--name-only')) console.log('Nothing sent: syntax-mcp is the same.')
    else {
      git(out, '-c', 'user.name=Syntax', '-c', 'user.email=noreply@syntax1.one', 'commit', '-qm', 'chore: take the MCP from Syntax', '-m', `Syntax-Commit: ${git(root, 'rev-parse', 'HEAD')}`)
      git(out, 'push', 'origin', 'HEAD:refs/heads/main')
      console.log(git(out, 'show', '--stat', '--format=Sent %h', 'HEAD'))
    }
  }
}
