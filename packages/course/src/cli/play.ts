// A lesson a line at a time, for an AI or a script: JSON answers in, plain words out, through the same
// LessonEngine a learner's lesson runs on. Nothing that gives an answer away is shown before it is earned.
import { createInterface } from 'node:readline'
import type { CourseDoc } from '../doc.js'
import { taskOf, thingTiles, type LessonTypes, type SolveCluesInput } from '../lesson-types.js'
import { LessonEngine } from '../lesson.js'
import type { WorkspaceAnswer, WorkspaceInput, WriteCodeAnswer, WriteCodeInput } from '../parts/index.js'
import { taskOfWorkspace } from '../parts/workspace/declaration.js'
import { count } from './report.js'

type Lesson = CourseDoc['lessons'][number]
export interface Saves { read(lesson: Lesson): unknown; write(lesson: Lesson, save: unknown): void }

/** A page of code is judged by what its run came to, so it is run first, as Check does on the page. */
async function runBeforeCheck(engine: LessonEngine) {
  const { page, phase, answer, canCheck } = engine.read()
  if (phase !== 'ask' || !canCheck) return
  const print = (lines: readonly string[]) => { for (const line of lines) process.stdout.write(`> ${line}\n`) }
  if (page?.kind === 'write-code') {
    const { runCode } = await import('../work/code.js')
    const { code } = answer as WriteCodeAnswer
    const run = runCode(page.input as WriteCodeInput, code)
    print(run.printed)
    engine.send({ type: 'answer', value: { code, ran: { code, right: run.right, note: run.note } } satisfies WriteCodeAnswer })
  } else if (page?.kind === 'workspace') {
    const { runWorkspace } = await import('../work/workspace.js')
    const now = answer as WorkspaceAnswer
    const run = runWorkspace(taskOfWorkspace(page.input as WorkspaceInput), now.files)
    print(run.printed)
    engine.send({ type: 'answer', value: { ...now, ran: { of: run.code, right: run.right, note: run.note } } satisfies WorkspaceAnswer })
  }
}

const COMMANDS = ['check', 'try-again', 'show-answer', 'continue', 'restart'] as const

export async function playInLines(lesson: Lesson, lessonTypes: LessonTypes, saves: Saves) {
  const engine = new LessonEngine(lesson.pages, lessonTypes, { saved: saves.read(lesson) })
  const say = (line: string) => process.stdout.write(`${line}\n`)
  say(`Lesson: ${lesson.name} (${count(lesson.pages.length, 'page')})`)
  for (const notice of engine.notices) say(notice)
  say(`Send one line at a time: an answer as JSON, an action as JSON, or one of ${COMMANDS.join(', ')}, quit.`)

  const next = () => {
    const now = engine.read()
    return now.phase === 'ask' ? (now.canCheck ? 'check' : 'your answer, then check')
      : now.phase === 'hint' ? `a new answer${now.canShowAnswer ? ', or show-answer' : ''}` : 'continue'
  }
  // Time passes on every read, so it is left out when telling whether a line changed anything.
  const state = () => {
    const { spent, ...rest } = engine.read()
    return JSON.stringify(rest)
  }

  let shownActions = ''
  const show = () => {
    const now = engine.read()
    if (now.phase === 'done') return say(`\nFinished. ${now.firstRight.length} of ${now.graded.length} right first time.`)
    const page = now.page
    if (!page) return say('This lesson has no page that can be played.')
    const { answer, answers, worked, why, whyRight, mistakes, sameAs, goal, solution, hints, ...question } = page.input as Record<string, unknown>
    // Hints come after a wrong answer, and a list to put in order is not shown in its right order.
    if (page.kind === 'put-in-order') question.items = [...question.items as { id: string }[]].sort((a, b) => a.id.localeCompare(b.id))
    if (page.kind === 'solve-clues') question.things = thingTiles(page.input as SolveCluesInput).map(tile => tile.says)
    const shown = JSON.stringify(question, (key, value) => (key === 'hint' || key === 'solution' ? undefined : value?.hidden === true ? { hidden: true } : value))
    say(`\nPage ${now.index + 1} of ${now.count}: ${page.id} (${page.kind}). ${taskOf(page, lessonTypes)}`)
    if (page.before) say(`Above: ${JSON.stringify(page.before)}`)
    if (now.phase === 'ask' || now.phase === 'read') say(`Question: ${shown}`)
    if (now.phase === 'ask') say(`Your answer now: ${JSON.stringify(now.answer)}`)
    if (now.offers.length) {
      // Each action once per page in full, as a line that can be sent; after that only their names.
      const names = now.offers.map(offer => offer.action).join(', ')
      if (shownActions !== `${page.id}:${names}`) {
        shownActions = `${page.id}:${names}`
        say('Answer with actions, one JSON line each:')
        for (const { action, purpose, args } of now.offers) {
          const example = Object.fromEntries([['action', action], ...Object.entries(args).map(([arg, offer]) => [arg, offer.text ? `<${arg}>` : offer.oneOf[0] ?? ''])])
          const choices = Object.entries(args).filter(([, offer]) => offer.oneOf.length > 1).map(([arg, offer]) => ` ${arg} is one of: ${offer.oneOf.join(', ')}.`).join('')
          say(`  ${JSON.stringify(example)}  ${purpose}${choices}`)
        }
      } else say(`Actions: ${names}, as above.`)
    }
    if (now.phase === 'hint') say('Not yet.')
    if (now.phase === 'right') say(`Right: ${now.rightWords}`)
    if (now.phase === 'reveal') say(`The answer: ${now.rightWords}`)
    if (now.note) say(now.note)
    if (now.why && now.why !== now.note) say(now.why)
    say(`Next: ${next()}`)
  }

  show()
  const lines = createInterface({ input: process.stdin })
  for await (const line of lines) {
    const sent = line.trim()
    if (sent === 'quit') break
    const command = COMMANDS.find(name => name === sent)
    const before = state()
    if (command === 'check') await runBeforeCheck(engine)
    if (command) engine.send({ type: command })
    else {
      try {
        const value = JSON.parse(sent)
        engine.send(value?.action ? { type: 'act', call: value } : { type: 'answer', value })
      } catch {
        say(`"${sent}" is not JSON or a command. Send JSON, such as "half" or ["a","b"], or one of ${COMMANDS.join(', ')}, quit.`)
        continue
      }
    }
    if (state() === before) {
      say(`That line changes nothing on this page. Next: ${next()}`)
      continue
    }
    saves.write(lesson, engine.save())
    show()
    if (engine.read().phase === 'done') break
  }
  lines.close()
}
