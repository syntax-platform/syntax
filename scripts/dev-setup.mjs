// What this checkout's Dev shows, how its settings are, and which courses are in it. It is kept in .syntax-dev/shown/, so
// it is one checkout's own, outlasts every state and account, and is never committed.
//
// `npm run dev` prints it as it starts and hands it to each page, which takes it on before it draws (core/dev/setUpPage.ts).
// A change opens every page of a running Dev again. What can be chosen is the list in src/site/core/choices.ts.
//
//   npm run dev:set                       everything that can be chosen, and how it is now
//   npm run dev:set theme dark            one of them
//   npm run dev:set versionSwitch on theme dark
//   npm run dev:set reset                 all of it back to how it starts
//   npm run dev:course my.syntax          put a course in (scripts/dev-course.mjs)
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, watch, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { fromWords, inWords, isChoice, LABS, optionsOf, PARTS, SETTINGS, startOf } from '../src/site/core/choices.ts'
import { devHomeDir } from './dev-home.mjs'

const SETUP_PATH = '/__syntax-dev/setup'
const COURSES_PATH = '/__syntax-dev/courses/'

const shownDir = root => path.join(devHomeDir(root), 'shown')
const choicesFile = root => path.join(shownDir(root), 'choices.json')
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

export function putCourse(root, course) {
  mkdirSync(coursesDir(root), { recursive: true })
  writeFileSync(courseFile(root, course.id), JSON.stringify(course))
}

export function takeCourseOut(root, id) {
  if (!isCourseId(id) || !existsSync(courseFile(root, id))) return false
  rmSync(courseFile(root, id))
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

export function devSetup({ root }) {
  return {
    name: 'syntax-dev-setup',
    apply: 'serve',
    transformIndexHtml: () => [{ tag: 'script', children: `window.syntaxDevSetup = ${JSON.stringify(forPage(root))}`, injectTo: 'head-prepend' }],
    configureServer(vite) {
      mkdirSync(coursesDir(root), { recursive: true })
      vite.middlewares.use(COURSES_PATH, (req, res) => {
        const id = decodeURIComponent((req.url ?? '/').slice(1).split('?')[0])
        const there = isCourseId(id) && existsSync(courseFile(root, id))
        res.statusCode = there ? 200 : 404
        res.setHeader('content-type', 'application/json')
        res.setHeader('cache-control', 'no-store')
        res.end(there ? readFileSync(courseFile(root, id)) : '{}')
      })
      vite.middlewares.use(SETUP_PATH, (req, res) => {
        const answer = (status, text = '') => { res.statusCode = status; res.end(text) }
        if (req.method === 'GET') return answer(200, root)
        // Only a page of this Dev may change it, not another site that is open in the same browser.
        if (req.method !== 'POST' || !URL.canParse(req.headers.origin ?? '') || new URL(req.headers.origin).host !== req.headers.host) return answer(403)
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
      // Whoever changes it, a page or a command, every page of this Dev opens again with it.
      let soon
      const watcher = watch(shownDir(root), { recursive: true }, (_event, name) => {
        if (name === path.basename(addressFile(root))) return
        clearTimeout(soon)
        soon = setTimeout(() => vite.ws.send({ type: 'full-reload', path: '*' }), 80)
      })
      vite.httpServer?.once('close', () => watcher.close())
      vite.httpServer?.once('listening', () => {
        const at = vite.httpServer.address()
        if (at && typeof at === 'object') writeFileSync(addressFile(root), `http://localhost:${at.port}`)
        const courses = Object.keys(readCourses(root))
        vite.config.logger.info([
          '', '  What this Dev shows', ...choicesInLines(root), '',
          '  Change it        npm run dev:set <name> <value>, or States, Setup in the browser',
          `  Put a course in  npm run dev:course <file.syntax>${courses.length ? `  (in now: ${courses.join(', ')})` : ''}`,
          '  Open a state     /?state=library-full, or any id in src/site/core/dev/devStates.ts', '',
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
  if (words[0] === 'reset') rmSync(choicesFile(root), { force: true })
  else if (wrong) {
    const [id] = wrong
    console.error(isChoice(id) ? `${id} can be: ${optionsOf(id).join(', ')}. Nothing was changed.` : `There is no "${id}" in the list. Nothing was changed.`)
    process.exitCode = 2
  } else for (const [id, to] of pairs) choose(root, id, to)
  console.log(choicesInLines(root).join('\n'))
}
