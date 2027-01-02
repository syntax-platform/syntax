// Puts a course straight into this checkout's Dev, for an AI or a person who is writing one:
//
//   npm run dev:course my.syntax        check it, work out its answers, put it in and print a link to every lesson
//   npm run dev:course                  the courses that are in, with their links
//   npm run dev:course remove <id>      take one out
//
// How it was made shows at /dev/courses/<id>/made. A course written by hand says it in its own file, beside "lessons":
//   "plan": { "knows": ["adding"], "lessons": [{ "steps": [{ "teaches": "...", "uses": ["..."], "because": "..." }] }] }
// One made on a server has a trail there: save /api/courses/<id>/trail as my.made.json next to my.syntax.
//
// It is checked against this checkout's own code (packages/course/src), so a lesson type made a minute ago counts. With a
// problem nothing is put in, and each is said with where it is and what to write. The file itself is never changed: run it
// again after every edit, and an open page shows the new one. Not courses/, which holds Syntax's own.
import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createServer } from 'vite'
import { putCourse, readCourses, runningAt, takeCourseOut } from './dev-setup.mjs'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const words = process.argv.slice(2)
const say = text => console.log(text)
const wrong = text => { console.error(text); process.exitCode = 1 }

function links(course, at) {
  const lessons = course.lessons.map(lesson => `  ${at ?? ''}/course/${course.id}/lesson/${lesson.id}  ${lesson.name}, ${lesson.pages.length} ${lesson.pages.length === 1 ? 'page' : 'pages'}`)
  return [`${course.name} (${course.id})`, ...lessons].join('\n')
}

const footer = at => (at ? 'Add ?page=3 to start on a page. On another device use the Network address that Dev printed.' : 'Dev is not running here. Start it with npm run dev, and put its address before each link.')

/** The course, brought up to date, worked out and checked, as the server would before it saves one. */
async function read(file, course) {
  const { upgradeCourse } = await course('upgrade')
  const { withPassages } = await course('lesson-types/passage')
  const { workCourse } = await course('work/index')
  const { checkCourse } = await course('check')
  const { courseLessonTypes } = await course('parts/index')
  const { craftProblems } = await course('craft')
  const { reportInLines } = await course('cli/report')
  const sent = JSON.parse(readFileSync(file, 'utf8'))
  const beside = file.replace(/\.[^.]+$/, '.made.json')
  const made = { ...(sent.plan ? { plan: sent.plan } : {}), ...(existsSync(beside) ? { trail: JSON.parse(readFileSync(beside, 'utf8')).trail } : {}) }
  const upgraded = upgradeCourse(sent)
  const { course: input, notes } = withPassages(upgraded.input)
  const worked = workCourse(input)
  const lessonTypes = courseLessonTypes()
  const checked = worked.problems.length ? { ok: false, problems: worked.problems, warnings: [] } : checkCourse(worked.course, lessonTypes)
  const warnings = checked.ok ? [...checked.warnings, ...craftProblems(checked.course, lessonTypes)] : checked.warnings
  const report = reportInLines({ file, course: input, notes: [...upgraded.notes, ...notes], problems: checked.problems, warnings })
  return { course: checked.ok ? checked.course : null, report, made }
}

if (words[0] === 'remove') {
  if (takeCourseOut(root, words[1] ?? '')) say(`Took ${words[1]} out of this Dev.`)
  else wrong(`There is no course "${words[1] ?? ''}" in this Dev. In it: ${Object.keys(readCourses(root)).join(', ') || 'none'}.`)
} else if (words.length) {
  const vite = await createServer({
    configFile: false, root: path.join(root, 'packages/course'), logLevel: 'error', appType: 'custom',
    server: { middlewareMode: true, watch: null, ws: false, hmr: false }, optimizeDeps: { noDiscovery: true, include: [] },
  })
  const at = await runningAt(root)
  let put = 0
  for (const file of words) {
    try {
      const { course, report, made } = await read(path.resolve(file), name => vite.ssrLoadModule(`/src/${name}.ts`))
      say(report)
      if (!course) { wrong(`Not put in. Fix ${file}, then run this again.`); continue }
      putCourse(root, course, made)
      say(links(course, at))
      say(`  ${at ?? ''}/dev/courses/${course.id}/made  How It Was Made`)
      put++
    } catch (error) {
      wrong(`${file} could not be read: ${error.message}`)
    }
  }
  if (put) say(footer(at))
  await vite.close()
  // A proof of a program can leave its own thread waiting.
  process.exit()
} else {
  const at = await runningAt(root)
  const courses = Object.values(readCourses(root)).map(text => JSON.parse(text))
  say(courses.length ? `${courses.map(course => links(course, at)).join('\n')}\n${footer(at)}` : 'No course has been put in this Dev yet. Put one in with: npm run dev:course my.syntax')
}
