// The message a learner pastes into their AI, and a kind reading of what comes back.
// MSG replaces this file. The export name stays `messageWriter`.
import { checkCourse, upgradeCourse, type CourseDoc, type PageDoc } from '@syntax-platform/course'
import { siteCourseKinds } from '../../course/kinds'
import type { Answer, Ask, Mark, MessageWriter } from '../contract'

const MAX_CHARS = 400_000

const EXAMPLE: CourseDoc = {
  schemaVersion: 1,
  kind: 'course',
  id: 'rise-over-run',
  name: 'Rise Over Run',
  levelSize: 4,
  lessons: [
    {
      id: 'what-slope-means',
      name: 'What Slope Means',
      pages: [
        {
          id: 'the-idea',
          kind: 'text',
          input: {
            title: 'Rise over run',
            body: 'Slope is how far a line rises for each step it runs.',
          },
        },
        {
          id: 'try-one',
          kind: 'choose-one',
          input: {
            prompt: 'A line rises 2 for every 4 it runs. What is its slope?',
            choices: [
              { id: 'half', label: '1/2' },
              { id: 'two', label: '2' },
            ],
            answer: 'half',
            why: 'Slope is rise over run, and 2 over 4 is 1/2.',
          },
        },
      ],
    },
  ],
}

const RULES = [
  'Do something before you read about it.',
  'One idea on a page.',
  'A lesson is 5 to 8 pages, and most of them are questions.',
  'A wrong choice is a mistake a person really makes.',
  'Every question says why.',
  'Start easy, then harder, then use it somewhere new.',
  'A name is something you do, or a question you can answer.',
]

function whoLine(who: Ask['who']): string {
  if (who === 'friend') return 'Write it for a friend, the way you would explain it to them.'
  if (who === 'class') return 'Write it for a class, so it works on a screen everyone can see.'
  return 'Write it for me.'
}

function lengthLine(length: Ask['length']): string {
  if (length === 'ten-minutes') return 'Make one lesson of 5 to 8 pages. It should take about ten minutes.'
  if (length === 'unit') {
    return 'Make only the first lesson, with 5 to 8 pages. I will ask for the next lesson after this.'
  }
  return 'Make two or three lessons, each of 5 to 8 pages. It should take about half an hour.'
}

function first(ask: Ask): string {
  return [
    ask.words.trim(),
    '',
    'Write me a Syntax course on that.',
    whoLine(ask.who),
    lengthLine(ask.length),
    '',
    'What makes a good lesson:',
    ...RULES.map(line => `- ${line}`),
    '',
    'Each page is either a short reading or a question with one right answer.',
    'Answer with one block, and nothing after it. Here is a short example:',
    '',
    '```',
    JSON.stringify(EXAMPLE, null, 2),
    '```',
  ].join('\n')
}

const MARK_WORDS: Record<Mark['kind'], string> = {
  'too-hard': 'Too hard',
  'too-easy': 'Too easy',
  'looks-wrong': 'Looks wrong',
  'more-like-this': 'More like this',
}

function pageWords(page: PageDoc): string {
  const input = page.input
  if (!input || typeof input !== 'object') return 'A page'
  const record = input as Record<string, unknown>
  if (typeof record.prompt === 'string' && record.prompt.trim()) return record.prompt.trim()
  if (typeof record.title === 'string' && record.title.trim()) return record.title.trim()
  if (typeof record.body === 'string' && record.body.trim()) return record.body.trim().slice(0, 80)
  return 'A page'
}

function change(course: CourseDoc, marks: Record<string, Mark>): string {
  const lines: string[] = []
  for (const lesson of course.lessons) {
    for (const page of lesson.pages) {
      const mark = marks[page.id]
      if (!mark) continue
      const note = mark.note?.trim() ? ` ${mark.note.trim()}` : ''
      lines.push(`${lesson.name}. ${pageWords(page)}: ${MARK_WORDS[mark.kind]}.${note}`)
    }
  }
  const body = lines.length > 0 ? lines.join('\n') : 'No pages are marked. Keep the course as it is.'
  return [
    `Change only these pages of "${course.name}". Keep every other page as it is.`,
    '',
    body,
    '',
    'Send the whole course back as one block, and put nothing after it.',
  ].join('\n')
}

function fail(why: 'empty' | 'not-a-course' | 'cut-off' | 'needs-fixing', say: string, fixMessage: string): Answer {
  return { ok: false, why, say, fixMessage }
}

function loosen(text: string): string {
  const src = text.replace(/[\u201C\u201D]/g, '"').replace(/[\u2018\u2019]/g, "'")
  let out = ''
  let quote = false
  for (let i = 0; i < src.length; i += 1) {
    const ch = src[i]
    if (quote) {
      out += ch
      if (ch === '\\') {
        const next = src[i + 1]
        if (next) out += next
        i += 1
      } else if (ch === '"') quote = false
      continue
    }
    if (ch === '"') {
      quote = true
      out += ch
      continue
    }
    if (ch === '/' && src[i + 1] === '/') {
      while (i < src.length && src[i] !== '\n') i += 1
      continue
    }
    if (ch === '/' && src[i + 1] === '*') {
      i += 2
      while (i < src.length && !(src[i] === '*' && src[i + 1] === '/')) i += 1
      i += 1
      continue
    }
    if (ch === ',') {
      let j = i + 1
      while (j < src.length && /\s/.test(src[j] ?? '')) j += 1
      if (src[j] === '}' || src[j] === ']') continue
    }
    out += ch
  }
  return out
}

function matchBrace(text: string, start: number): number {
  let depth = 0
  let quote = false
  for (let i = start; i < text.length; i += 1) {
    const ch = text[i]
    if (quote) {
      if (ch === '\\') {
        i += 1
        continue
      }
      if (ch === '"') quote = false
      continue
    }
    if (ch === '"') {
      quote = true
      continue
    }
    if (ch === '{') depth += 1
    else if (ch === '}') {
      depth -= 1
      if (depth === 0) return i
    }
  }
  return -1
}

function parseBlock(text: string): unknown | undefined {
  try {
    return JSON.parse(text)
  } catch {
    try {
      return JSON.parse(loosen(text))
    } catch {
      return undefined
    }
  }
}

function blocksOf(text: string): string[] {
  const loosened = loosen(text)
  const fences = [...loosened.matchAll(/```[a-z]*\s*([\s\S]*?)```/gi)].map(match => match[1] ?? '')
  const sources = fences.length > 0 ? [...fences, loosened] : [loosened]
  const blocks: string[] = []
  for (const source of sources) {
    for (let i = 0; i < source.length; i += 1) {
      if (source[i] !== '{') continue
      const end = matchBrace(source, i)
      if (end > i) blocks.push(source.slice(i, end + 1))
    }
  }
  return blocks
}

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null
  return value as Record<string, unknown>
}

function slug(value: string, fallback: string): string {
  const next = value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64)
  return next || fallback
}

function looksLikeCourse(value: unknown): boolean {
  const record = asRecord(value)
  if (!record) return false
  if (Array.isArray(record.lessons)) return true
  const inner = asRecord(record.course)
  return Boolean(inner && Array.isArray(inner.lessons))
}

function unwrap(value: unknown): unknown {
  const record = asRecord(value)
  if (!record) return value
  if (Array.isArray(record.lessons)) return value
  const inner = asRecord(record.course)
  if (inner && Array.isArray(inner.lessons)) return inner
  return value
}

const COURSE_KEYS = ['schemaVersion', 'kind', 'id', 'name', 'description', 'facts', 'subject', 'author', 'levelSize', 'lessons']

function prepare(raw: unknown): { value: unknown; notes: string[] } {
  const notes: string[] = []
  const record = asRecord(raw)
  if (!record) return { value: raw, notes }
  const course: Record<string, unknown> = {}
  let extra = false
  for (const key of Object.keys(record)) {
    if (COURSE_KEYS.includes(key)) course[key] = record[key]
    else extra = true
  }
  if (extra) notes.push('A few extra details were left out.')
  let filled = false
  if (course.schemaVersion !== 1) {
    course.schemaVersion = 1
    filled = true
  }
  if (course.kind !== 'course') {
    course.kind = 'course'
    filled = true
  }
  if (typeof course.levelSize !== 'number') {
    course.levelSize = 4
    filled = true
  }
  const name = typeof course.name === 'string' && course.name.trim() ? course.name.trim().slice(0, 80) : 'Your Course'
  if (name !== course.name) {
    course.name = name
    filled = true
  }
  const id = typeof course.id === 'string' ? slug(course.id, slug(name, 'your-course')) : slug(name, 'your-course')
  if (id !== course.id) {
    course.id = id
    notes.push('A name was shortened so the course could open.')
  }
  if (filled) notes.push('A few missing details were filled in.')
  course.lessons = cleanLessons(course.lessons, notes)
  if (course.facts !== undefined && !factsOk(course.facts)) {
    delete course.facts
    notes.push('A line on the card was left out.')
  }
  return { value: course, notes }
}

function factsOk(value: unknown): boolean {
  if (!Array.isArray(value) || value.length > 3) return false
  return value.every(fact => typeof fact === 'string' && fact.trim().length >= 20 && fact.trim().length <= 140 && /[.!?]$/.test(fact.trim()))
}

function cleanLessons(value: unknown, notes: string[]): unknown[] {
  if (!Array.isArray(value)) return []
  const used = new Set<string>()
  const lessons: unknown[] = []
  value.forEach((lesson, index) => {
    const record = asRecord(lesson)
    if (!record) return
    const name = typeof record.name === 'string' && record.name.trim() ? record.name.trim().slice(0, 80) : `Lesson ${index + 1}`
    let id = typeof record.id === 'string' ? slug(record.id, slug(name, `lesson-${index + 1}`)) : slug(name, `lesson-${index + 1}`)
    while (used.has(id)) id = slug(`${id}-2`, `lesson-${index + 1}`)
    used.add(id)
    const pages = cleanPages(record.pages, id)
    lessons.push({ id, name, pages })
  })
  if (lessons.length !== value.length) notes.push('A lesson that was not finished was left out.')
  return lessons
}

function cleanPages(value: unknown, lessonId: string): unknown[] {
  if (!Array.isArray(value)) return []
  const used = new Set<string>()
  const pages: unknown[] = []
  value.forEach((page, index) => {
    const record = asRecord(page)
    if (!record || typeof record.kind !== 'string' || !record.kind.trim()) return
    let id = typeof record.id === 'string' ? slug(record.id, `${lessonId}-page-${index + 1}`) : `${lessonId}-page-${index + 1}`
    while (used.has(id)) id = slug(`${id}-2`, `${lessonId}-page-${index + 1}`)
    used.add(id)
    const next: Record<string, unknown> = { id, kind: record.kind.trim(), input: record.input }
    if (typeof record.task === 'string' && record.task.trim()) next.task = record.task.trim().slice(0, 60)
    pages.push(next)
  })
  return pages
}

function pageWorks(page: unknown, lessonId: string, lessonName: string): boolean {
  const trial = {
    schemaVersion: 1,
    kind: 'course',
    id: 'trial-course',
    name: 'Trial Course',
    levelSize: 4,
    lessons: [{ id: lessonId, name: lessonName, pages: [page] }],
  }
  return checkCourse(upgradeCourse(trial).input, siteCourseKinds).ok
}

function countPages(value: unknown): number {
  const record = asRecord(value)
  if (!record || !Array.isArray(record.lessons)) return 0
  return record.lessons.reduce((sum, lesson) => {
    const pages = asRecord(lesson)?.pages
    return sum + (Array.isArray(pages) ? pages.length : 0)
  }, 0)
}

function dropWeakPages(value: unknown): { value: unknown; dropped: number; kept: number } {
  const record = asRecord(value)
  if (!record || !Array.isArray(record.lessons)) return { value, dropped: 0, kept: 0 }
  let dropped = 0
  let kept = 0
  const lessons = record.lessons.flatMap(lesson => {
    const lessonRecord = asRecord(lesson)
    if (!lessonRecord || !Array.isArray(lessonRecord.pages)) return []
    const id = typeof lessonRecord.id === 'string' ? lessonRecord.id : 'lesson'
    const name = typeof lessonRecord.name === 'string' ? lessonRecord.name : 'Lesson'
    const pages = lessonRecord.pages.filter(page => {
      const ok = pageWorks(page, id, name)
      if (ok) kept += 1
      else dropped += 1
      return ok
    })
    if (pages.length === 0) return []
    return [{ ...lessonRecord, pages }]
  })
  return { value: { ...record, lessons }, dropped, kept }
}

function uniqueNotes(notes: string[]): string[] {
  return [...new Set(notes.filter(Boolean))]
}

function acceptCourse(raw: unknown): Answer | null {
  const upgraded = upgradeCourse(unwrap(raw))
  const prepared = prepare(upgraded.input)
  const notes = uniqueNotes([...upgraded.notes.map(() => 'A few missing details were filled in.'), ...prepared.notes])
  const originalPages = countPages(prepared.value)
  const checked = checkCourse(prepared.value, siteCourseKinds)
  if (checked.ok) {
    return { ok: true, course: checked.course, mended: notes }
  }
  const dropped = dropWeakPages(prepared.value)
  const again = checkCourse(dropped.value, siteCourseKinds)
  if (!again.ok || dropped.kept < 1) return null
  if (originalPages > 0 && dropped.kept * 2 < originalPages) return null
  const mended = uniqueNotes(notes)
  if (dropped.dropped > 0) mended.push('Some pages were left out. The rest is ready.')
  return { ok: true, course: again.course, mended }
}

function read(pasted: string, _before?: CourseDoc): Answer {
  const text = pasted.trim()
  if (!text) {
    return fail(
      'empty',
      "There's nothing to paste yet.",
      'Send the course as one block, and put nothing after it.',
    )
  }
  if (text.length > MAX_CHARS) {
    return fail(
      'cut-off',
      'That answer is too long to use.',
      'Send a shorter course, one lesson at a time, as one block, and put nothing after it.',
    )
  }
  const blocks = blocksOf(text)
  const parsed = blocks.map(parseBlock).filter((value): value is unknown => value !== undefined)
  const courses = parsed.filter(looksLikeCourse)
  if (courses.length === 0) {
    const opened = text.includes('{') || text.includes('```')
    const closed = (text.match(/\{/g) ?? []).length <= (text.match(/\}/g) ?? []).length && !text.trimEnd().endsWith(',')
    if (opened && !closed) {
      return fail(
        'cut-off',
        'The answer stopped in the middle.',
        'The answer stopped in the middle. Send the rest, or send the whole course again as one block, and put nothing after it.',
      )
    }
    return fail(
      'not-a-course',
      "That doesn't look like a course.",
      'That was not a course I can use. Send one course as a single block, from the first line to the last, and put nothing after it.',
    )
  }
  for (let i = courses.length - 1; i >= 0; i -= 1) {
    const accepted = acceptCourse(courses[i])
    if (accepted) return accepted
  }
  return fail(
    'needs-fixing',
    'That course needs another try.',
    'Some of that course could not be used. Send it again as one block, with every lesson and every page finished, and put nothing after it.',
  )
}

export const messageWriter: MessageWriter = { first, change, read }
