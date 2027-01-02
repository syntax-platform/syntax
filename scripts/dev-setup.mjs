// What this checkout's Dev shows, how its settings are, and which courses are in it. It is kept in .syntax-dev/shown/, so
// it is one checkout's own, outlasts every state and account, and is never committed.
//
// `npm run dev` prints it as it starts and hands it to each page, which takes it on before it draws (core/dev/setUpPage.ts).
// A change is told to every page of a running Dev, which opens again with it. What can be chosen is the list in src/site/core/choices.ts.
//
//   npm run dev:set                       everything that can be chosen, and how it is now
//   npm run dev:set theme dark            one of them
//   npm run dev:set versionSwitch on theme dark
//   npm run dev:set reset                 all of it back to how it starts
//   npm run dev:course my.syntax          put a course in (scripts/dev-course.mjs)
import { execFile } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, watch, writeFileSync } from 'node:fs'
import { networkInterfaces } from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'
import { fromWords, inWords, isChoice, LABS, optionsOf, PARTS, SETTINGS, startOf } from '../src/site/core/choices.ts'
import { devHomeDir, devOrigin } from './dev-home.mjs'

const SETUP_PATH = '/__syntax-dev/setup'
const COURSES_PATH = '/__syntax-dev/courses/'
const MADE_PATH = '/__syntax-dev/made/'
const ABOUT_PATH = '/__syntax-dev/about'
const VOICE_PATH = '/__syntax-dev/voice'

const shownDir = root => path.join(devHomeDir(root), 'shown')
const choicesFile = root => path.join(shownDir(root), 'choices.json')
/** How a course was made, beside the courses and never in one: {"plan"} from its own file, {"trail"} from a server. */
const madeDir = root => path.join(shownDir(root), 'made')
const madeFile = (root, id) => path.join(madeDir(root), `${id}.json`)
const coursesDir = root => path.join(shownDir(root), 'courses')
/** An id that is safe as a file's name. The checker allows no other. */
const isCourseId = id => /^[a-z0-9][a-z0-9-]*$/i.test(id)
const courseFile = (root, id) => path.join(coursesDir(root), `${id}.syntax`)

/** What was chosen, without anything that has since left the list. */
export function readChosen(root) {
  try {
    const kept = Object.entries(JSON.parse(readFileSync(choicesFile(root), 'utf8')))
    return Object.fromEntries(kept.filter(([id, to]) => isChoice(id) && fromWords(id, inWords(to)) === to))
  } catch {
    return {}
  }
}

/** Keeps a choice, given in words. How it starts is no choice, so it goes on following the list. */
export function choose(root, id, words) {
  const chosen = readChosen(root)
  delete chosen[id]
  const to = fromWords(id, words)
  if (to !== startOf(id)) chosen[id] = to
  mkdirSync(shownDir(root), { recursive: true })
  writeFileSync(choicesFile(root), `${JSON.stringify(chosen, null, 2)}\n`)
}

const chooseNothing = root => rmSync(choicesFile(root), { force: true })

export function putCourse(root, course, made = {}) {
  mkdirSync(coursesDir(root), { recursive: true })
  mkdirSync(madeDir(root), { recursive: true })
  writeFileSync(madeFile(root, course.id), JSON.stringify(made))
  writeFileSync(courseFile(root, course.id), JSON.stringify(course))
}

export function takeCourseOut(root, id) {
  if (!isCourseId(id) || !existsSync(courseFile(root, id))) return false
  rmSync(courseFile(root, id))
  rmSync(madeFile(root, id), { force: true })
  return true
}

/** The courses put in, each by the text of its file. */
export function readCourses(root) {
  if (!existsSync(coursesDir(root))) return {}
  const files = readdirSync(coursesDir(root)).filter(name => name.endsWith('.syntax')).sort()
  return Object.fromEntries(files.map(name => [name.slice(0, -'.syntax'.length), readFileSync(path.join(coursesDir(root), name), 'utf8')]))
}

/** What a page is given. A course is named by a mark that changes with it, and the page asks for those it has not had. */
const forPage = root => ({
  chosen: readChosen(root),
  courses: Object.fromEntries(Object.entries(readCourses(root)).map(([id, text]) => [id, createHash('sha256').update(text).digest('hex').slice(0, 12)])),
})

/** Everything that can be chosen and how it is now, in lines to print. */
export function choicesInLines(root) {
  const chosen = readChosen(root)
  const wide = Math.max(...[PARTS, LABS, SETTINGS].flatMap(list => Object.keys(list).map(id => id.length)))
  const rows = list => Object.entries(list).map(([id, { title }]) => {
    const others = optionsOf(id).join(', ')
    return `    ${id.padEnd(wide)}  ${inWords(chosen[id] ?? startOf(id)).padEnd(6)}  ${title}${others === 'on, off' ? '' : ` (${others})`}${id in chosen ? '  *' : ''}`
  })
  return [
    '  Parts of some versions', ...rows(PARTS), '  Labs', ...rows(LABS), '  Settings', ...rows(SETTINGS),
    ...(Object.keys(chosen).length ? ['  * chosen for this checkout. npm run dev:set reset puts all of it back.'] : []),
  ]
}

const addressFile = root => path.join(shownDir(root), 'address.txt')
/** Where this checkout's Dev is running, or null. */
export async function runningAt(root) {
  try {
    const address = readFileSync(addressFile(root), 'utf8').trim()
    const answer = await fetch(address + SETUP_PATH, { signal: AbortSignal.timeout(1500) })
    return answer.ok && (await answer.text()) === root ? address : null
  } catch {
    return null
  }
}

/** Only a page of this Dev may change it, not another site that is open in the same browser. */
const isOwnPage = req => URL.canParse(req.headers.origin ?? '') && new URL(req.headers.origin).host === req.headers.host

const run = promisify(execFile)
const git = async (root, ...words) => (await run('git', ['-C', root, ...words], { timeout: 4000 })).stdout.trim()

/** Which copy of Syntax this is, for the Dev page. Without git it says nothing of the branch, and never a guess. */
async function aboutCopy(root, server) {
  const at = server?.address()
  const { address = '', port = null } = at && typeof at === 'object' ? at : {}
  const open = address === '::' || address === '0.0.0.0'
  const own = Object.values(networkInterfaces()).flat().filter(net => net && net.family === 'IPv4' && !net.internal).map(net => net.address)
  // 100.64.0.0/10 is Tailscale's. A home network comes first.
  const away = ip => /^100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\./.test(ip)
  const addresses = open ? own.sort((a, b) => away(a) - away(b)).map(ip => ({ name: away(ip) ? 'Tailscale' : 'Home Network', url: `http://${ip}:${port}` })) : []
  try {
    const [branch, last, changed] = await Promise.all([git(root, 'branch', '--show-current'), git(root, 'log', '-1', '--format=%h%n%ct%n%s'), git(root, 'status', '--porcelain')])
    const [commit, seconds, ...words] = last.split('\n')
    return { port, addresses, git: { branch, commit, at: Number(seconds) * 1000, says: words.join(' '), changed: changed ? changed.split('\n').length : 0 } }
  } catch {
    return { port, addresses, git: null }
  }
}

export function devSetup({ root }) {
  return {
    name: 'syntax-dev-setup',
    apply: 'serve',
    transformIndexHtml: () => [{ tag: 'script', children: `window.syntaxDevSetup = ${JSON.stringify(forPage(root))}`, injectTo: 'head-prepend' }],
    configureServer(vite) {
      mkdirSync(coursesDir(root), { recursive: true })
      vite.middlewares.use(COURSES_PATH, (req, res) => {
        const id = decodeURIComponent((req.url ?? '/').slice(1).split('?')[0])
        if (req.method === 'DELETE') {
          res.statusCode = !isOwnPage(req) ? 403 : takeCourseOut(root, id) ? 204 : 404
          return res.end()
        }
        const there = isCourseId(id) && existsSync(courseFile(root, id))
        res.statusCode = there ? 200 : 404
        res.setHeader('content-type', 'application/json')
        res.setHeader('cache-control', 'no-store')
        res.end(there ? readFileSync(courseFile(root, id)) : '{}')
      })
      vite.middlewares.use(MADE_PATH, (req, res) => {
        const id = decodeURIComponent((req.url ?? '/').slice(1).split('?')[0])
        res.setHeader('content-type', 'application/json')
        res.setHeader('cache-control', 'no-store')
        res.end(isCourseId(id) && existsSync(madeFile(root, id)) ? readFileSync(madeFile(root, id)) : '{}')
      })
      vite.middlewares.use(ABOUT_PATH, async (_req, res) => {
        res.setHeader('content-type', 'application/json')
        res.setHeader('cache-control', 'no-store')
        res.end(JSON.stringify(await aboutCopy(root, vite.httpServer)))
      })
      // The voice itself (server/voice/serve.py), for trying a sentence with other settings. Nothing of it is kept.
      vite.middlewares.use(VOICE_PATH, async (req, res) => {
        res.setHeader('content-type', 'application/json')
        res.setHeader('cache-control', 'no-store')
        const answer = (status, text) => { res.statusCode = status; res.end(text) }
        if (!process.env.VOICE_URL) return answer(404, '{}')
        if (req.method === 'POST' && !isOwnPage(req)) return answer(403, '{}')
        try {
          let text = ''
          if (req.method === 'POST') for await (const part of req) if ((text += part).length > 20_000) return answer(413, '{}')
          const said = await fetch(process.env.VOICE_URL, { method: req.method === 'POST' ? 'POST' : 'GET', body: text || undefined, signal: AbortSignal.timeout(60_000) })
          answer(said.status, await said.text())
        } catch {
          answer(502, '{}')
        }
      })
      vite.middlewares.use(SETUP_PATH, (req, res) => {
        const answer = (status, text = '') => { res.statusCode = status; res.end(text) }
        if (req.method === 'GET') return answer(200, root)
        if (!isOwnPage(req)) return answer(403)
        if (req.method === 'DELETE') {
          chooseNothing(root)
          return answer(204)
        }
        if (req.method !== 'POST') return answer(405)
        let text = ''
        req.on('data', part => { text = (text + part).slice(0, 500) })
        req.on('end', () => {
          try {
            const { id, to } = JSON.parse(text)
            if (!isChoice(id) || fromWords(id, to) === undefined) return answer(400)
            choose(root, id, to)
            answer(204)
          } catch {
            answer(400)
          }
        })
      })
      // Whoever changes it, a page or a command, every page of this Dev is told (core/dev/choicesHere.ts).
      let soon
      const watcher = watch(shownDir(root), { recursive: true }, (_event, name) => {
        if (name === path.basename(addressFile(root))) return
        clearTimeout(soon)
        soon = setTimeout(() => vite.ws.send({ type: 'custom', event: 'syntax-dev:setup', data: forPage(root) }), 80)
      })
      vite.httpServer?.once('close', () => watcher.close())
      vite.httpServer?.once('listening', () => {
        const at = vite.httpServer.address()
        if (at && typeof at === 'object') writeFileSync(addressFile(root), devOrigin(at))
        const courses = Object.keys(readCourses(root))
        vite.config.logger.info([
          '', '  What this Dev shows', ...choicesInLines(root), '',
          '  Change it        npm run dev:set <name> <value>, or /dev/setup in the browser',
          `  Put a course in  npm run dev:course <file.syntax>${courses.length ? `  (in now: ${courses.join(', ')})` : ''}`,
          '  Open a state     /?state=library-full, or any id in src/site/core/dev/devStates.ts',
          '  The Dev page     /dev, or Ctrl and the full stop from anywhere', '',
        ].join('\n'))
      })
    },
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
  const words = process.argv.slice(2)
  const pairs = words.flatMap((id, i) => (i % 2 ? [] : [[id, words[i + 1]]]))
  const wrong = words[0] === 'reset' ? undefined : pairs.find(([id, to]) => !isChoice(id) || fromWords(id, to) === undefined)
  if (words[0] === 'reset') chooseNothing(root)
  else if (wrong) {
    const [id] = wrong
    console.error(isChoice(id) ? `${id} can be: ${optionsOf(id).join(', ')}. Nothing was changed.` : `There is no "${id}" in the list. Nothing was changed.`)
    process.exitCode = 2
  } else for (const [id, to] of pairs) choose(root, id, to)
  console.log(choicesInLines(root).join('\n'))
}
