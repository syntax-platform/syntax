#!/usr/bin/env node
// syntax-course: the course core from a terminal. The same commands become the MCP's tools later.
//
//   syntax-course new <id> "<Name>"          print a new course with one text lesson (save it as <id>.syntax)
//   syntax-course check <file>               list every problem, exit 1 if there are any
//   syntax-course work <file>                work out every keypad and tiles page, write the file back
//   syntax-course apply <file> <ops.json>    apply operations, write the file back, print the undo
//   syntax-course ops                        list the operations and their arguments
//   syntax-course schema                     print the course format as JSON Schema
//   syntax-course kinds                      print the reference for every kind
import { readFileSync, writeFileSync } from 'node:fs'
import { createInterface } from 'node:readline'
import { LessonEngine } from './lesson.js'
import { checkCourse } from './check.js'
import { newCourse, type CourseDoc } from './doc.js'
import { courseKinds } from './parts/index.js'
import { applyOps, listOps, type OpCall } from './ops.js'
import { courseJsonSchema, kindReference } from './schema.js'
import { upgradeCourse } from './upgrade.js'

const kinds = courseKinds()
const USAGE = `Usage:
  syntax-course new <id> "<Name>"
  syntax-course check <file>
  syntax-course play <file> [lesson-id] [save-file]
  syntax-course work <file>
  syntax-course apply <file> <ops.json>
  syntax-course ops | schema | kinds`

function readJson(file: string, what: string): unknown {
  let text: string
  try {
    text = readFileSync(file, 'utf8')
  } catch (error) {
    fail(`Could not read the ${what} "${file}": ${(error as Error).message}`)
  }
  try {
    return JSON.parse(text)
  } catch (error) {
    fail(`The ${what} "${file}" is not valid JSON: ${(error as Error).message}`)
  }
}

function fail(message: string): never {
  process.stderr.write(`${message}\n`)
  process.exit(1)
}

const [command, ...args] = process.argv.slice(2)

switch (command) {
  case 'new': {
    const [id, name] = args
    if (!id || !name) fail(`new needs an id and a name.\n${USAGE}`)
    const course: CourseDoc = {
      ...newCourse(id, name),
      lessons: [{ id: 'first-lesson', name: 'First Lesson', pages: [{ id: 'intro', kind: 'text', input: { body: 'Write the first idea here.' } }] }],
    }
    const result = checkCourse(course, kinds)
    if (!result.ok) fail(result.problems.map(p => `${p.at}: ${p.message}`).join('\n'))
    process.stdout.write(`${JSON.stringify(course, null, 2)}\n`)
    break
  }
  case 'play': {
    const [file, id, saveFile] = args
    if (!file) fail(USAGE)
    const checked = checkCourse(upgradeCourse(readJson(file, 'course')).input, kinds)
    if (!checked.ok) fail(checked.problems.map(p => `${p.at}: ${p.message}`).join('\n'))
    const lessons = checked.course.lessons
    const lesson = id ? lessons.find(l => l.id === id) : lessons[0]
    if (!lesson) fail(`Choose a lesson from ${lessons.map(l => l.id).join(', ')}.`)
    let saved: unknown
    if (saveFile) {
      try {
        const record = JSON.parse(readFileSync(saveFile, 'utf8'))
        if (record?.course !== checked.course.id || record.lesson !== lesson.id || !record.save) {
          fail('This file is not a save for this lesson. Choose a new save file.')
        }
        saved = record.save
      }
      catch (error) {
        if ((error as NodeJS.ErrnoException).code !== 'ENOENT') fail('Cannot read the save. Choose another save file.')
      }
    }
    const engine = new LessonEngine(lesson.pages, kinds, { saved })
    console.log(lesson.name, ...engine.notices)
    console.log('Enter a JSON answer or action, then check, try-again, show-answer, continue, restart or quit.')
    function show() {
      const s = engine.read()
      const page = s.page
      if (page) {
        const { answer, answers, worked, why, whyRight, mistakes, sameAs, ...prompt } = page.input as Record<string, unknown>
        console.log(page.id, page.kind, JSON.stringify(page.before ?? []), JSON.stringify(prompt))
        console.log('Work:', JSON.stringify(s.answer), JSON.stringify(s.offers))
      }
      console.log(s.phase, s.note, s.rightWords, s.why, s.button)
      if (s.phase === 'done') console.log(`${s.firstRight.length} of ${s.graded.length} right first time.`)
    }
    show()
    const lines = createInterface({ input: process.stdin })
    for await (const line of lines) {
      const command = line.trim()
      if (command === 'quit') break
      if (command === 'check' || command === 'try-again' || command === 'show-answer' || command === 'continue' || command === 'restart') {
        engine.send({ type: command })
      } else {
        try {
          const value = JSON.parse(command)
          engine.send(value?.action ? { type: 'act', call: value } : { type: 'answer', value })
        } catch { console.error('Enter JSON, such as "half" or ["a","b"], or a command.') }
      }
      if (saveFile) writeFileSync(saveFile, JSON.stringify({ course: checked.course.id, lesson: lesson.id, save: engine.save() }))
      show()
      if (engine.read().phase === 'done') break
    }
    lines.close()
    break
  }
  case 'check': {
    const [file] = args
    if (!file) fail(`check needs a file.\n${USAGE}`)
    const upgraded = upgradeCourse(readJson(file, 'course'))
    for (const note of upgraded.notes) process.stdout.write(`  upgraded: ${note}\n`)
    const result = checkCourse(upgraded.input, kinds)
    const warnings = result.warnings
    if (result.ok) {
      process.stdout.write(`${file}: no problems. ${result.course.lessons.length} ${result.course.lessons.length === 1 ? "lesson" : "lessons"}.\n`)
    } else {
      process.stdout.write(`${file}: ${result.problems.length} ${result.problems.length === 1 ? 'problem' : 'problems'}\n`)
      for (const problem of result.problems) process.stdout.write(`  ${problem.at}: ${problem.message}\n`)
    }
    if (warnings.length) {
      process.stdout.write(`${warnings.length} ${warnings.length === 1 ? 'warning' : 'warnings'}\n`)
      for (const warning of warnings) process.stdout.write(`  ${warning.at}: ${warning.message}\n`)
    }
    if (!result.ok) process.exit(1)
    break
  }
  case 'work': {
    const [file] = args
    if (!file) fail(`work needs a file.\n${USAGE}`)
    // The maths library loads only for this command.
    const { workCourse } = await import('./work/index.js')
    const upgraded = upgradeCourse(readJson(file, 'course'))
    const result = workCourse(upgraded.input)
    if (result.problems.length > 0) {
      process.stdout.write(`${file}: ${result.problems.length} ${result.problems.length === 1 ? 'question needs' : 'questions need'} changing before ${result.problems.length === 1 ? 'it' : 'they'} can be worked out\n`)
      for (const problem of result.problems) process.stdout.write(`  ${problem.at}: ${problem.message}\n`)
      process.exit(1)
    }
    const checked = checkCourse(result.course, kinds)
    if (!checked.ok) {
      process.stdout.write(`${file}: worked out, but ${checked.problems.length} ${checked.problems.length === 1 ? 'problem remains' : 'problems remain'}\n`)
      for (const problem of checked.problems) process.stdout.write(`  ${problem.at}: ${problem.message}\n`)
      process.exit(1)
    }
    writeFileSync(file, `${JSON.stringify(checked.course, null, 2)}\n`)
    process.stdout.write(`${file}: worked out ${result.worked} ${result.worked === 1 ? 'question' : 'questions'}. No problems.\n`)
    break
  }
  case 'apply': {
    const [file, opsFile] = args
    if (!file || !opsFile) fail(`apply needs a course file and an operations file.\n${USAGE}`)
    const upgraded = upgradeCourse(readJson(file, 'course'))
    const checked = checkCourse(upgraded.input, kinds)
    const course = checked.ok ? checked.course : (upgraded.input as CourseDoc)
    const calls = readJson(opsFile, 'operations')
    if (!Array.isArray(calls)) fail('The operations file must be a JSON list of {"op", "args"}.')
    const result = applyOps(course, calls as OpCall[], kinds)
    if (!result.ok) fail(result.fix)
    writeFileSync(file, `${JSON.stringify(result.course, null, 2)}\n`)
    process.stdout.write(`Applied ${result.applied} ${result.applied === 1 ? 'operation' : 'operations'} to ${file}.\nUndo: ${JSON.stringify(result.undo)}\n`)
    break
  }
  case 'ops':
    process.stdout.write(`${JSON.stringify(listOps(), null, 2)}\n`)
    break
  case 'schema':
    process.stdout.write(`${JSON.stringify(courseJsonSchema(kinds), null, 2)}\n`)
    break
  case 'kinds':
    process.stdout.write(`${kindReference(kinds)}\n`)
    break
  default:
    fail(command ? `There is no command "${command}".\n${USAGE}` : USAGE)
}
