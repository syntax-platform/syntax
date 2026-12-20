#!/usr/bin/env node
// syntax-course: the course core from a terminal, made first for an AI that writes a course and plays it to
// check it. Everything an AI reads is plain lines, or JSON with --json in the shapes the server's actions answer
// with, and nothing waits for a question. A person at a terminal gets the same commands drawn, with motion: an AI
// offers that to the person with the line `tryIt` prints (src/cli/terminal.ts, isPerson; plan/blueprints/command-line.md).
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { checkCourse } from './check.js'
import { ask, bold, courseColour, dim, green, isPerson, pick, Screen } from './cli/terminal.js'
import { playForPerson, playInLines, type Saves } from './cli/play.js'
import { count, reportInLines, reportToPerson } from './cli/report.js'
import { newCourse, type CourseDoc } from './doc.js'
import { applyOps, listOps, type OpCall } from './ops.js'
import { courseKinds } from './parts/index.js'
import { courseJsonSchema, listKinds, readKind } from './schema.js'
import { upgradeCourse } from './upgrade.js'

const kinds = courseKinds()

// `action` names the course server's action that answers the same thing (actions.ts), so an AI that has used the
// MCP knows the command, and --json prints that action's answer.
const COMMANDS: Record<string, { takes: string; does: string; action?: string; run(args: string[]): Promise<void> | void }> = {
  new: { takes: '<id> "<Name>"', does: 'Make <id>.syntax, a course with one lesson', run: makeNew },
  check: { takes: '<file...>', does: 'List every problem and what to write instead', action: 'check_course', run: check },
  play: { takes: '<file> [lesson-id] [save-file]', does: 'Play a lesson', run: play },
  work: { takes: '<file>', does: 'Work out every keypad and tiles answer, into the file', run: work },
  apply: { takes: '<file> <edits.json>', does: 'Make a list of edits, and print how to undo them', action: 'edit_course', run: apply },
  kinds: { takes: '[kind]', does: 'List the page kinds and edits, or show one kind whole', action: 'list_kinds, read_kind', run: showKinds },
  ops: { takes: '', does: "Print every edit's arguments as JSON Schema", run: () => json(listOps()) },
  schema: { takes: '', does: 'Print the course format as JSON Schema', run: () => json(courseJsonSchema(kinds)) },
}

const FLAGS = ['--plain', '--json']
const args = process.argv.slice(2).filter(arg => !FLAGS.includes(arg))
const asJson = process.argv.includes('--json')
const person = isPerson() && !process.argv.includes('--plain') && !asJson
const print = (text: string) => void process.stdout.write(`${text}\n`)
const json = (value: unknown) => print(JSON.stringify(value, null, 2))

/** Exit 1 when the work failed, such as a course with problems; exit 2 when the command was written wrong. */
function fail(message: string, code: 1 | 2 = 1): never {
  // With --json a program reads stdout only, so the refusal comes there too, in the server's refusal shape.
  if (process.argv.includes('--json')) process.stdout.write(`${JSON.stringify({ code: code === 2 ? 'bad_input' : 'refused', error: message })}\n`)
  else process.stderr.write(`${message}\n`)
  process.exit(code)
}

function usage(): string {
  const rows = Object.entries(COMMANDS).map(([name, { takes, does, action }]) => [`${name} ${takes}`.trim(), person || !action ? does : `${does} (as ${action})`] as const)
  const column = Math.max(...rows.map(([left]) => left.length))
  const title = person ? `\n  ${bold('Syntax')} ${dim('Make and play courses from the terminal.')}\n` : 'syntax-course: make, check and play Syntax courses.\n'
  return [title, ...rows.map(([left, does]) => `  ${person ? courseColour()(left.padEnd(column)) : left.padEnd(column)}  ${person ? dim(does) : does}`),
    '', person ? `  ${dim('--plain turns the colours and motion off.')}` : [
      '  A course is one <id>.syntax file. The order that works: kinds, then kinds <kind> for each kind you use,',
      '  new, write the lessons, work (for keypad and tiles pages), check until it has no problems, then play it.',
      '  --json prints what the named server action answers, so check --json gives { ok, problems, warnings, notes }.',
      '  Exit 0 means done, 1 means the course has problems or the work failed, 2 means the command was written wrong.',
      '  Nothing asks a question. play reads one line at a time from a pipe, and keeps the place in a save file',
      '  between runs: printf \'"two"\\ncheck\\n\' | syntax-course play c.syntax lesson place.json',
    ].join('\n')].join('\n')
}

/** The command a wrong one was probably meant to be. */
function nearest(typed: string): string | undefined {
  const shared = (name: string) => [...new Set(typed)].filter(c => name.includes(c)).length - Math.abs(name.length - typed.length)
  return Object.keys(COMMANDS).filter(name => name[0] === typed[0] && shared(name) >= 2).sort((a, b) => shared(b) - shared(a))[0]
}

function needs(name: string, given: string | undefined): string {
  return given ?? fail(`Write: syntax-course ${name} ${COMMANDS[name]!.takes}`, 2)
}

function readJson(file: string, what: string): unknown {
  let text: string
  try {
    text = readFileSync(file, 'utf8')
  } catch {
    return fail(`There is no ${what} at "${file}".`)
  }
  try {
    return JSON.parse(text)
  } catch (error) {
    return fail(`The ${what} "${file}" is not valid JSON: ${(error as Error).message}`)
  }
}

/** What an AI says to the person it works for, so they can try the course themselves. */
const tryIt = (file: string) => `For the person: they can try it in their own terminal with: npx @syntax-platform/course play ${file}`

const save = (file: string, course: unknown) => writeFileSync(file, `${JSON.stringify(course, null, 2)}\n`)

async function onScreen<T>(work: (screen: Screen) => Promise<T>, full = false): Promise<T> {
  const screen = new Screen(full)
  try {
    return await work(screen)
  } finally {
    screen.close()
  }
}

async function makeNew([id, name]: string[]) {
  if (person && !id) {
    name = (await onScreen(screen => ask(screen, 'What is the course called?'))) ?? undefined
    if (!name) return
  }
  if (person && id && !name) name = id
  if (name && (!id || id === name)) id = name.toLowerCase().normalize('NFKD').replace(/\p{M}/gu, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 64)
  needs('new', id && name)
  const course: CourseDoc = {
    ...newCourse(id!, name!),
    lessons: [{ id: 'first-lesson', name: 'First Lesson', pages: [{ id: 'intro', kind: 'text', input: { body: 'Write the first idea here.' } }] }],
  }
  const checked = checkCourse(course, kinds)
  if (!checked.ok) fail(checked.problems.map(p => `${p.at}: ${p.message}`).join('\n'))
  const file = `${id}.syntax`
  if (existsSync(file)) fail(`There is already a file called ${file}. Choose another id.`)
  save(file, course)
  if (asJson) return json({ file, id, name })
  if (!person) return print(`Made ${file}. Next: write its lessons, then syntax-course check ${file}`)
  print(`\n  ${green('✓')} Made ${bold(file)}\n\n  ${dim('Play it')}   syntax-course play ${file}\n  ${dim('Check it')}  syntax-course check ${file}\n`)
}

async function check(files: string[]) {
  needs('check', files[0])
  let ok = true
  for (const file of files) {
    const { input, notes } = upgradeCourse(readJson(file, 'course file'))
    const result = checkCourse(input, kinds)
    ok &&= result.ok
    const report = { file, course: input, notes, problems: result.problems, warnings: result.warnings }
    // The same shape as the server's check_course answer, so an AI reads one shape wherever it checks.
    if (asJson) json({ file, ok: result.ok, problems: result.problems, warnings: result.warnings, notes })
    else if (person) await onScreen(screen => reportToPerson(screen, report))
    else process.stdout.write(reportInLines(report) + (result.ok ? `${tryIt(file)}\n` : ''))
  }
  if (!ok) process.exitCode = 1
}

function openCourse(file: string): CourseDoc {
  const { input } = upgradeCourse(readJson(file, 'course file'))
  const checked = checkCourse(input, kinds)
  if (!checked.ok) fail(`${reportInLines({ file, course: input, notes: [], problems: checked.problems, warnings: [] })}Fix these, then play it.`)
  return checked.course
}

async function play([given, lessonId, saveFile]: string[]) {
  const file = needs('play', given)
  const course = openCourse(file)
  const lesson = lessonId ? course.lessons.find(l => l.id === lessonId) : undefined
  if (lessonId && !lesson) fail(`There is no lesson "${lessonId}". The lessons are: ${course.lessons.map(l => l.id).join(', ')}.`, 2)
  const saves: Saves = {
    read(of) {
      if (!saveFile || !existsSync(saveFile)) return undefined
      const record = readJson(saveFile, 'save file') as { course?: string; lesson?: string; save?: unknown } | null
      if (record?.course !== course.id || !record.save) fail(`"${saveFile}" is not a save of this course. Name another save file.`)
      if (record.lesson === of.id) return record.save
      return lesson ? fail(`"${saveFile}" is a save of the lesson "${record.lesson}". Name another save file.`) : undefined
    },
    write: (of, kept) => { if (saveFile) writeFileSync(saveFile, JSON.stringify({ course: course.id, lesson: of.id, save: kept })) },
  }
  if (person) await onScreen(screen => playForPerson(screen, course, lesson, kinds, saves), true)
  else await playInLines(lesson ?? course.lessons[0]!, kinds, saves)
}

async function work([given]: string[]) {
  const file = needs('work', given)
  const { input } = upgradeCourse(readJson(file, 'course file'))
  const run = async (screen?: Screen) => {
    const bar = (done: number, all: number) => screen?.draw(['', `  ${dim('Working out')} ${courseColour()('━'.repeat(Math.round((done / Math.max(1, all)) * 32)).padEnd(32, '·'))} ${done} of ${all}`])
    screen?.draw(['', `  ${dim('Getting the maths ready')}`])
    // The maths library loads only for this command.
    const { workCourse } = await import('./work/index.js')
    const worked = workCourse(input, bar)
    const checked = worked.problems.length ? null : checkCourse(worked.course, kinds)
    if (checked?.ok) {
      save(file, checked.course)
      const say = `Worked out ${count(worked.worked, 'question')} in ${file}. No problems.`
      if (asJson) return json({ file, worked: worked.worked, ok: true, problems: [] })
      screen ? screen.draw(['', `  ${green('✓')} ${say}`, '']) : print(say)
      return
    }
    process.exitCode = 1
    const report = { file, course: worked.course, notes: [], problems: checked?.problems ?? worked.problems, warnings: [] }
    if (screen) await reportToPerson(screen, report)
    else if (asJson) json({ file, worked: worked.worked, ok: false, problems: report.problems })
    else process.stdout.write(reportInLines(report))
  }
  return person ? onScreen(run) : run()
}

function apply([given, editsFile]: string[]) {
  const file = needs('apply', given)
  const calls = readJson(needs('apply', editsFile), 'edits file')
  const { input } = upgradeCourse(readJson(file, 'course file'))
  const checked = checkCourse(input, kinds)
  if (!Array.isArray(calls)) fail('The edits file must be a JSON list of { "op", "args" }, such as [{ "op": "course.rename", "args": { "name": "New Name" } }].')
  const result = applyOps(checked.ok ? checked.course : (input as CourseDoc), calls as OpCall[], kinds)
  if (!result.ok) fail(`Nothing was changed. ${result.fix}`)
  save(file, result.course)
  if (asJson) return json({ file, applied: result.applied ?? 0, undo: result.undo })
  print(`${person ? `\n  ${green('✓')} ` : ''}Made ${count(result.applied ?? 0, 'edit')} in ${file}.\n${person ? `\n  ${dim('To undo:')} ` : 'Undo: '}${JSON.stringify(result.undo)}`)
}

function showKinds([name]: string[]) {
  if (name) return json(readKind(kinds, name) ?? fail(`There is no page kind "${name}". The kinds are: ${kinds.names().join(', ')}.`, 2))
  const { kinds: all, ops } = listKinds(kinds)
  if (asJson) return json({ kinds: all, ops })
  const list = (title: string, rows: (readonly [string, string])[]) => {
    const column = Math.max(...rows.map(([left]) => left.length))
    return [person ? `\n  ${bold(title)}` : title, ...rows.map(([left, right]) => `  ${person ? courseColour()(left.padEnd(column)) : left.padEnd(column)}  ${right}`)]
  }
  print([...list('Page Kinds', all.map(k => [k.kind, k.purpose])), ...list('Edits', ops.map(o => [o.op, o.purpose])), '',
    `${person ? '  ' : ''}syntax-course kinds <kind> shows one whole, with an example. syntax-course ops gives every edit's arguments.`].join('\n'))
}

/** With no command, a person chooses from what is in the folder. */
async function home() {
  const files = readdirSync('.').filter(file => file.endsWith('.syntax')).sort()
  if (!person || !files.length) return print(usage())
  const chosen = await onScreen(async screen => {
    const at = await pick(screen, 'Syntax Courses Here', [...files.map(file => ({ name: file })), { name: 'Make a New Course' }])
    if (at === null) return null
    if (at === files.length) return { run: makeNew, with: [] }
    const choice = await pick(screen, files[at]!, [{ name: 'Play' }, { name: 'Check' }, { name: 'Work Out Answers' }])
    screen.draw([])
    return choice === null ? null : { run: [play, check, work][choice]!, with: [files[at]!] }
  })
  await chosen?.run(chosen.with)
}

const [name, ...rest] = args
if (!name) await home()
else if (['help', '--help', '-h'].includes(name)) print(usage())
else if (!Object.hasOwn(COMMANDS, name)) {
  const meant = nearest(name)
  fail(`There is no command "${name}".${meant ? ` Did you mean "${meant}"?` : ''}\n\n${usage()}`, 2)
} else if (rest.includes('--help') || rest.includes('-h')) print(`syntax-course ${name} ${COMMANDS[name]!.takes}\n${COMMANDS[name]!.does}.`)
else await COMMANDS[name]!.run(rest)
