// The MCP lives in syntax-platform/syntax-mcp. Two things in it are made here: the rules a course is checked by
// (packages/course) and the card (src/site/create/aiWindow). This puts today's into a clone of it.
//   node scripts/mcp/send-rules.mjs <clone>            writes them there
//   node scripts/mcp/send-rules.mjs <clone> --push     commits what changed, naming the Syntax commit, and pushes main
import { execFileSync } from 'node:child_process'
import { cpSync, existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../..', import.meta.url))
const out = path.resolve(process.argv[2] ?? '')
if (!process.argv[2] || !existsSync(path.join(out, 'scripts/pack.mjs'))) throw new Error('Say where the clone of syntax-mcp is.')
const git = (cwd, ...args) => execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] }).trim()

if (process.argv.includes('--push')) {
  git(out, 'add', 'course', 'card.html', 'package.json', 'package-lock.json')
  if (!git(out, 'diff', '--cached', '--name-only')) console.log('Nothing sent: syntax-mcp has these rules and this card.')
  else {
    git(out, '-c', 'user.name=Syntax', '-c', 'user.email=noreply@syntax1.one', 'commit', '-qm', 'chore: take the course rules and the card from Syntax', '-m', `Syntax-Commit: ${git(root, 'rev-parse', 'HEAD')}`)
    git(out, 'push', 'origin', 'HEAD:refs/heads/main')
    console.log(git(out, 'show', '--stat', '--format=Sent %h', 'HEAD'))
  }
} else {
  const card = path.join(root, 'dist/mcp-app/course-window-1.html')
  if (!existsSync(card)) throw new Error('The card is not built. Run npm run build:mcp-app first.')
  cpSync(card, path.join(out, 'card.html'))
  rmSync(path.join(out, 'course'), { recursive: true, force: true })
  for (const name of ['README.md', 'LICENSE', 'NOTICE', 'directions', 'skills', 'src', 'tsconfig.json']) {
    cpSync(path.join(root, 'packages/course', name), path.join(out, 'course', name), { recursive: true })
  }
  const about = JSON.parse(readFileSync(path.join(root, 'packages/course/package.json'), 'utf8'))
  delete about.devDependencies.vitest
  about.private = true
  about.scripts = { build: about.scripts.build, prepare: about.scripts.prepare }
  writeFileSync(path.join(out, 'course/package.json'), JSON.stringify(about, null, 2) + '\n')
  // The MCP names the exact rules it goes with, so npm never fetches an older copy of them in their place.
  const mcp = path.join(out, 'package.json')
  const its = JSON.parse(readFileSync(mcp, 'utf8'))
  its.dependencies['@syntax-platform/course'] = about.version
  writeFileSync(mcp, JSON.stringify(its, null, 2) + '\n')
  execFileSync('npm', ['install', '--package-lock-only', '--ignore-scripts', '--no-audit', '--no-fund'], { cwd: out, stdio: ['ignore', 'ignore', 'inherit'] })
}
