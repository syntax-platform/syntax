#!/usr/bin/env node
// syntax-course: the course core from a terminal, for an AI that writes a course and plays it to check it.
// Plain lines that end with the next step, or with --json the answer of the course server's action of the same
// job. Nothing waits for a question. Exit 0 done, 1 failed, 2 written wrong (plan/blueprints/command-line.md).
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { checkCourse } from './check.js'
import { craftProblems } from './craft.js'
import { playInLines, type Saves } from './cli/play.js'
import { count, reportInLines } from './cli/report.js'
import { newCourse, type CourseDoc } from './doc.js'
import { withPassages } from './lesson-types/passage.js'
import { applyOps, listOps, type OpCall } from './ops.js'
import { courseLessonTypes } from './parts/index.js'
import { courseJsonSchema, listLessonTypes, readLessonType } from './schema.js'
import { upgradeCourse } from './upgrade.js'

const lessonTypes = courseLessonTypes()
/** Syntax's own command (syntax-platform/syntax-cli) runs this one under its name, and says so here. */
const ME = process.env.SYNTAX_COMMAND || 'syntax-course'

// `action` names the course server's action that answers the same thing (actions.ts), so an AI that has used the
// MCP knows the command, and --json prints that action's answer.
const COMMANDS: Record<string, { takes: string; does: string; action?: string; run(args: string[]): Promise<void> | void }> = {
  new: { takes: '<id> "<Name>"', does: 'Make <id>.syntax, a course with one lesson', run: makeNew },
  check: { takes: '<file...>', does: 'List every problem and what to write instead', action: 'check_course', run: check },
  play: { takes: '<file> [lesson-id] [save-file]', does: 'Play a lesson a line at a time, as a learner', run: play },
  work: { takes: '<file>', does: 'Work out every keypad and tiles answer, and run every code solution, into the file', run: work },
  apply: { takes: '<file> <edits.json>', does: 'Make a list of edits, and print how to undo them', action: 'edit_course', run: apply },
  types: { takes: '[type]', does: 'List the lesson types and edits, or show one type whole', action: 'list_lesson_types, read_lesson_types', run: showLessonTypes },
  ops: { takes: '', does: "Print every edit's arguments as JSON Schema", run: () => json(listOps()) },
  schema: { takes: '', does: 'Print the course format as JSON Schema', run: () => json(courseJsonSchema(lessonTypes)) },
}

const asJson = process.argv.includes('--json')
const print = (text: string) => void process.stdout.write(`${text}\n`)
const json = (value: unknown) => print(JSON.stringify(value, null, 2))

/** Exit 1 when the work failed, such as a course with problems; exit 2 when the command was written wrong. */
function fail(message: string, code: 1 | 2 = 1): never {
  // With --json a program reads stdout only, so the refusal comes there too, in the server's refusal shape.
  if (asJson) print(JSON.stringify({ code: code === 2 ? 'bad_input' : 'refused', error: message }))
  else process.stderr.write(`${message}\n`)
  process.exit(code)
}

function usage(): string {
  const rows = Object.entries(COMMANDS).map(([name, { takes, does, action }]) => [`${name} ${takes}`.trim(), action ? `${does} (as ${action})` : does] as const)
  const column = Math.max(...rows.map(([left]) => left.length))
  return [`${ME}: make, check and play Syntax courses.`, '', ...rows.map(([left, does]) => `  ${left.padEnd(column)}  ${does}`), '',
    '  A course is one <id>.syntax file. The order that works: types, then types <type> for each one you use,',
    '  new, write the lessons, work (for keypad, tiles and code pages), check until it has no problems, then play it.',
    '  --json prints what the named server action answers, so check --json gives { ok, problems, warnings, notes }.',
    '  Exit 0 means done, 1 means the course has problems or the work failed, 2 means the command was written wrong.',
    '  Nothing asks a question. play reads one line at a time from a pipe, and keeps the place in a save file',
    `  between runs: printf '"two"\\ncheck\\n' | ${ME} play c.syntax lesson place.json`,
  ].join('\n')
}

/** The command a wrong one was probably meant to be. */
function nearest(typed: string): string | undefined {
  const shared = (name: string) => [...new Set(typed)].filter(c => name.includes(c)).length - Math.abs(name.length - typed.length)
  return Object.keys(COMMANDS).filter(name => name[0] === typed[0] && shared(name) >= 2).sort((a, b) => shared(b) - shared(a))[0]
}

function needs(name: string, given: string | undefined): string {
  return given ?? fail(`Write: ${ME} ${name} ${COMMANDS[name]!.takes}`, 2)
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

/** What an AI tells the person it works for, so they can try the course themselves. */
const tryIt = () => 'For the person: they can try it in Syntax with Add from a file.'

const save = (file: string, course: unknown) => writeFileSync(file, `${JSON.stringify(course, null, 2)}\n`)

function makeNew([id, name]: string[]) {
  needs('new', id && name)
  const course: CourseDoc = {
    ...newCourse(id!, name!),
    lessons: [{ id: 'first-lesson', name: 'First Lesson', pages: [{ id: 'intro', kind: 'text', input: { body: 'Write the first idea here.' } }] }],
  }
  const checked = checkCourse(course, lessonTypes)
  if (!checked.ok) fail(checked.problems.map(p => `${p.at}: ${p.message}`).join('\n'))
  const file = `${id}.syntax`
  if (existsSync(file)) fail(`There is already a file called ${file}. Choose another id.`)
  save(file, course)
  if (asJson) return json({ file, id, name })
  print(`Made ${file}. Next: write its lessons, then ${ME} check ${file}`)
}

function check(files: string[]) {
  needs('check', files[0])
  let ok = true
  for (const file of files) {
    const { input, notes } = sentCourse(file)
    const result = checkCourse(input, lessonTypes)
    if (result.ok) result.warnings.push(...craftProblems(result.course, lessonTypes))
    ok &&= result.ok
    // The same shape as the server's check_course answer, so an AI reads one shape wherever it checks.
    if (asJson) json({ file, ok: result.ok, problems: result.problems, warnings: result.warnings, notes })
    else process.stdout.write(reportInLines({ file, course: input, notes, problems: result.problems, warnings: result.warnings }) + (result.ok ? `${tryIt()}\n` : ''))
  }
  if (!ok) process.exitCode = 1
}

/** A course file as Syntax takes it: brought up to date, with a text page that holds too much as a passage. */
function sentCourse(file: string): { input: unknown; notes: string[] } {
  const upgraded = upgradeCourse(readJson(file, 'course file'))
  const { course, notes } = withPassages(upgraded.input)
  return { input: course, notes: [...upgraded.notes, ...notes] }
}

function openCourse(file: string): CourseDoc {
  const { input } = sentCourse(file)
  const checked = checkCourse(input, lessonTypes)
  if (!checked.ok) fail(`${reportInLines({ file, course: input, notes: [], problems: checked.problems, warnings: [] })}Fix these, then play it.`)
  return checked.course
}

async function play([given, lessonId, saveFile]: string[]) {
  const file = needs('play', given)
  const course = openCourse(file)
  const lesson = lessonId ? course.lessons.find(l => l.id === lessonId) : course.lessons[0]
  if (!lesson) fail(`There is no lesson "${lessonId}". The lessons are: ${course.lessons.map(l => l.id).join(', ')}.`, 2)
  const saves: Saves = {
    read(of) {
      if (!saveFile || !existsSync(saveFile)) return undefined
      const record = readJson(saveFile, 'save file') as { course?: string; lesson?: string; save?: unknown } | null
      if (record?.course !== course.id || !record.save) fail(`"${saveFile}" is not a save of this course. Name another save file.`)
      if (record.lesson !== of.id) fail(`"${saveFile}" is a save of the lesson "${record.lesson}". Name another save file.`)
      return record.save
    },
    write: (of, kept) => { if (saveFile) writeFileSync(saveFile, JSON.stringify({ course: course.id, lesson: of.id, save: kept })) },
  }
  await playInLines(lesson, lessonTypes, saves)
}

async function work([given]: string[]) {
  const file = needs('work', given)
  const { input, notes } = sentCourse(file)
  // The maths library and the code runner load only for this command.
  const { workCourse } = await import('./work/index.js')
  const worked = workCourse(input)
  const checked = worked.problems.length ? null : checkCourse(worked.course, lessonTypes)
  if (checked?.ok) {
    save(file, checked.course)
    if (asJson) return json({ file, worked: worked.worked, ok: true, problems: [], notes })
    return print(`${notes.map(note => `${note}\n`).join('')}Worked out ${count(worked.worked, 'question')} in ${file}. No problems. Next: ${ME} check ${file}`)
  }
  process.exitCode = 1
  const problems = checked?.problems ?? worked.problems
  if (asJson) json({ file, worked: worked.worked, ok: false, problems })
  else process.stdout.write(`${reportInLines({ file, course: worked.course, notes: [], problems, warnings: [] })}Nothing was written. Fix these, then work it again.\n`)
}

function apply([given, editsFile]: string[]) {
  const file = needs('apply', given)
  const calls = readJson(needs('apply', editsFile), 'edits file')
  const { input } = upgradeCourse(readJson(file, 'course file'))
  const checked = checkCourse(input, lessonTypes)
  if (!Array.isArray(calls)) fail('The edits file must be a JSON list of { "op", "args" }, such as [{ "op": "course.rename", "args": { "name": "New Name" } }].')
  const result = applyOps(checked.ok ? checked.course : (input as CourseDoc), calls as OpCall[], lessonTypes)
  if (!result.ok) fail(`Nothing was changed. ${result.fix}`)
  save(file, result.course)
  if (asJson) return json({ file, applied: result.applied ?? 0, undo: result.undo })
  print(`Made ${count(result.applied ?? 0, 'edit')} in ${file}.\nUndo: ${JSON.stringify(result.undo)}`)
}

function showLessonTypes([name]: string[]) {
  if (name) return json(readLessonType(lessonTypes, name) ?? fail(`There is no lesson type "${name}". The types are: ${lessonTypes.names().join(', ')}.`, 2))
  const { lessonTypes: all, ops } = listLessonTypes(lessonTypes)
  if (asJson) return json({ lessonTypes: all, ops })
  const list = (title: string, rows: (readonly [string, string])[]) => {
    const column = Math.max(...rows.map(([left]) => left.length))
    return [title, ...rows.map(([left, right]) => `  ${left.padEnd(column)}  ${right}`)]
  }
  print([...list('Lesson Types', all.map(k => [k.kind, k.purpose])), ...list('Edits', ops.map(o => [o.op, o.purpose])), '',
    `Next: ${ME} types <type> shows one whole, with an example. ${ME} ops gives every edit's arguments.`].join('\n'))
}

const [typed, ...rest] = process.argv.slice(2).filter(arg => arg !== '--json')
/** `kinds` is what it was called until 26 December 2026. */
const name = typed === 'kinds' ? 'types' : typed
const unknown = rest.find(arg => arg.startsWith('--') && arg !== '--help')
if (!name || ['help', '--help', '-h'].includes(name)) print(usage())
else if (!Object.hasOwn(COMMANDS, name)) {
  const meant = nearest(name)
  fail(`There is no command "${name}".${meant ? ` Did you mean "${meant}"?` : ''}\n\n${usage()}`, 2)
} else if (rest.includes('--help') || rest.includes('-h')) print(`${ME} ${name} ${COMMANDS[name]!.takes}\n${COMMANDS[name]!.does}.`)
else if (unknown) fail(`There is no option "${unknown}". The one option is --json.`, 2)
else await COMMANDS[name]!.run(rest)
