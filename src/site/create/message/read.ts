// Turns a pasted answer into a course. The paste is only text: nothing in it is run.
// Talk around it, curly quotes, trailing commas, comments and a missing close are mended.
// A page that still cannot be used is left out when most pages are good.
import { blankPlotLines, plotFromLines, type PlotLines } from './plotLines'
import { applyOp, checkCourse, newCourse, type CourseDoc, type PageDoc } from '@syntax-platform/course'
import { DESIGNED_GRAPHS, type DesignedGraph } from '@syntax-platform/course'
import { logInfo, logWarn } from '../../core/log'
import { siteCourseKinds } from '../../course/kinds'
import type { Answer } from '../contract'
import { workPageNow } from './workGate'

const MAX_PASTE = 100_000
const MAX_LESSONS = 12
const MAX_PAGES = 40
const ID_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

const SAY = {
  empty: 'Nothing was pasted. Copy the answer from your chat and paste it here.',
  'not-a-course': 'That does not look like a course. Paste the part that names the course and its pages.',
  'cut-off': 'The answer stops in the middle. Go back to the same chat, ask it to finish, and paste what comes back.',
  'needs-fixing': 'Most of those pages could not be used. Ask for the lesson again, with each question written out in full.',
  'too-long': 'That is too long to read. Paste only the answer, not the whole chat.',
} as const

const FIX = {
  empty: 'Nothing came through. Send the course again, in the same shape, in one box, and write nothing after the box.',
  'not-a-course':
    'That reply was not a course. Send it again: a course name, a lesson name, then the pages. Most pages are choices. Put it in one box and write nothing after the box.',
  'cut-off':
    'The last reply stopped in the middle. Continue from the last finished page, in the same shape, and do not start over. Put it in one box and write nothing after the box.',
  'needs-fixing':
    'Most of those pages could not be used. Send the lesson again. Each choice needs at least two answers and the right one written in the same words. A typed question needs the maths from the question, not only the final number. Put it in one box and write nothing after the box.',
  'too-long': 'Send only the course, in one box, and leave out the rest of the chat.',
} as const

interface LoosePage {
  id?: string
  kind: string
  fields: Record<string, unknown>
}

interface LooseLesson {
  id?: string
  name: string
  pages: LoosePage[]
}

interface LooseCourse {
  name: string
  about?: string
  lessons: LooseLesson[]
  example: boolean
}

interface Found {
  course: LooseCourse
  truncated: boolean
  closed: boolean
  chatter: boolean
}

interface Notes {
  matchedAnswer: number
  filledNames: number
  simplifiedTyped: number
  simplifiedTiles: number
  shortened: number
  splitReading: number
  closedMaths: number
  dropped: number
  /** Pages left out that a kind's checker refused, with its reason. */
  left: { what: string; why: string }[]
  addedLesson: number
  closedAnswer: boolean
  chatter: boolean
  earlyStop: boolean
  tail: boolean
  quotes: boolean
}

function notes(): Notes {
  return {
    matchedAnswer: 0,
    filledNames: 0,
    simplifiedTyped: 0,
    simplifiedTiles: 0,
    shortened: 0,
    splitReading: 0,
    closedMaths: 0,
    dropped: 0,
    left: [],
    addedLesson: 0,
    closedAnswer: false,
    chatter: false,
    earlyStop: false,
    tail: false,
    quotes: false,
  }
}

function fail(why: keyof typeof SAY): Answer {
  const event =
    why === 'empty'
      ? 'create.read.empty'
      : why === 'cut-off'
        ? 'create.read.cut_off'
        : why === 'needs-fixing'
          ? 'create.read.needs_fixing'
          : why === 'too-long'
            ? 'create.read.too_long'
            : 'create.read.not_a_course'
  logWarn('create', event, SAY[why], {})
  return { ok: false, why: why === 'too-long' ? 'not-a-course' : why, say: SAY[why], fixMessage: FIX[why] }
}

function straighten(text: string): string {
  return text
    .replace(/^\uFEFF/, '')
    .replace(/[\u201C\u201D\u201E\u201F\u00AB\u00BB]/g, '"')
    .replace(/[\u2018\u2019\u201A\u201B]/g, "'")
    .replace(/\u00A0/g, ' ')
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, '&')
    .replace(/&#39;|&apos;/g, "'")
}

function clip(text: string, max: number): string {
  const trimmed = text.replace(/\s+/g, ' ').trim()
  if (trimmed.length <= max) return trimmed
  const cut = trimmed.slice(0, max)
  const space = cut.lastIndexOf(' ')
  return (space > max * 0.6 ? cut.slice(0, space) : cut).trim()
}

function isId(value: string): boolean {
  return ID_RE.test(value) && value.length <= 64
}

function slug(text: string, fallback: string): string {
  const ascii = text.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
  let made = ascii.replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')
  if (made.length > 60) made = made.slice(0, 60).replace(/-+$/, '')
  return made && isId(made) ? made : fallback
}

function uniqueId(base: string, used: Set<string>): string {
  const root = isId(base) ? base : slug(base, 'page')
  let id = root
  let n = 2
  while (used.has(id) || !isId(id)) {
    const suffix = `-${n}`
    id = `${root.slice(0, 64 - suffix.length).replace(/-+$/, '')}${suffix}`
    n += 1
    if (n > 1000) {
      id = `page-${used.size + 1}`
      break
    }
  }
  used.add(id)
  return id
}

function own(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null
  const out: Record<string, unknown> = {}
  for (const key of Object.keys(value)) {
    if (key === '__proto__' || key === 'constructor' || key === 'prototype') continue
    out[key] = (value as Record<string, unknown>)[key]
  }
  return out
}

function textOf(value: unknown): string {
  return typeof value === 'string' ? value.trim() : typeof value === 'number' && Number.isFinite(value) ? String(value) : ''
}

function firstText(obj: Record<string, unknown>, keys: string[]): string {
  for (const key of keys) {
    const text = textOf(obj[key])
    if (text) return text
  }
  return ''
}

function stripShare(text: string): { text: string; stripped: boolean } {
  let stripped = false
  const kept = text.split(/\r?\n/).filter(line => {
    const trimmed = line.trim()
    if (!trimmed) return true
    if (/^https?:\/\/\S+$/i.test(trimmed)) {
      stripped = true
      return false
    }
    if (/^(shared (from|via)|sent from my |get the app|download the app|tap to )/i.test(trimmed)) {
      stripped = true
      return false
    }
    return true
  })
  return { text: kept.join('\n'), stripped }
}

function fencesOf(text: string): string[] {
  const out: string[] = []
  const closed = /```[^\n]*\n([\s\S]*?)```/g
  let match: RegExpExecArray | null
  let end = 0
  while ((match = closed.exec(text))) {
    if (match[1]?.trim()) out.push(match[1])
    end = match.index + match[0].length
  }
  const rest = text.slice(end)
  const open = /```[^\n]*\n([\s\S]*)$/.exec(rest)
  if (open?.[1]?.trim()) out.push(open[1])
  return out
}

function stripComments(input: string): string {
  let out = ''
  let inString = false
  let escape = false
  for (let i = 0; i < input.length; i += 1) {
    const c = input[i]!
    if (inString) {
      out += c
      if (escape) escape = false
      else if (c === '\\') escape = true
      else if (c === '"') inString = false
      continue
    }
    if (c === '"') {
      inString = true
      out += c
      continue
    }
    if (c === '/' && input[i + 1] === '/') {
      while (i < input.length && input[i] !== '\n') i += 1
      out += '\n'
      continue
    }
    if (c === '/' && input[i + 1] === '*') {
      i += 2
      while (i < input.length && !(input[i] === '*' && input[i + 1] === '/')) i += 1
      i += 1
      continue
    }
    out += c
  }
  return out
}

function stripTrailingCommas(input: string): string {
  let out = ''
  let inString = false
  let escape = false
  for (let i = 0; i < input.length; i += 1) {
    const c = input[i]!
    if (inString) {
      out += c
      if (escape) escape = false
      else if (c === '\\') escape = true
      else if (c === '"') inString = false
      continue
    }
    if (c === '"') {
      inString = true
      out += c
      continue
    }
    if (c === ',') {
      let j = i + 1
      while (j < input.length && /\s/.test(input[j]!)) j += 1
      if (input[j] === '}' || input[j] === ']') continue
    }
    out += c
  }
  return out
}

/** Closes a value that was left open, and drops anything after it. */
function takeJson(input: string): { text: string; closed: boolean; cut: boolean } | null {
  const start = input.search(/[\[{]/)
  if (start < 0) return null
  const source = stripTrailingCommas(stripComments(input.slice(start)))
  let inString = false
  let escape = false
  const stack: string[] = []
  let started = false
  for (let i = 0; i < source.length; i += 1) {
    const c = source[i]!
    if (inString) {
      if (escape) {
        escape = false
        continue
      }
      if (c === '\\') escape = true
      else if (c === '"') inString = false
      continue
    }
    if (c === '"') {
      inString = true
      continue
    }
    if (c === '{' || c === '[') {
      started = true
      stack.push(c === '{' ? '}' : ']')
      continue
    }
    if ((c === '}' || c === ']') && stack[stack.length - 1] === c) {
      stack.pop()
      if (started && stack.length === 0) return { text: source.slice(0, i + 1), closed: false, cut: false }
    }
  }
  if (!started) return null
  let text = source
  const cut = inString
  if (inString) text += '"'
  while (stack.length) text += stack.pop()
  return { text, closed: true, cut }
}

function parseJson(input: string): { value: unknown; closed: boolean; cut: boolean } | null {
  const taken = takeJson(input)
  if (!taken) return null
  try {
    return { value: JSON.parse(taken.text) as unknown, closed: taken.closed, cut: taken.cut }
  } catch {
    return null
  }
}

function looksLikeLines(text: string): boolean {
  return /^(course|lesson|read|text|choose|pick|many|match|order|type|keypad|tiles|graph)\s*:/im.test(text)
}

function pageCount(course: LooseCourse): number {
  return course.lessons.reduce((sum, lesson) => sum + lesson.pages.length, 0)
}

function isExampleName(name: string, example: boolean, pages: number): boolean {
  if (name.trim().toLowerCase() === 'shape example only') return true
  return example && pages <= 4
}

const PAGE_KEYS = new Set(['read', 'text', 'choose', 'pick', 'choose-one', 'many', 'match', 'order', 'type', 'keypad', 'tiles', 'build-from-tiles', 'graph', 'plot'])

function lineKey(line: string): { key: string; value: string } | null {
  const cleaned = line
    .trim()
    .replace(/^\*\*([^*]+)\*\*\s*:?\s*/, '$1: ')
    .replace(/^#+\s+/, '')
  const match = /^(course|name|about|description|subject|lesson|read|text|choose|pick|choose-one|type|keypad|tiles|build-from-tiles|graph|many|match|order|plot|curve|slider|point|goal|say|hint|title|answers?|why|same(?:\s*as)?|form|pad|line|pieces|wrong|id|example|choices)\s*:\s*(.*)$/i.exec(cleaned)
  if (!match) return null
  return { key: match[1]!.toLowerCase().replace(/\s+/g, ''), value: (match[2] ?? '').trim() }
}

function choiceLabel(line: string): string | null {
  const match = /^(?:[-*+]|\d+[.)]|[A-Ea-e][.)])\s+(.+)$/.exec(line.trim())
  return match?.[1]?.trim() || null
}

interface LinePage {
  kind: string
  id?: string
  title: string
  prompt: string
  body: string
  choices: string[]
  answer: string
  why: string
  same: string
  form: string
  pad: string
  line: string
  pieces: string
  wrongs: string[]
  graph: string
  /** Set on a plot page: its curves, sliders, points and goal as written. */
  plot?: PlotLines
}

function blankPage(kind: string, value: string): LinePage {
  const page: LinePage = {
    kind,
    title: '',
    prompt: '',
    body: '',
    choices: [],
    answer: '',
    why: '',
    same: '',
    form: '',
    pad: '',
    line: '',
    pieces: '',
    wrongs: [],
    graph: '',
  }
  if (kind === 'text') page.title = value
  else if (kind === 'graph') page.graph = value
  else page.prompt = value
  if (kind === 'plot') page.plot = blankPlotLines(value)
  return page
}

function sealPage(page: LinePage): LinePage {
  if (page.kind === 'text' && !page.body.trim() && page.title.trim()) {
    page.body = page.title
    page.title = ''
  }
  return page
}

function pageIncomplete(page: LinePage): boolean {
  if (page.kind === 'text') return !page.body.trim() && !page.title.trim()
  if (page.kind === 'choose-one') return page.choices.length < 2
  if (page.kind === 'keypad') return !page.same.trim()
  if (page.kind === 'build-from-tiles') return !page.line.trim() || !page.pieces.trim()
  if (page.kind === 'graph') return !page.graph.trim()
  if (page.kind === 'plot') return !page.plot || (page.plot.curves.length === 0 && page.plot.points.length === 0)
  if (page.kind === 'choose-many' || page.kind === 'match-pairs' || page.kind === 'put-in-order') return page.choices.length < 3
  return false
}

function kindOfKey(key: string): string | null {
  if (key === 'read' || key === 'text') return 'text'
  if (key === 'choose' || key === 'pick' || key === 'choose-one') return 'choose-one'
  if (key === 'type' || key === 'keypad') return 'keypad'
  if (key === 'tiles' || key === 'build-from-tiles') return 'build-from-tiles'
  if (key === 'graph') return 'graph'
  if (key === 'many') return 'choose-many'
  if (key === 'match') return 'match-pairs'
  if (key === 'order') return 'put-in-order'
  if (key === 'plot') return 'plot'
  return null
}

function linesToCourse(text: string): { course: LooseCourse; truncated: boolean } | null {
  const lessons: { id?: string; name: string; pages: LinePage[] }[] = []
  let name = ''
  let about = ''
  let example = false
  let lessonName = ''
  let lessonId = ''
  let pages: LinePage[] = []
  let current: LinePage | null = null
  let field: 'prompt' | 'body' | 'why' | 'same' | 'title' = 'prompt'
  let sawLessonOrCourse = false

  const pushPage = () => {
    if (!current) return
    pages.push(sealPage(current))
    current = null
  }
  const pushLesson = () => {
    pushPage()
    if (!lessonName && !pages.length) return
    lessons.push({ id: lessonId || undefined, name: lessonName || `Lesson ${lessons.length + 1}`, pages })
    pages = []
    lessonName = ''
    lessonId = ''
  }

  const lines = text.split(/\r?\n/)
  for (const raw of lines) {
    const trimmed = raw.trim()
    if (!trimmed) {
      if (current?.kind === 'text' && current.body) current.body += '\n'
      continue
    }
    const keyed = lineKey(trimmed)
    if (keyed?.key === 'example' && /^(yes|true)$/i.test(keyed.value)) {
      example = true
      continue
    }
    if (keyed && (keyed.key === 'course' || keyed.key === 'name') && !PAGE_KEYS.has(keyed.key)) {
      if (name && (lessons.length || pages.length || current)) pushLesson()
      name = keyed.value || name
      sawLessonOrCourse = true
      continue
    }
    if (keyed && (keyed.key === 'about' || keyed.key === 'description')) {
      about = keyed.value
      continue
    }
    if (keyed?.key === 'subject') continue
    if (keyed?.key === 'lesson') {
      pushLesson()
      lessonName = keyed.value || `Lesson ${lessons.length + 1}`
      sawLessonOrCourse = true
      continue
    }
    const asKind = keyed ? kindOfKey(keyed.key) : null
    if (keyed?.key === 'tiles' && current?.kind === 'build-from-tiles' && current.prompt && keyed.value.length < 80 && !keyed.value.includes('?')) {
      current.pieces = keyed.value
      field = 'prompt'
      continue
    }
    if (asKind) {
      pushPage()
      current = blankPage(asKind, keyed!.value)
      field = asKind === 'text' ? 'body' : 'prompt'
      continue
    }
    if (!current) continue
    if (current.kind === 'plot' && current.plot) {
      const plot = current.plot
      const axis = /^(x|y)\s*:\s*(.+)$/i.exec(trimmed)
      if (axis) {
        plot[axis[1]!.toLowerCase() as 'x' | 'y'] = axis[2]!.trim()
        continue
      }
      if (keyed?.key === 'curve') { plot.curves.push(keyed.value); continue }
      if (keyed?.key === 'slider') { plot.sliders.push(keyed.value); continue }
      if (keyed?.key === 'point') { plot.points.push(keyed.value); continue }
      if (keyed?.key === 'goal') { plot.goals.push(keyed.value); continue }
      if (keyed?.key === 'say') { plot.say = keyed.value; continue }
      if (keyed?.key === 'hint') { plot.hint = keyed.value; continue }
      if (keyed?.key === 'why') { plot.why = keyed.value; current.why = keyed.value; field = 'why'; continue }
    }
    if (keyed?.key === 'id') {
      if (!lessonId && !current.prompt && !current.body && !current.title) lessonId = keyed.value
      else current.id = keyed.value
      continue
    }
    if (keyed?.key === 'title') {
      current.title = keyed.value
      field = 'title'
      continue
    }
    if (keyed?.key === 'answer' || keyed?.key === 'answers') {
      current.answer = keyed.value
      continue
    }
    if (keyed?.key === 'why') {
      current.why = keyed.value
      field = 'why'
      continue
    }
    if (keyed?.key === 'same' || keyed?.key === 'sameas') {
      current.same = keyed.value
      field = 'same'
      continue
    }
    if (keyed?.key === 'form') {
      current.form = keyed.value
      continue
    }
    if (keyed?.key === 'pad') {
      current.pad = keyed.value
      continue
    }
    if (keyed?.key === 'line') {
      current.line = keyed.value
      continue
    }
    if (keyed?.key === 'pieces') {
      current.pieces = keyed.value
      continue
    }
    if (keyed?.key === 'wrong') {
      current.wrongs.push(keyed.value)
      continue
    }
    if (keyed?.key === 'choices') {
      for (const part of keyed.value.split(/[,|]/)) {
        if (part.trim()) current.choices.push(part.trim())
      }
      continue
    }
    if (current.kind === 'choose-one' || current.kind === 'choose-many' || current.kind === 'match-pairs' || current.kind === 'put-in-order') {
      const choice = choiceLabel(trimmed)
      if (choice) {
        current.choices.push(choice)
        continue
      }
    }
    if (current.kind === 'graph' && !current.graph) {
      current.graph = trimmed
      continue
    }
    if (field === 'why') current.why = `${current.why} ${trimmed}`.trim()
    else if (field === 'same') current.same = `${current.same} ${trimmed}`.trim()
    else if (current.kind === 'text') {
      if (!current.body && current.title && current.title.length <= 80) current.body = trimmed
      else current.body = current.body ? `${current.body}\n${trimmed}` : trimmed
    } else if (field === 'prompt' || !current.prompt) {
      current.prompt = current.prompt ? `${current.prompt} ${trimmed}` : trimmed
    } else current.prompt = `${current.prompt} ${trimmed}`
  }
  pushLesson()
  if (!sawLessonOrCourse) return null
  const looseLessons: LooseLesson[] = []
  let truncated = false
  for (const lesson of lessons) {
    const ready = lesson.pages.slice()
    if (ready.length && pageIncomplete(ready[ready.length - 1]!)) {
      ready.pop()
      truncated = true
    }
    const pagesOut = ready.filter(page => !pageIncomplete(page)).map(linePageToLoose)
    if (pagesOut.length) looseLessons.push({ id: lesson.id, name: lesson.name, pages: pagesOut })
  }
  if (!looseLessons.length) return null
  const course: LooseCourse = {
    name: name || looseLessons[0]!.name,
    about: about || undefined,
    lessons: looseLessons,
    example: isExampleName(name, example, looseLessons.reduce((sum, lesson) => sum + lesson.pages.length, 0)),
  }
  return { course, truncated }
}

function splitWrong(value: string): { left: string; say: string } | null {
  const parts = value.split(/\s+\|\s+/)
  if (parts.length < 2) return { left: value.trim(), say: '' }
  const say = parts.pop()!.trim()
  const left = parts.join(' | ').trim()
  if (!left) return null
  return { left, say }
}

function linePageToLoose(page: LinePage): LoosePage {
  const fields: Record<string, unknown> = {}
  if (page.kind === 'text') {
    if (page.title.trim()) fields.title = page.title.trim()
    fields.body = page.body.trim() || page.title.trim()
  } else if (page.kind === 'choose-one') {
    fields.prompt = page.prompt
    fields.choices = page.choices
    if (page.answer) fields.answer = page.answer
    if (page.why) fields.why = page.why
  } else if (page.kind === 'keypad') {
    fields.prompt = page.prompt
    fields.sameAs = page.same
    if (page.form) fields.form = page.form
    if (page.pad) fields.pad = page.pad
    if (page.why) fields.whyRight = page.why
    if (page.wrongs.length) fields.wrong = page.wrongs
  } else if (page.kind === 'build-from-tiles') {
    fields.prompt = page.prompt
    fields.line = page.line
    fields.pieces = page.pieces
    if (page.why) fields.whyRight = page.why
    if (page.wrongs.length) fields.wrong = page.wrongs
  } else if (page.kind === 'graph') {
    fields.graph = page.graph
  } else if (page.kind === 'choose-many') {
    const choices = withIds(page.choices.map(label => cleanMarked(label)))
    const named = page.answer.split(/\s*\|\s*|\s*;\s*/).map(part => part.trim()).filter(Boolean)
    // Each named answer is matched against all the choices, so "B" or "2" means the second choice.
    const picked = new Set(choices.filter(choice => choice.correct).map(choice => choice.id))
    for (const name of named) {
      const found = matchAnswer(choices, name)
      if (found) picked.add(found.id)
    }
    const answers = choices.filter(choice => picked.has(choice.id)).map(choice => choice.id)
    fields.input = { prompt: page.prompt, choices: choices.map(({ id, label }) => ({ id, label })), answers, ...(page.why ? { why: page.why } : {}) }
  } else if (page.kind === 'match-pairs') {
    const used = new Set<string>()
    const pairs = page.choices
      .map(line => line.split(/\s+(?:=|->|→|—|–)\s+|\s+-\s+/))
      .filter(parts => parts.length >= 2 && parts[0]!.trim() && parts.slice(1).join(' ').trim())
      .map((parts, index) => ({
        id: uniqueId(slug(parts[0]!, `p${index + 1}`), used),
        left: clip(parts[0]!.trim(), 120),
        right: clip(parts.slice(1).join(' - ').trim(), 120),
      }))
    fields.input = { prompt: page.prompt, pairs, ...(page.why ? { why: page.why } : {}) }
  } else if (page.kind === 'plot' && page.plot) {
    fields.input = plotFromLines({ ...page.plot, prompt: page.prompt, why: page.plot.why || page.why })
  } else if (page.kind === 'put-in-order') {
    const items = withIds(page.choices.map(label => ({ label, correct: false }))).map(({ id, label }) => ({ id, label }))
    fields.input = { prompt: page.prompt, items, ...(page.why ? { why: page.why } : {}) }
  }
  return { id: page.id, kind: page.kind, fields }
}

function graphId(value: string): DesignedGraph | null {
  const raw = value.trim().toLowerCase()
  const head = raw.split(/[\s:]/)[0] ?? raw
  if (head in DESIGNED_GRAPHS) return head as DesignedGraph
  if (raw in DESIGNED_GRAPHS) return raw as DesignedGraph
  for (const [id, what] of Object.entries(DESIGNED_GRAPHS)) {
    if (what.toLowerCase() === raw) return id as DesignedGraph
  }
  return null
}

function choicesOf(value: unknown): { label: string; correct: boolean; id?: string }[] {
  const items: unknown[] = Array.isArray(value)
    ? value
    : typeof value === 'string'
      ? value.split(/\n|\s*[|]\s*/).filter(part => part.trim())
      : []
  const out: { label: string; correct: boolean; id?: string }[] = []
  for (const item of items) {
    if (typeof item === 'string' || typeof item === 'number') {
      const marked = cleanMarked(String(item))
      if (marked.label) out.push(marked)
      continue
    }
    const obj = own(item)
    if (!obj) continue
    const label = firstText(obj, ['label', 'text', 'choice', 'value', 'answer', 'name'])
    const marked = cleanMarked(label)
    if (!marked.label) continue
    if (obj.correct === true || obj.right === true) marked.correct = true
    const id = textOf(obj.id)
    out.push(id && isId(id) ? { label: marked.label, correct: marked.correct, id } : marked)
  }
  return out
}

function cleanMarked(label: string): { label: string; correct: boolean } {
  let text = label.trim().replace(/^[-*]\s+/, '')
  let correct = false
  if (/\(\s*correct\s*\)|[✓✔]\s*$|\*\s*$/i.test(text)) correct = true
  text = text.replace(/\s*\(\s*correct\s*\)\s*/gi, '').replace(/\s*[✓✔]\s*$/g, '').replace(/\s*\*\s*$/g, '').trim()
  return { label: text, correct }
}

function withIds(raw: { label: string; correct: boolean; id?: string }[]): { id: string; label: string; correct: boolean }[] {
  const used = new Set<string>()
  return raw.slice(0, 8).map((choice, index) => {
    const base = choice.id && isId(choice.id) ? choice.id : slug(choice.label, `c${index + 1}`)
    const id = uniqueId(base, used)
    return { id, label: clip(choice.label, 120), correct: choice.correct }
  })
}

function matchAnswer(choices: { id: string; label: string }[], answer: string): { id: string; byWords: boolean } | null {
  const raw = answer.trim()
  if (!raw) return null
  const byId = choices.find(choice => choice.id === raw || choice.id === slug(raw, ''))
  if (byId && (byId.id === raw || isId(raw))) return { id: byId.id, byWords: byId.id !== raw }
  const lower = raw.toLowerCase()
  const byLabel = choices.find(choice => choice.label.trim().toLowerCase() === lower)
  if (byLabel) return { id: byLabel.id, byWords: true }
  const letter = /^([a-e])(?:[).:\s]|$)/i.exec(raw)
  if (letter) {
    const index = letter[1]!.toLowerCase().charCodeAt(0) - 97
    if (choices[index]) return { id: choices[index].id, byWords: true }
  }
  const number = /^(\d+)(?:[).:\s]|$)/.exec(raw)
  if (number) {
    const index = Number(number[1]) - 1
    if (choices[index]) return { id: choices[index].id, byWords: true }
  }
  if (lower.length > 1) {
    const contains = choices.find(choice => {
      const label = choice.label.trim().toLowerCase()
      return label.length > 1 && (lower.includes(label) || label.includes(lower))
    })
    if (contains) return { id: contains.id, byWords: true }
  }
  return null
}

function closeMarks(text: string, book: Notes): string {
  let next = text
  const dollars = (next.match(/\$/g) ?? []).length
  const ticks = (next.match(/`/g) ?? []).length
  if (dollars % 2 === 1) {
    next += '$'
    book.closedMaths += 1
  }
  if (ticks % 2 === 1) {
    next += '`'
    book.closedMaths += 1
  }
  return next
}

function tidyMaths(text: string): string {
  let next = text.trim()
  if (next.startsWith('$') && next.endsWith('$') && next.length > 2) next = next.slice(1, -1).trim()
  next = next.replace(/−/g, '-').replace(/\\cdot/g, '\\times')
  next = next.replace(/(\d)\s+x\s+(\d)/gi, '$1 \\times $2')
  return next
}

function formOf(value: string, sameAs: string): 'any' | 'number' | 'fraction' | 'decimal' | 'expanded' | undefined {
  const raw = value.trim().toLowerCase()
  if (raw === 'any' || raw === 'number' || raw === 'fraction' || raw === 'decimal' || raw === 'expanded') return raw
  if (/fraction|lowest/.test(raw)) return 'fraction'
  if (/decimal/.test(raw)) return 'decimal'
  if (/expand|multiply/.test(raw)) return 'expanded'
  if (/number|whole/.test(raw)) return 'number'
  if (!value.trim()) return /[a-z]/i.test(sameAs.replace(/\\[a-z]+/g, '')) ? 'any' : 'number'
  return undefined
}

function mistakesOf(value: unknown): { entry: string; say: string }[] {
  const items = Array.isArray(value) ? value : typeof value === 'string' ? [value] : []
  const out: { entry: string; say: string }[] = []
  for (const item of items) {
    if (typeof item === 'string') {
      const split = splitWrong(item)
      if (split?.left) out.push({ entry: tidyMaths(split.left), say: split.say || 'That is a mistake a person often makes.' })
      continue
    }
    const obj = own(item)
    if (!obj) continue
    const entry = firstText(obj, ['entry', 'answer', 'typed', 'text'])
    const say = firstText(obj, ['say', 'why', 'because'])
    if (entry) out.push({ entry: tidyMaths(entry), say: say || 'That is a mistake a person often makes.' })
  }
  return out.slice(0, 8)
}

function tileMistakes(value: unknown, spaces: number): { tiles: string[]; say: string }[] {
  const items = Array.isArray(value) ? value : typeof value === 'string' ? [value] : []
  const out: { tiles: string[]; say: string }[] = []
  for (const item of items) {
    if (typeof item === 'string') {
      const split = splitWrong(item)
      if (!split) continue
      const tiles = split.left.split(/\s*,\s*/).map(part => part.trim()).filter(Boolean)
      if (tiles.length) out.push({ tiles, say: split.say || 'That placing is a mistake a person often makes.' })
      continue
    }
    const obj = own(item)
    if (!obj) continue
    const tiles = Array.isArray(obj.tiles) ? obj.tiles.map(tile => textOf(tile)).filter(Boolean) : []
    const say = firstText(obj, ['say', 'why', 'because'])
    if (tiles.length) out.push({ tiles, say: say || 'That placing is a mistake a person often makes.' })
  }
  return out.filter(item => !spaces || item.tiles.length === spaces).slice(0, 8)
}

function piecesOf(value: unknown): string[] {
  if (Array.isArray(value)) return value.map(item => textOf(item)).filter(Boolean).slice(0, 10)
  if (typeof value === 'string') return value.split(/\s*,\s*|\s*\|\s*/).map(part => tidyMaths(part)).filter(Boolean).slice(0, 10)
  return []
}

function workAttempts(kind: string, input: Record<string, unknown>, book: Notes): unknown | null {
  const variants: Record<string, unknown>[] = [input]
  if (kind === 'keypad') {
    const base = { ...input }
    if (Array.isArray(base.mistakes) && base.mistakes.length) variants.push({ ...base, mistakes: [] })
    if (base.whyRight) variants.push({ ...base, mistakes: [], whyRight: undefined })
    if (base.form && base.form !== 'any') variants.push({ ...base, mistakes: [], form: 'any' })
    if (base.form !== 'number') variants.push({ ...base, mistakes: [], form: 'number' })
  } else {
    const base = { ...input }
    if (Array.isArray(base.mistakes) && base.mistakes.length) variants.push({ ...base, mistakes: [] })
    if (base.whyRight) variants.push({ ...base, mistakes: [], whyRight: undefined })
  }
  let tried = 0
  for (const variant of variants) {
    const clean: Record<string, unknown> = {}
    for (const [key, value] of Object.entries(variant)) {
      if (value !== undefined) clean[key] = value
    }
    delete clean.worked
    let result: { ok: boolean; input?: unknown }
    try {
      result = workPageNow(kind, clean)
    } catch (err) {
      logWarn('create', 'create.read.work_failed', 'A question could not be worked out, so that page was left out.', {
        error: err instanceof Error ? err.message : String(err),
      })
      return null
    }
    if (result.ok && result.input) {
      if (tried > 0) {
        if (kind === 'keypad') book.simplifiedTyped += 1
        else book.simplifiedTiles += 1
      }
      return result.input
    }
    tried += 1
  }
  return null
}

function buildChoose(fields: Record<string, unknown>, book: Notes): Record<string, unknown> | null {
  const promptRaw = firstText(fields, ['prompt', 'choose', 'question', 'ask'])
  const prompt = closeMarks(clip(promptRaw, 400), book)
  if (!prompt) return null
  if (promptRaw.length > 400) book.shortened += 1
  const rawChoices = choicesOf(fields.choices ?? fields.options ?? fields.answers)
  const identified = withIds(rawChoices as { label: string; correct: boolean; id?: string }[])
  const choices = identified.filter(choice => choice.label).slice(0, 5)
  if (choices.length < 2) return null
  if (identified.length > 5) book.shortened += 1
  const answerText = firstText(fields, ['answer', 'correct', 'right'])
  let matched = matchAnswer(choices, answerText)
  if (!matched) {
    const marked = choices.find(choice => choice.correct)
    if (marked) matched = { id: marked.id, byWords: true }
  }
  if (!matched) return null
  if (matched.byWords) book.matchedAnswer += 1
  const whyRaw = firstText(fields, ['why', 'because', 'whyRight'])
  const why = whyRaw ? closeMarks(clip(whyRaw, 400), book) : ''
  if (whyRaw && whyRaw.length > 400) book.shortened += 1
  const input: Record<string, unknown> = {
    prompt,
    choices: choices.map(choice => ({ id: choice.id, label: choice.label })),
    answer: matched.id,
  }
  if (why) input.why = why
  return input
}

function buildText(fields: Record<string, unknown>, book: Notes): Record<string, unknown>[] | null {
  let body = firstText(fields, ['body', 'read', 'text'])
  if (!body) return null
  const titleRaw = firstText(fields, ['title'])
  const title = titleRaw ? clip(titleRaw, 80) : ''
  if (titleRaw && titleRaw.length > 80) book.shortened += 1
  if (body.length <= 1200) {
    const input: Record<string, unknown> = { body: body.trim() }
    if (title) input.title = title
    return [input]
  }
  book.splitReading += 1
  const chunks: string[] = []
  let rest = body.trim()
  while (rest.length > 1200) {
    const window = rest.slice(0, 1100)
    const breakAt = Math.max(window.lastIndexOf('\n\n'), window.lastIndexOf('. '))
    const cut = breakAt > 400 ? breakAt + (window[breakAt] === '.' ? 1 : 0) : 1100
    chunks.push(rest.slice(0, cut).trim())
    rest = rest.slice(cut).trim()
  }
  if (rest) chunks.push(rest)
  return chunks.map((part, index) => {
    const input: Record<string, unknown> = { body: part }
    if (index === 0 && title) input.title = title
    return input
  })
}

function buildKeypad(fields: Record<string, unknown>, book: Notes): unknown | null {
  const promptRaw = firstText(fields, ['prompt', 'type', 'keypad', 'question', 'ask'])
  if (!promptRaw) return null
  const prompt = closeMarks(clip(promptRaw, 400), book)
  if (promptRaw.length > 400) book.shortened += 1
  const sameAs = tidyMaths(firstText(fields, ['sameAs', 'same', 'equals', 'equal']))
  if (!sameAs || sameAs.length > 120) return null
  const form = formOf(firstText(fields, ['form']), sameAs)
  const whyRaw = firstText(fields, ['whyRight', 'why', 'because'])
  const why = whyRaw ? closeMarks(clip(whyRaw, 300), book) : ''
  const mistakes = mistakesOf(fields.wrong ?? fields.mistakes).map(mistake => ({
    entry: clip(mistake.entry, 80),
    say: closeMarks(clip(mistake.say, 240), book),
  }))
  const input: Record<string, unknown> = { prompt, sameAs, mistakes }
  if (form) input.form = form
  const pad = firstText(fields, ['pad']).toLowerCase()
  if (pad === 'numbers' || pad === 'expressions') input.pad = pad
  if (why) input.whyRight = why
  return workAttempts('keypad', input, book)
}

function buildTiles(fields: Record<string, unknown>, book: Notes): unknown | null {
  const promptRaw = firstText(fields, ['prompt', 'tiles', 'question', 'ask'])
  if (!promptRaw) return null
  const prompt = closeMarks(clip(promptRaw, 400), book)
  const line = tidyMaths(firstText(fields, ['line']))
  if (!line) return null
  const spaces = (line.match(/\?/g) ?? []).length
  const tiles = piecesOf(fields.pieces ?? fields.tiles)
  if (tiles.length < 2) return null
  const whyRaw = firstText(fields, ['whyRight', 'why', 'because'])
  const why = whyRaw ? closeMarks(clip(whyRaw, 300), book) : ''
  const mistakes = tileMistakes(fields.wrong ?? fields.mistakes, spaces).map(mistake => ({
    tiles: mistake.tiles,
    say: closeMarks(clip(mistake.say, 240), book),
  }))
  const copies = firstText(fields, ['copies']).toLowerCase() === 'any' ? 'any' : 'one'
  const input: Record<string, unknown> = { prompt, line, tiles, copies, mistakes }
  if (why) input.whyRight = why
  return workAttempts('build-from-tiles', input, book)
}

function buildGraph(fields: Record<string, unknown>): Record<string, unknown> | null {
  const id = graphId(firstText(fields, ['graph']))
  if (!id) return null
  return { graph: id }
}

function buildGeneric(kind: string, fields: Record<string, unknown>): unknown | null {
  const declaration = siteCourseKinds.get(kind)
  if (!declaration) return null
  const raw = own(fields.input) ?? fields
  const clean = { ...raw }
  delete clean.worked
  delete clean.kind
  delete clean.id
  const parsed = declaration.input.safeParse(clean)
  return parsed.success ? parsed.data : null
}

/** Why the kind's checker refused a page, in its own words, for the message that asks for it again. */
function whyRefused(kind: string, fields: Record<string, unknown>): { what: string; why: string } | null {
  const declaration = siteCourseKinds.get(kind)
  if (!declaration) return null
  const raw = own(fields.input) ?? fields
  const parsed = declaration.input.safeParse(raw)
  if (parsed.success) return null
  const issue = parsed.error.issues[0]
  const what = clip(textOf((raw as Record<string, unknown>).prompt) || kind, 120)
  return { what, why: issue ? `${issue.path.length ? `${issue.path.join('.')}: ` : ''}${issue.message}` : 'it could not be used' }
}

interface ReadyPage {
  id?: string
  kind: string
  input: unknown
}

function readyPages(page: LoosePage, book: Notes): ReadyPage[] {
  if (page.kind === 'choose-one') {
    const input = buildChoose(page.fields, book)
    const parsed = input ? siteCourseKinds.get('choose-one')!.input.safeParse(input) : null
    if (!parsed?.success) {
      book.dropped += 1
      return []
    }
    return [{ id: page.id, kind: 'choose-one', input: parsed.data }]
  }
  if (page.kind === 'text') {
    const inputs = buildText(page.fields, book)
    if (!inputs) {
      book.dropped += 1
      return []
    }
    const ready: ReadyPage[] = []
    for (const input of inputs) {
      const parsed = siteCourseKinds.get('text')!.input.safeParse(input)
      if (!parsed.success) {
        book.dropped += 1
        continue
      }
      ready.push({ id: ready.length === 0 ? page.id : undefined, kind: 'text', input: parsed.data })
    }
    return ready
  }
  if (page.kind === 'keypad') {
    const input = buildKeypad(page.fields, book)
    if (!input) {
      book.dropped += 1
      return []
    }
    return [{ id: page.id, kind: 'keypad', input }]
  }
  if (page.kind === 'build-from-tiles') {
    const input = buildTiles(page.fields, book)
    if (!input) {
      book.dropped += 1
      return []
    }
    return [{ id: page.id, kind: 'build-from-tiles', input }]
  }
  if (page.kind === 'graph') {
    const input = buildGraph(page.fields)
    if (!input) {
      book.dropped += 1
      return []
    }
    return [{ id: page.id, kind: 'graph', input }]
  }
  const input = buildGeneric(page.kind, page.fields)
  if (!input) {
    book.dropped += 1
    const why = whyRefused(page.kind, page.fields)
    if (why) book.left.push(why)
    return []
  }
  return [{ id: page.id, kind: page.kind, input }]
}

function pageTitle(page: ReadyPage): string {
  const input = own(page.input)
  if (!input) return page.kind
  return firstText(input, ['title', 'prompt', 'line', 'graph', 'body']) || page.kind
}

function lessonFromLoose(lesson: LooseLesson, book: Notes): { id?: string; name: string; pages: ReadyPage[] } {
  const pages: ReadyPage[] = []
  for (const page of lesson.pages) {
    if (pages.length >= MAX_PAGES) {
      book.dropped += 1
      book.earlyStop = true
      continue
    }
    pages.push(...readyPages(page, book))
  }
  return { id: lesson.id, name: lesson.name.trim() || 'Lesson', pages: pages.slice(0, MAX_PAGES) }
}

function addPages(course: CourseDoc, lessonId: string, pages: ReadyPage[], book: Notes, replace: Map<string, string>): { course: CourseDoc; good: number } {
  let current = course
  let good = 0
  const lesson = () => current.lessons.find(item => item.id === lessonId)
  for (const page of pages) {
    const host = lesson()
    if (!host) break
    const wanted = page.id && isId(slug(page.id, '')) ? slug(page.id, '') : ''
    const byId = wanted ? host.pages.find(item => item.id === wanted) : undefined
    const target = byId ?? closestPage(host.pages, page, replace)
    if (target) {
      const result = applyOp(current, { op: 'page.set', args: { lessonId, pageId: target.id, kind: page.kind, input: page.input } }, siteCourseKinds)
      if (!result.ok) {
        book.dropped += 1
        continue
      }
      current = result.course
      replace.set(target.id, target.id)
      good += 1
      continue
    }
    const used = usedIds(current)
    const pageId = uniqueId(wanted || slug(pageTitle(page), 'page'), used)
    const result = applyOp(current, { op: 'page.add', args: { lessonId, page: { id: pageId, kind: page.kind, input: page.input } } }, siteCourseKinds)
    if (!result.ok) {
      book.dropped += 1
      continue
    }
    current = result.course
    good += 1
  }
  return { course: current, good }
}

function pageWords(page: PageDoc | ReadyPage): string {
  const input = own(page.input)
  if (!input) return ''
  return [input.prompt, input.body, input.title, input.line, input.graph].map(textOf).filter(Boolean).join(' ')
}

function similarity(a: string, b: string): number {
  const words = (text: string) => new Set(text.toLowerCase().split(/[^a-z0-9]+/).filter(word => word.length > 2))
  const left = words(a)
  const right = words(b)
  if (!left.size || !right.size) return 0
  let shared = 0
  for (const word of left) if (right.has(word)) shared += 1
  return shared / Math.max(left.size, right.size)
}

function closestPage(pages: PageDoc[], page: ReadyPage, replace: Map<string, string>): PageDoc | undefined {
  let best: PageDoc | undefined
  let score = 0
  for (const item of pages) {
    if (replace.has(item.id)) continue
    const next = similarity(pageWords(item), pageWords(page))
    if (next > score) {
      score = next
      best = item
    }
  }
  return score >= 0.45 ? best : undefined
}

function usedIds(course: CourseDoc): Set<string> {
  const used = new Set<string>([course.id])
  for (const lesson of course.lessons) {
    used.add(lesson.id)
    for (const page of lesson.pages) used.add(page.id)
  }
  return used
}

function putLesson(course: CourseDoc, lesson: { id?: string; name: string; pages: ReadyPage[] }, book: Notes): { course: CourseDoc; good: number } {
  if (!lesson.pages.length) return { course, good: 0 }
  const name = clip(lesson.name, 80) || 'Lesson'
  const existing =
    course.lessons.find(item => lesson.id && item.id === slug(lesson.id, '')) ??
    course.lessons.find(item => item.name.trim().toLowerCase() === name.toLowerCase())
  if (existing) return addPages(course, existing.id, lesson.pages, book, new Map())
  const used = usedIds(course)
  const lessonId = uniqueId(lesson.id && isId(slug(lesson.id, '')) ? slug(lesson.id, '') : slug(name, 'lesson'), used)
  let current = course
  let started = false
  let good = 0
  for (const page of lesson.pages) {
    const pageUsed = usedIds(current)
    const pageId = uniqueId(page.id && isId(slug(page.id, '')) ? slug(page.id, '') : slug(pageTitle(page), 'page'), pageUsed)
    const made = { id: pageId, kind: page.kind, input: page.input }
    if (!started) {
      const result = applyOp(current, { op: 'lesson.add', args: { id: lessonId, name, firstPage: made } }, siteCourseKinds)
      if (!result.ok) {
        book.dropped += 1
        continue
      }
      current = result.course
      started = true
      good += 1
      continue
    }
    const result = applyOp(current, { op: 'page.add', args: { lessonId, page: made } }, siteCourseKinds)
    if (!result.ok) book.dropped += 1
    else {
      current = result.course
      good += 1
    }
  }
  if (started) book.addedLesson += 1
  return { course: current, good }
}

function assemble(loose: LooseCourse, book: Notes, before?: CourseDoc): { course: CourseDoc | null; good: number } {
  const lessons = loose.lessons.slice(0, MAX_LESSONS).map(lesson => lessonFromLoose(lesson, book))
  if (loose.lessons.length > MAX_LESSONS) book.earlyStop = true
  let good = 0
  if (!before) {
    const name = clip(loose.name, 80) || 'New Course'
    const used = new Set<string>()
    let course = newCourse(uniqueId(slug(name, 'course'), used), name)
    const about = loose.about ? clip(loose.about, 280) : ''
    if (about) course = { ...course, description: about }
    for (const lesson of lessons) {
      const put = putLesson(course, lesson, book)
      course = put.course
      good += put.good
      book.addedLesson = 0
    }
    const checked = checkCourse(course, siteCourseKinds)
    if (!checked.ok || !checked.course.lessons.length) return { course: null, good }
    return { course: checked.course, good }
  }
  let course = before
  if (!before.description && loose.about) {
    const described = applyOp(course, { op: 'course.describe', args: { description: clip(loose.about, 280) } }, siteCourseKinds)
    if (described.ok) course = described.course
  }
  for (const lesson of lessons) {
    const put = putLesson(course, lesson, book)
    course = put.course
    good += put.good
  }
  const checked = checkCourse(course, siteCourseKinds)
  if (!checked.ok) return { course: null, good }
  return { course: checked.course, good }
}

function jsonPages(value: unknown): LoosePage[] {
  const list = Array.isArray(value) ? value : []
  const pages: LoosePage[] = []
  for (const item of list) {
    if (typeof item === 'string' && item.trim()) {
      pages.push({ kind: 'text', fields: { body: item.trim() } })
      continue
    }
    const obj = own(item)
    if (!obj) continue
    const page = jsonPage(obj)
    if (page) pages.push(page)
  }
  return pages
}

function jsonPage(obj: Record<string, unknown>): LoosePage | null {
  const id = textOf(obj.id)
  const kindName = firstText(obj, ['kind']).toLowerCase()
  if (kindName && siteCourseKinds.get(kindName)) {
    const fields = own(obj.input) ?? obj
    return { id: id || undefined, kind: kindName, fields }
  }
  if (typeof obj.read === 'string' || (typeof obj.body === 'string' && typeof obj.prompt !== 'string' && typeof obj.choose !== 'string')) {
    return { id: id || undefined, kind: 'text', fields: obj }
  }
  if (typeof obj.choose === 'string' || typeof obj['choose-one'] === 'string' || kindName === 'choose') {
    return { id: id || undefined, kind: 'choose-one', fields: { ...obj, prompt: firstText(obj, ['choose', 'choose-one', 'prompt', 'question']) } }
  }
  if (typeof obj.type === 'string' || typeof obj.keypad === 'string') {
    return { id: id || undefined, kind: 'keypad', fields: { ...obj, prompt: firstText(obj, ['type', 'keypad', 'prompt']) } }
  }
  if (typeof obj.line === 'string' && (obj.pieces !== undefined || obj.tiles !== undefined)) {
    const prompt = firstText(obj, ['prompt', 'tiles', 'question', 'ask'])
    if (prompt && typeof obj.line === 'string') return { id: id || undefined, kind: 'build-from-tiles', fields: { ...obj, prompt } }
  }
  if (typeof obj.graph === 'string' || (own(obj.graph) && textOf(own(obj.graph)!.id))) {
    const graph = typeof obj.graph === 'string' ? obj.graph : textOf(own(obj.graph)!.id)
    return { id: id || undefined, kind: 'graph', fields: { graph } }
  }
  return null
}

function jsonCourse(value: unknown): LooseCourse | null {
  if (Array.isArray(value)) {
    const pages = jsonPages(value)
    if (pages.length) return { name: 'New Course', lessons: [{ name: 'Lesson 1', pages }], example: false }
    const lessons = value.map(jsonLesson).filter((lesson): lesson is LooseLesson => !!lesson)
    if (!lessons.length) return null
    return { name: 'New Course', lessons, example: false }
  }
  const obj = own(value)
  if (!obj) return null
  const example = obj.example === true || obj.example === 'yes'
  const name = firstText(obj, ['name', 'title', 'course']) || 'New Course'
  const about = firstText(obj, ['about', 'description'])
  let lessons: LooseLesson[] = []
  if (Array.isArray(obj.lessons)) lessons = obj.lessons.map(jsonLesson).filter((lesson): lesson is LooseLesson => !!lesson)
  else if (Array.isArray(obj.pages) || obj.lesson) {
    const one = jsonLesson(obj)
    if (one) lessons = [one]
  }
  if (!lessons.length) return null
  return {
    name,
    about: about || undefined,
    lessons,
    example: isExampleName(name, example, lessons.reduce((sum, lesson) => sum + lesson.pages.length, 0)),
  }
}

function jsonLesson(value: unknown): LooseLesson | null {
  const obj = own(value)
  if (!obj) return null
  const pages = jsonPages(obj.pages ?? obj.questions ?? obj.cards)
  if (!pages.length) return null
  return {
    id: textOf(obj.id) || undefined,
    name: firstText(obj, ['name', 'title', 'lesson']) || 'Lesson',
    pages,
  }
}

function foundFrom(text: string, chatter: boolean): Found[] {
  const found: Found[] = []
  const chunks = text.split(/\n(?=course\s*:)/i)
  for (const chunk of chunks) {
    const lines = looksLikeLines(chunk) ? linesToCourse(chunk) : null
    if (lines) found.push({ course: lines.course, truncated: lines.truncated, closed: false, chatter })
    const json = parseJson(chunk)
    if (json) {
      const course = jsonCourse(json.value)
      if (course) found.push({ course, truncated: json.cut, closed: json.closed, chatter })
    }
  }
  return found
}

function collect(text: string, chatter: boolean): Found[] {
  const found: Found[] = []
  const boxed = fencesOf(text)
  for (const box of boxed) found.push(...foundFrom(box, chatter || text.trim() !== box.trim()))
  const goodBox = found.some(item => !item.course.example && pageCount(item.course) > 0)
  if (!goodBox) found.push(...foundFrom(text, chatter))
  return found
}

function mendList(book: Notes): string[] {
  const lines: string[] = []
  if (book.chatter) lines.push('Ignored the chat around the answer.')
  if (book.quotes) lines.push('Straightened quotation marks.')
  if (book.closedAnswer) lines.push('Closed an answer that was left open at the end.')
  if (book.filledNames) lines.push(book.filledNames === 1 ? 'Filled in a name that was missing.' : 'Filled in names that were missing.')
  if (book.matchedAnswer) lines.push(book.matchedAnswer === 1 ? 'Matched an answer to the words of a choice.' : 'Matched answers to the words of the choices.')
  if (book.simplifiedTyped) lines.push(book.simplifiedTyped === 1 ? 'Simplified a typed question so it could be used.' : 'Simplified typed questions so they could be used.')
  if (book.simplifiedTiles) lines.push('Simplified a tiles question so it could be used.')
  if (book.splitReading) lines.push('Split a long reading onto more than one page.')
  if (book.shortened) lines.push('Shortened something that was too long.')
  if (book.closedMaths) lines.push('Closed a maths mark that was left open.')
  if (book.dropped) lines.push(book.dropped === 1 ? 'Left out a page that could not be used.' : `Left out ${book.dropped} pages that could not be used.`)
  if (book.tail) lines.push('The answer stopped early, so an unfinished page was left out.')
  if (book.earlyStop) lines.push('Left out extra pages so the course stays a size you can finish.')
  if (book.addedLesson) lines.push(book.addedLesson === 1 ? 'Added a lesson to the course you already have.' : 'Added lessons to the course you already have.')
  return lines
}

function succeed(course: CourseDoc, book: Notes): Answer {
  const mended = mendList(book)
  logInfo('create', mended.length ? 'create.read.mended' : 'create.read.ok', mended.length ? 'Read a course and mended the answer.' : 'Read a course from a pasted answer.', {
    pages: course.lessons.reduce((sum, lesson) => sum + lesson.pages.length, 0),
    mended: mended.length,
  })
  return { ok: true, course, mended, ...(book.left.length ? { left: book.left, fixMessage: askAgain(book.left) } : {}) }
}

/** The message that asks the same chat for the pages Syntax could not use, saying why for each. */
export function askAgain(left: readonly { what: string; why: string }[]): string {
  return [
    left.length === 1 ? 'One page could not be used:' : `${left.length} pages could not be used:`,
    ...left.map(item => `- "${item.what}": ${item.why}`),
    '',
    'Send only those pages again, fixed, in the same shape as before. Put them in one box and write nothing after the box.',
  ].join('\n')
}

function countNames(loose: LooseCourse, book: Notes): void {
  if (!loose.name.trim()) book.filledNames += 1
  for (const lesson of loose.lessons) {
    if (!lesson.id) book.filledNames += 1
    for (const page of lesson.pages) if (!page.id) book.filledNames += 1
  }
}

export function read(pasted: string, before?: CourseDoc): Answer {
  if (typeof pasted !== 'string' || !pasted.trim()) return fail('empty')
  if (pasted.length > MAX_PASTE * 4) return fail('too-long')
  const straight = straighten(pasted)
  const shared = stripShare(straight)
  const capped = shared.text.length > MAX_PASTE
  const text = capped ? shared.text.slice(0, MAX_PASTE) : shared.text
  if (!text.trim()) return fail('empty')
  const found = collect(text, shared.stripped || capped || straight.trim() !== text.trim())
  const real = found.filter(item => !item.course.example && pageCount(item.course) > 0)
  const pool = real.length ? real : []
  if (!pool.length) {
    if (found.some(item => item.course.example)) return fail('not-a-course')
    if (/i'll continue|i will continue|to be continued|stopped here/i.test(text)) return fail('cut-off')
    return fail('not-a-course')
  }
  let best: { course: CourseDoc; good: number; book: Notes; found: Found } | null = null
  for (const item of pool) {
    const book = notes()
    book.chatter = item.chatter
    book.closedAnswer = item.closed && !item.truncated
    book.tail = item.truncated
    book.quotes = /[\u201C\u201D\u2018\u2019\u201E\u00AB\u00BB]/.test(pasted)
    countNames(item.course, book)
    const built = assemble(item.course, book, before)
    if (!built.course || built.good < 1) continue
    if (!best || built.good > best.good || (built.good === best.good && book.dropped < best.book.dropped)) {
      best = { course: built.course, good: built.good, book, found: item }
    }
  }
  if (!best) {
    const truncated = pool.some(item => item.truncated || item.closed)
    return fail(truncated ? 'cut-off' : 'needs-fixing')
  }
  const truncated = best.found.truncated || /i'll continue|i will continue|to be continued/i.test(text)
  if (best.book.dropped > best.good) return fail('needs-fixing')
  if (truncated && best.good < 3) return fail('cut-off')
  if (truncated) best.book.tail = true
  return succeed(best.course, best.book)
}
