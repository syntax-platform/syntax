// The MCP as a project of its own: its code (packages/mcp), the course rules it uses (packages/course) and the two
// built cards, in one folder that installs, tests and packs by itself. A merge to main
// puts it in syntax-platform/syntax-mcp, where people read it. Nothing is written there by hand: what only the copy has,
// the note at its top and its .github, is in scripts/mcp/copy.
//   node scripts/mcp/alone.mjs <folder>            writes it in an empty folder, or in a clone of syntax-mcp
//   node scripts/mcp/alone.mjs <clone> --push      commits what changed, naming the Syntax commit, and pushes main
import { execFileSync } from 'node:child_process'
import { cpSync, existsSync, globSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../..', import.meta.url))
const MCP = ['README.md', 'LICENSE', 'THIRD-PARTY-NOTICES.md', 'apps', 'directions', 'skills', 'card.html', 'questions.html', 'scripts', 'src', 'test', 'tsconfig.json', 'tsconfig.build.json']
const RULES = ['LICENSE', 'src', 'tsconfig.json']
const read = file => JSON.parse(readFileSync(path.join(root, file), 'utf8'))
const git = (cwd, ...args) => execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] }).trim()

export function writeAlone(out) {
  if (!['card.html', 'questions.html'].every(card => existsSync(path.join(root, 'packages/mcp', card)))) throw new Error('The cards are not built. Run npm run build:mcp-app first.')
  mkdirSync(out, { recursive: true })
  if (readdirSync(out).length) {
    if (!existsSync(path.join(out, '.git')) || !/[/:]syntax-platform\/syntax-mcp(\.git)?$/.test(git(out, 'remote', 'get-url', 'origin'))) throw new Error(`${out} is neither empty nor a clone of syntax-mcp.`)
    // What Syntax no longer sends does not stay behind in the copy.
    git(out, 'rm', '-rqf', '--ignore-unmatch', '.')
  }
  const put = (from, names, to) => {
    for (const name of names) cpSync(path.join(root, from, name), path.join(to, name), { recursive: true })
  }
  const json = (file, about) => writeFileSync(path.join(out, file), JSON.stringify(about, null, 2) + '\n')
  put('packages/mcp', MCP, out)
  const assets = globSync(read('packages/course/package.json').files.filter(file => file !== 'dist'), { cwd: path.join(root, 'packages/course') })
  put('packages/course', [...RULES, ...assets], path.join(out, 'course'))
  put('scripts/mcp/copy', ['.github'], out)
  const note = (readme, banner) => {
    const words = readFileSync(path.join(root, 'scripts/mcp/copy', banner), 'utf8').replaceAll('COMMIT', git(root, 'rev-parse', '--short=10', 'HEAD'))
    writeFileSync(path.join(out, readme), `${words}\n${readFileSync(path.join(out, readme), 'utf8')}`)
  }
  note('README.md', 'banner.md')
  note('course/README.md', 'course-banner.md')
  writeFileSync(path.join(out, '.gitignore'), 'node_modules/\ndist/\nrelease/\n')

  const rules = read('packages/course/package.json')
  delete rules.devDependencies.vitest
  json('course/package.json', { ...rules, private: true, scripts: { build: rules.scripts.prepare, prepare: rules.scripts.prepare } })
  const { private: _, ...mcp } = read('packages/mcp/package.json')
  json('package.json', {
    ...mcp,
    exports: Object.fromEntries(Object.entries(mcp.exports).map(([name, file]) => {
      const built = file.replace('./src/', './dist/').replace(/\.ts$/, '')
      return [name, { types: `${built}.d.ts`, default: `${built}.js` }]
    })),
    files: ['dist', 'apps', 'directions', 'skills', 'card.html', 'questions.html', 'THIRD-PARTY-NOTICES.md'],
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
    // The commit it was copied from is no change by itself.
    if (!git(out, 'diff', '--cached', '--shortstat', '-I', '^> Copied from Syntax at ')) console.log('Nothing sent: syntax-mcp is the same.')
    else {
      git(out, '-c', 'user.name=Syntax', '-c', 'user.email=noreply@syntax1.one', 'commit', '-qm', 'chore: take the MCP from Syntax', '-m', `Syntax-Commit: ${git(root, 'rev-parse', 'HEAD')}`)
      git(out, 'push', 'origin', 'HEAD:refs/heads/main')
      console.log(git(out, 'show', '--stat', '--format=Sent %h', 'HEAD'))
    }
  }
}
