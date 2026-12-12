// The message a learner pastes into their own AI, and the shorter one that asks for a change.
// The learner's words stay first, exactly, so they recognise what they are sending.
import { courseKinds } from '@syntax-platform/course/parts'
import type { CourseDoc, PageDoc } from '@syntax-platform/course'
import type { Ask, Mark, MarkKind } from '../contract'
import { authorExample, kindGuide } from './guide'
import { PLOT_EXAMPLE_LINES, linesFromPlot } from './plotLines'

/** The three shapes that were tried. `lines` failed least, so that is what we send. */
export type AnswerShape = 'lines' | 'short' | 'full'

export const ASK_SHAPE: AnswerShape = 'lines'

const EXAMPLE_NAME = 'Shape Example Only'

interface ChoiceExample {
  prompt: string
  choices: { id: string; label: string }[]
  answer: string
  why?: string
}

interface KeypadExample {
  prompt: string
  sameAs: string
  form?: string
  mistakes?: { entry: string; say: string }[]
  whyRight?: string
}

interface TextExample {
  title?: string
  body: string
}

function examples(): { text: TextExample; choose: ChoiceExample; keypad: KeypadExample } {
  const kinds = courseKinds()
  return {
    text: authorExample(kinds.get('text')!.example) as TextExample,
    choose: authorExample(kinds.get('choose-one')!.example) as ChoiceExample,
    keypad: authorExample(kinds.get('keypad')!.example) as KeypadExample,
  }
}

function whoLine(ask: Ask): string {
  if (ask.who === 'friend') return 'for a friend'
  if (ask.who === 'class') return 'for my class'
  return 'for me'
}

function lengthLine(ask: Ask): string {
  if (ask.length === 'half-hour') return 'in about half an hour'
  if (ask.length === 'unit') return 'as a whole unit'
  return 'in about ten minutes'
}

function sizeLine(ask: Ask): string {
  if (ask.length === 'ten-minutes') return 'Write one lesson, with 5 to 6 pages.'
  if (ask.length === 'half-hour') return 'Write two or three lessons. Each lesson has 5 to 8 pages.'
  return 'This is a whole unit. Write only the first lesson now, with 5 to 8 pages. Stop at the end of that lesson. I will reply "Next lesson" when I want another. Each later reply is one new lesson in the same shape, and it does not repeat a lesson you already wrote.'
}

function opener(ask: Ask): string {
  if (!ask.words.trim()) {
    // Nothing typed in Syntax: these are instructions the learner keeps in their AI, and they say
    // what they want to learn in each chat.
    return [
      `Whenever I tell you something I want to learn, write me a course I can do, ${whoLine(ask)}, ${lengthLine(ask)}.`,
      'If I have not said what I want to learn yet, ask me in one short friendly question and wait for my answer.',
      '',
      'Write a course I can do. Do the work. Do not lecture me.',
      'Write in the same language as I do.',
      'If what I ask is rude, vague, or hard to understand, still write the closest honest short course you can. Do not refuse, and do not scold.',
    ].join('\n')
  }
  return [
    `I want to learn this, ${whoLine(ask)}, ${lengthLine(ask)}:`,
    '',
    ask.words,
    '',
    'Write a course I can do. Do the work. Do not lecture me.',
    'Write in the same language as the words above.',
    'If the words are rude, vague, or hard to understand, still write the closest honest short course you can. Do not refuse, and do not scold.',
  ].join('\n')
}

function lessonRules(ask: Ask): string {
  return [
    'What makes a lesson:',
    'Start with something to do, then a short reading, then harder questions, then one that uses the idea somewhere new.',
    'One idea on a page.',
    'A lesson is 5 to 8 pages, and most of the pages are questions.',
    'A wrong choice is a mistake a real person makes, not a joke.',
    'Every question says why.',
    'A name is something you do, or a question you can answer.',
    sizeLine(ask),
    'At least 4 pages in a lesson are choices.',
    'Use at most one page where they type a number, and only when working it out is the point.',
    'Skip tiles unless the shape below fits the subject exactly.',
    'When the subject has a graph (lines, curves, growth, motion, waves), use one or two plot pages: the learner moves sliders or drags a point until the goal is met. A curve is a formula in x and the slider names, like m*x + b. A goal is a formula that must equal a number, like f(2) = 3. Start the sliders away from the goal. When the axes measure something, name it with its unit on the x and y lines, and keep the plot line to what to do.',
  ].join('\n')
}

function lineExample(): string {
  const { text, choose, keypad } = examples()
  const right = choose.choices.find(choice => choice.id === choose.answer)?.label ?? choose.answer
  const wrong = keypad.mistakes?.[0]
  return [
    `course: ${EXAMPLE_NAME}`,
    'about: How steep a line is. This shows the shape only.',
    'example: yes',
    '',
    'lesson: Find the Slope',
    `read: ${text.title ?? 'A short title'}`,
    text.body,
    '',
    `choose: ${choose.prompt}`,
    ...choose.choices.map(choice => `- ${choice.label}`),
    `answer: ${right}`,
    `why: ${choose.why ?? 'Say why the right one is right.'}`,
    '',
    'many: Which of these lines go up from left to right?',
    '- Rise 2, run 4',
    '- Rise 0, run 3',
    '- Rise 5, run 1',
    'answers: Rise 2, run 4 | Rise 5, run 1',
    'why: A line goes up when its rise is more than zero.',
    '',
    'match: Match each rise and run with its slope.',
    '- Rise 2, run 4 = 1/2',
    '- Rise 3, run 3 = 1',
    '- Rise 6, run 3 = 2',
    'why: Slope is rise over run.',
    '',
    ...PLOT_EXAMPLE_LINES,
    '',
    `type: ${keypad.prompt}`,
    `same: ${keypad.sameAs}`,
    `form: ${keypad.form ?? 'number'}`,
    wrong ? `wrong: ${wrong.entry} | ${wrong.say}` : 'wrong: 30 | That adds the two numbers instead of grouping them.',
    `why: ${keypad.whyRight ?? 'Say why the maths is right.'}`,
  ].join('\n')
}

function shortExample(): string {
  const { text, choose, keypad } = examples()
  const right = choose.choices.find(choice => choice.id === choose.answer)?.label ?? choose.answer
  const body = {
    name: EXAMPLE_NAME,
    about: 'How steep a line is. This shows the shape only.',
    example: 'yes',
    lessons: [
      {
        name: 'Find the Slope',
        pages: [
          { read: text.body, title: text.title },
          {
            choose: choose.prompt,
            choices: choose.choices.map(choice => choice.label),
            answer: right,
            why: choose.why,
          },
          {
            type: keypad.prompt,
            same: keypad.sameAs,
            form: keypad.form ?? 'number',
            wrong: (keypad.mistakes ?? []).map(mistake => ({ entry: mistake.entry, say: mistake.say })),
            why: keypad.whyRight,
          },
        ],
      },
    ],
  }
  return JSON.stringify(body, null, 2)
}

function fullExample(): string {
  const { text, choose, keypad } = examples()
  const body = {
    schemaVersion: 1,
    kind: 'course',
    id: 'shape-example-only',
    name: EXAMPLE_NAME,
    description: 'How steep a line is. This shows the shape only.',
    example: 'yes',
    levelSize: 4,
    lessons: [
      {
        id: 'find-the-slope',
        name: 'Find the Slope',
        pages: [
          { id: 'rise-over-run', kind: 'text', input: { title: text.title, body: text.body } },
          {
            id: 'what-is-the-slope',
            kind: 'choose-one',
            input: {
              prompt: choose.prompt,
              choices: choose.choices,
              answer: choose.answer,
              why: choose.why,
            },
          },
          {
            id: 'how-many-pencils',
            kind: 'keypad',
            input: {
              prompt: keypad.prompt,
              sameAs: keypad.sameAs,
              form: keypad.form ?? 'number',
              mistakes: keypad.mistakes ?? [],
              whyRight: keypad.whyRight,
            },
          },
        ],
      },
    ],
  }
  return JSON.stringify(body, null, 2)
}

function shapeRules(shape: AnswerShape): string {
  if (shape === 'short') {
    return [
      'Answer in the shape of the box below.',
      'A page is one of: read (a title and a short body), choose (the question, a list of choices, the answer in the same words as that choice, and why), type (the question, same, form, one wrong answer, and why), tiles (the question, line, pieces, one wrong placing, and why), or graph (one id from the list above).',
      'same is the maths taken from the question, not the final number you worked out.',
      'Do not write an answer that has already been worked out.',
      'The box is only the shape. Write about the subject in the words at the top, not about slope, unless that is what was asked.',
      'Do not copy the name Shape Example Only, and do not copy example: yes.',
      'Put the whole answer in one box, so the chat shows Copy, and write nothing after the box.',
    ].join('\n')
  }
  if (shape === 'full') {
    return [
      'Answer in the shape of the box below.',
      'You may leave out id. A name is enough.',
      'For a choice, answer is the id of the right choice.',
      'For a typed question, sameAs is the maths taken from the question, not the final number. form is number when the answer is one number.',
      'Do not write a worked field. It is filled in later.',
      'The box is only the shape. Write about the subject in the words at the top, not about slope, unless that is what was asked.',
      'Do not copy the name Shape Example Only.',
      'Put the whole answer in one box, so the chat shows Copy, and write nothing after the box.',
    ].join('\n')
  }
  return [
    'Answer in the shape of the box below.',
    'course names it. about is one line. lesson names something you do.',
    'choose is a question, then one dash for each choice, then answer (the right choice in the same words) and why.',
    'read is a short title, then one short paragraph.',
    'type is a question whose answer is a number. same is the maths taken from the question, not the final number. form is number. wrong is a likely mistake, a bar, then why a person would do that.',
    'many is a question with more than one right choice: one dash for each choice, then answers (every right choice in the same words, separated by |) and why.',
    'match is a question, then one dash for each pair written as left = right, then why.',
    'order is a question, then one dash for each step in the right order (Syntax shuffles them), then why.',
    'tiles is a question, then line with a ? for each empty space, then pieces (more pieces than spaces, separated by commas). Use it only when that shape is natural.',
    'Start with a choice, not a reading.',
    'The box is only the shape. Write about the subject in the words at the top, not about slope, unless that is what was asked.',
    'Do not copy the name Shape Example Only, and do not write the line example: yes.',
    'Put the whole answer in one box, so the chat shows Copy, and write nothing after the box.',
  ].join('\n')
}

function exampleOf(shape: AnswerShape): string {
  if (shape === 'short') return shortExample()
  if (shape === 'full') return fullExample()
  return lineExample()
}

function fence(body: string): string {
  return '```\n' + body.replace(/```/g, "'''") + '\n```'
}

/** The message for one shape. The proof tried all three; first() sends the winner. */
export function writeFirst(ask: Ask, shape: AnswerShape): string {
  return [opener(ask), '', lessonRules(ask), '', 'Pages you can use:', '', kindGuide(), '', shapeRules(shape), '', fence(exampleOf(shape)), ''].join('\n')
}

const MARK_SAY: Record<MarkKind, string> = {
  'too-hard': 'Too hard. Make the step smaller, and keep it about the same idea.',
  'too-easy': 'Too easy. Make it harder, but still fair.',
  'looks-wrong': 'This looks wrong. Make it right, and say why.',
  'more-like-this': 'More like this. Keep this page, and add one new page in the same lesson that feels like it.',
}

function textOf(value: unknown): string {
  return typeof value === 'string' ? value.trim() : ''
}

/** The page as the same lines we ask for, without the worked-out answer. */
export function pageAsLines(page: PageDoc): string {
  const input = page.input && typeof page.input === 'object' ? (page.input as Record<string, unknown>) : {}
  const id = `id: ${page.id}`
  if (page.kind === 'text') {
    const title = textOf(input.title)
    const body = textOf(input.body)
    return [title ? `read: ${title}` : `read: ${body}`, title ? body : '', id].filter(Boolean).join('\n')
  }
  if (page.kind === 'choose-one') {
    const choices = Array.isArray(input.choices) ? input.choices : []
    const labels = choices.map(choice => textOf((choice as { label?: unknown }).label)).filter(Boolean)
    const answerId = textOf(input.answer)
    const answer = choices.find(choice => textOf((choice as { id?: unknown }).id) === answerId)
    const answerLabel = answer ? textOf((answer as { label?: unknown }).label) : answerId
    return [`choose: ${textOf(input.prompt)}`, ...labels.map(label => `- ${label}`), `answer: ${answerLabel}`, textOf(input.why) ? `why: ${textOf(input.why)}` : '', id]
      .filter(Boolean)
      .join('\n')
  }
  if (page.kind === 'keypad') {
    const mistakes = Array.isArray(input.mistakes) ? input.mistakes : []
    const wrongs = mistakes
      .map(mistake => {
        const entry = textOf((mistake as { entry?: unknown }).entry)
        const say = textOf((mistake as { say?: unknown }).say)
        return entry && say ? `wrong: ${entry} | ${say}` : ''
      })
      .filter(Boolean)
    return [`type: ${textOf(input.prompt)}`, `same: ${textOf(input.sameAs)}`, textOf(input.form) ? `form: ${textOf(input.form)}` : '', ...wrongs, textOf(input.whyRight) ? `why: ${textOf(input.whyRight)}` : '', id]
      .filter(Boolean)
      .join('\n')
  }
  if (page.kind === 'build-from-tiles') {
    const pieces = Array.isArray(input.tiles) ? input.tiles.map(tile => textOf(tile)).filter(Boolean) : []
    return [`tiles: ${textOf(input.prompt)}`, `line: ${textOf(input.line)}`, pieces.length ? `pieces: ${pieces.join(', ')}` : '', textOf(input.whyRight) ? `why: ${textOf(input.whyRight)}` : '', id]
      .filter(Boolean)
      .join('\n')
  }
  if (page.kind === 'plot') return [...linesFromPlot(input), id].join('\n')
  if (page.kind === 'graph') return [`graph: ${textOf(input.graph)}`, id].join('\n')
  return [`${page.kind}:`, id, JSON.stringify(input)].join('\n')
}

function markedPages(course: CourseDoc, marks: Record<string, Mark>): { lesson: string; others: string; page: PageDoc; mark: Mark }[] {
  const found: { lesson: string; others: string; page: PageDoc; mark: Mark }[] = []
  for (const lesson of course.lessons) {
    for (const page of lesson.pages) {
      const mark = marks[page.id]
      if (!mark) continue
      const others = lesson.pages.filter(item => item.id !== page.id).map(item => item.id)
      found.push({
        lesson: lesson.name,
        others: others.length ? others.join(', ') : 'none',
        page,
        mark,
      })
    }
  }
  return found
}

export function writeChange(course: CourseDoc, marks: Record<string, Mark>, shape: AnswerShape): string {
  const pages = markedPages(course, marks)
  if (!pages.length) {
    return ['No page was marked, so do not rewrite the course.', course.name ? `The course is "${course.name}".` : '', ''].join('\n')
  }
  const blocks = pages.map((item, index) => {
    const note = item.mark.note?.trim() ? `They added: "${item.mark.note.trim()}"` : ''
    return [`Page ${index + 1}, in the lesson "${item.lesson}".`, MARK_SAY[item.mark.kind], note, `Leave these other pages in that lesson alone: ${item.others}.`, 'What is there now:', pageAsLines(item.page)].filter(Boolean).join('\n')
  })
  const replyShape =
    shape === 'lines'
      ? 'Reply with only the changed pages, in the same line shape, and keep each id line exactly as it is. For "more like this", include the page you kept and the new page after it. Put the reply in one box and write nothing after the box.'
      : 'Reply with only the changed pages, in the same shape as the first message, and keep each id exactly. Put the reply in one box and write nothing after the box.'
  const sample = fence(['lesson: Find the Slope', 'choose: The new question?', '- one real mistake', '- the right answer', 'answer: the right answer', 'why: One sentence.', 'id: the-same-id'].join('\n'))
  return [`The course is "${course.name}". Change only the pages below. Leave every other page as it is.`, '', ...blocks.flatMap(block => [block, '']), replyShape, '', sample, ''].join('\n')
}

export function first(ask: Ask): string {
  return writeFirst(ask, ASK_SHAPE)
}

export function change(course: CourseDoc, marks: Record<string, Mark>): string {
  return writeChange(course, marks, ASK_SHAPE)
}

/** True when what was pasted is Syntax's own message coming back, not the AI's answer. */
export function isOwnMessage(pasted: string, message: string): boolean {
  const a = pasted.trim()
  const b = message.trim()
  if (!a || !b) return false
  return a === b || a.startsWith(b.slice(0, 120))
}
