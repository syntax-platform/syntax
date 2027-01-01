// Makes the one file a release is: syntax-mcp.tgz, with the MCP, the course rules it was tested with, and its two cards.
// A course server installs it as it is, so two versions can run side by side, each with its own rules.
//   npm run release            writes release/syntax-mcp.tgz
import { execFileSync } from 'node:child_process'
import { cpSync, globSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('..', import.meta.url))
const out = path.join(root, 'release')
const stage = path.join(out, 'package')
const rules = path.join(stage, 'node_modules/@syntax-platform/course')
const run = (cwd, ...args) => execFileSync('npm', args, { cwd, stdio: ['ignore', 'pipe', 'inherit'], encoding: 'utf8' })
const read = file => JSON.parse(readFileSync(path.join(root, file), 'utf8'))
/** What npm needs to know of a package that is installed, without what only its own repository uses. */
const manifest = (folder, { scripts: _s, devDependencies: _d, workspaces: _w, private: _p, ...about }) =>
  writeFileSync(path.join(folder, 'package.json'), JSON.stringify(about, null, 2) + '\n')

rmSync(out, { recursive: true, force: true })
rmSync(path.join(root, 'dist'), { recursive: true, force: true })
run(path.join(root, 'course'), 'run', '-s', 'build')
run(root, 'run', '-s', 'build')
mkdirSync(rules, { recursive: true })
for (const name of ['dist', 'apps', 'directions', 'skills', 'card.html', 'questions.html', 'README.md', 'LICENSE', 'THIRD-PARTY-NOTICES.md']) cpSync(path.join(root, name), path.join(stage, name), { recursive: true })
const [mcp, course] = [read('package.json'), read('course/package.json')]
const courseDir = path.join(root, 'course')
for (const name of ['LICENSE', ...globSync(course.files, { cwd: courseDir })]) {
  cpSync(path.join(courseDir, name), path.join(rules, name), { recursive: true })
}
manifest(rules, course)
// The rules' own needs become the package's, so that npm installs them beside it.
manifest(stage, { ...mcp, dependencies: { ...course.dependencies, ...mcp.dependencies } })
const [{ filename, size }] = JSON.parse(run(stage, 'pack', '--json', '--pack-destination', out))
renameSync(path.join(out, filename), path.join(out, 'syntax-mcp.tgz'))
rmSync(stage, { recursive: true })
console.log(`${mcp.name} ${mcp.version}: release/syntax-mcp.tgz, ${Math.round(size / 1024)} KB`)
