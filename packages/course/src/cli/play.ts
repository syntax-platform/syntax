// A lesson in a terminal. A person gets the lesson drawn, with the keys and motion. Anyone else gets the
// same lesson engine a line at a time: JSON answers in, plain words out, so an AI can play it too.
import { createInterface } from 'node:readline'
import type { CourseDoc, PageContent, PageDoc } from '../doc.js'
import { taskOf, type KindRegistry } from '../kinds.js'
import { LessonEngine, type LessonStep } from '../lesson.js'
import { answerArea } from './answers.js'
import { chart } from './chart.js'
import { count } from './report.js'
import { amber, bold, CONFETTI, courseColour, dim, ease, green, pick, red, Screen, width, wrap } from './terminal.js'
import { rich } from './words.js'
import { startValues, type PlotInput } from '../kinds/plot.js'

type Lesson = CourseDoc['lessons'][number]
export interface Saves { read(lesson: Lesson): unknown; write(lesson: Lesson, save: unknown): void }

// ---- For a person ------------------------------------------------------------------------------

const WIDE = 68

/** The lesson's top bar: one piece for each page, as in the app. `filling` draws one piece part way. */
function bar(steps: readonly LessonStep[], colour: (text: string) => string, filling?: { id: string; t: number }): string {
  const piece = Math.max(2, Math.floor((WIDE - steps.length + 1) / Math.max(1, steps.length)))
  return steps.map(({ id, state, outcome }) => {
    const on = outcome === 'none' || state === 'again' ? 0 : filling?.id === id ? Math.round(piece * filling.t) : piece
    return (outcome === 'miss' ? amber : colour)('━'.repeat(on)) + dim((state === 'now' ? '━' : '─').repeat(piece - on))
  }).join(' ')
}

function above(content: PageContent, colour: (text: string) => string): string[] {
  if ('text' in content) return [...wrap(rich(content.text), WIDE), '']
  if ('picture' in content) return [dim(`Picture: ${content.alt}`), '']
  if ('plot' in content) return [...chart(content.plot as PlotInput, startValues(content.plot as PlotInput), [colour, ...CONFETTI]), '']
  if ('motion' in content) return [dim('A moving graph is here in Syntax.'), '']
  return figure(content.figure, colour)
}

function figure(shown: unknown, colour: (text: string) => string): string[] {
  const f = shown as { type: 'code'; code: string } | { type: 'bars'; title: string; unit?: string; bars: { label: string; value: number }[] } | undefined
  if (!f) return []
  if (f.type === 'code') return [...f.code.split('\n').map(line => `${dim('│')} ${line}`), '']
  const most = Math.max(1, ...f.bars.map(b => b.value))
  return [f.title, ...f.bars.map(b => `${b.label.padEnd(12)} ${colour('█'.repeat(Math.round((b.value / most) * 30)))} ${b.value}${f.unit ? ` ${f.unit}` : ''}`), '']
}

function question(page: PageDoc, kinds: KindRegistry, colour: (text: string) => string): string[] {
  const input = page.input as { title?: string; body?: string; prompt?: string; figure?: unknown }
  const words = input.prompt ?? input.body ?? ''
  return [
    colour(taskOf(page, kinds)), '',
    ...(page.before ?? []).flatMap(content => above(content, colour)),
    ...(input.title ? [bold(rich(input.title)), ''] : []),
    ...wrap(rich(words), WIDE), '',
    ...figure(input.figure, colour),
  ]
}

const inset = (lines: readonly string[], by = 3) => lines.map(line => (line ? ' '.repeat(Math.max(0, by)) + line : ''))

/** Little pieces thrown up and falling, worked out from the time alone. */
function confetti(t: number, rows: number): string[] {
  const cells = Array.from({ length: rows }, () => Array<string>(WIDE).fill(' '))
  for (let i = 0; i < 46; i++) {
    const spread = ((i * 37) % 100) / 50 - 1
    const lift = 1.2 + ((i * 53) % 100) / 90
    const x = Math.round(WIDE / 2 + spread * t * WIDE * 0.6)
    const y = Math.round(rows - 1 - (lift * t * 2.4 - 2.9 * t * t) * rows * 0.75)
    if (cells[y]?.[x] !== undefined && t < 1) cells[y]![x] = CONFETTI[i % CONFETTI.length]!([...'•✦▪+·'][i % 5]!)
  }
  return cells.map(row => row.join('').trimEnd())
}

/** Plays one lesson. Answers whether it was finished. */
async function playLesson(screen: Screen, course: CourseDoc, lesson: Lesson, kinds: KindRegistry, saves: Saves, hasNext: boolean): Promise<boolean> {
  const colour = courseColour(course.colour)
  const engine = new LessonEngine(lesson.pages, kinds, { saved: saves.read(lesson), hasNext })
  const heading = `${bold(course.name)} ${dim('·')} ${lesson.name}`
  const frame = (steps: readonly LessonStep[], body: readonly string[], filling?: { id: string; t: number }) =>
    ['', `   ${heading}`, `   ${bar(steps, colour, filling)}`, '', ...body]

  for (;;) {
    let now = engine.read()
    if (now.phase === 'empty') return false
    if (now.phase === 'done') break
    const page = now.page!
    const asked = question(page, kinds, colour)
    const area = answerArea(page.kind, page.input, now.answer, now.phase === 'hint' ? now.tried.slice(0, -1) : now.tried)
    if (area && (now.phase !== 'ask' || now.tried.length)) area.show(now.answer)

    const said = (): string[] => {
      const note = now.note ? wrap(rich(now.note), WIDE) : []
      if (now.phase === 'hint') return ['', red(bold('Not yet.')), ...note]
      if (now.phase === 'right') return ['', green(bold('Right.')), ...note, ...wrap(rich(now.why), WIDE)]
      if (now.phase === 'reveal') return ['', amber(bold('The answer')), ...wrap(rich(now.rightWords), WIDE), ...wrap(rich(now.why), WIDE)]
      return note.length ? ['', ...note.map(amber)] : []
    }
    const body = (shift = 0, saidPart = 1) => {
      const judged = now.phase === 'hint' ? red : now.phase === 'right' ? green : now.phase === 'reveal' ? amber : colour
      const words = said()
      const keys = [now.phase === 'ask' && area?.help, `Enter ${now.button}`, now.canShowAnswer && 'S Show Answer', 'Esc Leave'].filter(Boolean).join('   ')
      return [
        ...inset(asked), ...inset(area?.lines(judged, now.phase !== 'ask' && now.phase !== 'read') ?? [], 3 + shift),
        ...inset(words.slice(0, Math.ceil(words.length * saidPart))), '', `   ${dim(keys)}`,
      ]
    }

    // The page arrives from the right, its first lines a little ahead of its last.
    await screen.animate(260, t => frame(now.steps, body().map((line, i) => {
      const gap = Math.round(10 * (1 - ease(Math.min(1, Math.max(0, t * 1.5 - i * 0.03)))))
      return line && t < 1 ? ' '.repeat(gap) + line : line
    })))

    for (let moved = false; !moved;) {
      const key = await screen.key()
      if (key.name === 'escape') return false
      if (key.name === 'return') {
        if (now.phase === 'ask' && area) {
          engine.send(area.send())
          // An answer that could not be read keeps its note; only a clean one is judged.
          now = engine.read().note ? engine.read() : engine.send({ type: 'check' })
          saves.write(lesson, engine.save())
          if (now.phase === 'hint') await screen.animate(340, t => frame(now.steps, body(Math.round(2.4 * Math.sin(t * Math.PI * 5) * (1 - t)), t)))
          else if (now.phase !== 'ask') {
            if (now.phase === 'reveal') area.show(now.shownAnswer)
            await screen.animate(420, t => frame(now.steps, body(0, ease(t)), { id: page.id, t: ease(t) }))
          }
        } else {
          engine.send({ type: now.phase === 'hint' ? 'try-again' : 'continue' })
          saves.write(lesson, engine.save())
          moved = true
        }
      } else if (now.canShowAnswer && key.name === 's') {
        now = engine.send({ type: 'show-answer' })
        area?.show(now.shownAnswer)
        saves.write(lesson, engine.save())
        await screen.animate(300, t => frame(now.steps, body(0, ease(t))))
      } else if (now.phase === 'ask' || now.phase === 'read') area?.key(key)
      if (!moved) screen.draw(frame(now.steps, body()))
    }
  }

  const { steps, firstRight, graded } = engine.read()
  const rows = 9
  await screen.animate(1500, t => {
    const count = Math.round(firstRight.length * ease(Math.min(1, t * 2)))
    const score = graded.length ? `${bold(String(count))} of ${graded.length} right first time.` : ''
    const lines = confetti(t, rows)
    const centred = (text: string) => ' '.repeat(Math.max(0, Math.round((WIDE - width(text)) / 2))) + text
    lines[4] = centred(bold(colour('Lesson Finished')))
    lines[6] = centred(score)
    return frame(steps, [...inset(lines), '', `   ${dim(hasNext ? 'Enter Next Lesson   Esc Leave' : 'Enter Done')}`])
  })
  return true
}

/** Plays a course for a person, from a lesson they name or choose, on to the next for as long as they like. */
export async function playForPerson(screen: Screen, course: CourseDoc, from: Lesson | undefined, kinds: KindRegistry, saves: Saves) {
  let at: number | null = from ? course.lessons.indexOf(from) : course.lessons.length === 1 ? 0 :
    await pick(screen, course.name, course.lessons.map(l => ({ name: l.name, note: `${l.pages.length} pages` })), courseColour(course.colour))
  while (at !== null && course.lessons[at]) {
    const finished = await playLesson(screen, course, course.lessons[at]!, kinds, saves, at + 1 < course.lessons.length)
    if (!finished) return
    const { name } = await screen.key()
    if (name !== 'return') return
    at += 1
  }
}

// ---- For anyone else ---------------------------------------------------------------------------

const COMMANDS = ['check', 'try-again', 'show-answer', 'continue', 'restart'] as const

export async function playInLines(lesson: Lesson, kinds: KindRegistry, saves: Saves) {
  const engine = new LessonEngine(lesson.pages, kinds, { saved: saves.read(lesson) })
  const say = (line: string) => process.stdout.write(`${line}\n`)
  say(`Lesson: ${lesson.name} (${count(lesson.pages.length, 'page')})`)
  for (const notice of engine.notices) say(notice)
  say(`Send one line at a time: an answer as JSON, an action as JSON, or one of ${COMMANDS.join(', ')}, quit.`)

  const show = () => {
    const now = engine.read()
    if (now.phase === 'done') return say(`\nFinished. ${now.firstRight.length} of ${now.graded.length} right first time.`)
    const page = now.page
    if (!page) return say('This lesson has no page that can be played.')
    const { answer, answers, worked, why, whyRight, mistakes, sameAs, goal, ...question } = page.input as Record<string, unknown>
    // Hints come after a wrong answer, and a list to put in order is not shown in its right order.
    if (page.kind === 'put-in-order') question.items = [...question.items as { id: string }[]].sort((a, b) => a.id.localeCompare(b.id))
    const shown = JSON.stringify(question, (key, value) => (key === 'hint' ? undefined : value))
    say(`\nPage ${now.index + 1} of ${now.count}: ${page.id} (${page.kind}). ${taskOf(page, kinds)}`)
    if (page.before) say(`Above: ${JSON.stringify(page.before)}`)
    if (now.phase === 'ask' || now.phase === 'read') say(`Question: ${shown}`)
    if (now.phase === 'ask') say(`Your answer now: ${JSON.stringify(now.answer)}`)
    if (now.offers.length) say(`Actions: ${JSON.stringify(now.offers)}`)
    if (now.phase === 'hint') say('Not yet.')
    if (now.phase === 'right') say(`Right: ${now.rightWords}`)
    if (now.phase === 'reveal') say(`The answer: ${now.rightWords}`)
    if (now.note) say(now.note)
    if (now.why) say(now.why)
    const next = now.phase === 'ask' ? (now.canCheck ? 'check' : 'your answer, then check')
      : now.phase === 'hint' ? `a new answer${now.canShowAnswer ? ', or show-answer' : ''}` : 'continue'
    say(`Next: ${next}`)
  }

  show()
  const lines = createInterface({ input: process.stdin })
  for await (const line of lines) {
    const sent = line.trim()
    if (sent === 'quit') break
    const command = COMMANDS.find(name => name === sent)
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
    saves.write(lesson, engine.save())
    show()
    if (engine.read().phase === 'done') break
  }
  lines.close()
}
