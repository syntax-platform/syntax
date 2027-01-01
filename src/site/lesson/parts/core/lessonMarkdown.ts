// Lesson words are markdown, and older pages still treat every line as a paragraph. This keeps both true, and
// holds Syntax's own marks so the markdown parser cannot break maths or a named term.

import { stepOf } from '@syntax-platform/course/parts/core/steps'
import { DOLLAR } from '@syntax-platform/course/parts/core/text'

/** The fence a worked sum is put in, so that markdown leaves its lines alone. */
export const STEPS = 'sx-steps'
const FENCE = /^(```+|~~~+)/
const BLOCK = /^(?:#{1,6}\s| {0,3}(?:[-*+]|\d+[.)])\s|>| {0,3}\||(?:-{3,}|\*{3,}|_{3,})\s*$)/
const HOLD = /\uE000(\d+)\uE001/g

/** A line of older Syntax was a paragraph of its own. Lists, tables, quotes and fences stay as markdown wrote them. */
export function lessonSource(text: string): string {
  const lines = text.replace(/\r\n?/g, '\n').split('\n')
  const out: string[] = []
  let fence: string | null = null
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]!
    const open = FENCE.exec(line.trim())
    if (fence) {
      out.push(line)
      if (line.trim().startsWith(fence)) fence = null
      continue
    }
    if (open) {
      fence = open[1]!
      out.push(line)
      continue
    }
    if (stepOf(line)) {
      const steps = [line]
      // Empty lines between two steps do not part them: it is one sum.
      for (let to = i + 1; to < lines.length && (!lines[to]!.trim() || stepOf(lines[to]!)); to++) if (lines[to]!.trim()) { steps.push(lines[to]!); i = to }
      out.push('', `\`\`\`${STEPS}`, ...steps, '```', '')
      continue
    }
    out.push(line)
    const next = lines[i + 1]
    if (next === undefined || !line.trim() || !next.trim()) continue
    if (BLOCK.test(line) || BLOCK.test(next)) continue
    out.push('')
  }
  return out.join('\n')
}

/** Maths and named terms, taken out so markdown cannot read their marks as emphasis or a link. */
export function holdMarks(text: string): { text: string; marks: string[] } {
  const marks: string[] = []
  const hold = (raw: string) => {
    marks.push(raw)
    return `\uE000${marks.length - 1}\uE001`
  }
  let out = ''
  let i = 0
  let fence: string | null = null
  while (i < text.length) {
    if (i === 0 || text[i - 1] === '\n') {
      const line = text.slice(i, text.indexOf('\n', i) === -1 ? text.length : text.indexOf('\n', i))
      const open = FENCE.exec(line.trim())
      if (fence) {
        out += line
        i += line.length
        if (line.trim().startsWith(fence)) fence = null
        continue
      }
      if (open) {
        fence = open[1]!
        out += line
        i += line.length
        continue
      }
    }
    if (!fence && text[i] === '`') {
      const end = text.indexOf('`', i + 1)
      if (end !== -1 && !text.slice(i + 1, end).includes('\n')) {
        out += text.slice(i, end + 1)
        i = end + 1
        continue
      }
    }
    // A price written \$5 opens no maths: it is kept as one, and drawn as $.
    if (!fence && text[i] === '\\' && text[i + 1] === '$') {
      out += DOLLAR
      i += 2
      continue
    }
    if (!fence && text[i] === '$') {
      const end = text.indexOf('$', i + 1)
      if (end !== -1 && end > i + 1 && !text.slice(i + 1, end).includes('\n')) {
        out += hold(text.slice(i, end + 1))
        i = end + 1
        continue
      }
    }
    if (!fence && text.startsWith('[[', i)) {
      const end = text.indexOf(']]', i + 2)
      if (end !== -1 && text.slice(i + 2, end).includes('|')) {
        out += hold(text.slice(i, end + 2))
        i = end + 2
        continue
      }
    }
    out += text[i]
    i++
  }
  return { text: out, marks }
}

export function heldParts(text: string): (string | { mark: number })[] {
  const parts: (string | { mark: number })[] = []
  let at = 0
  for (const found of text.matchAll(HOLD)) {
    if (found.index > at) parts.push(text.slice(at, found.index))
    parts.push({ mark: Number(found[1]) })
    at = found.index + found[0].length
  }
  if (at < text.length) parts.push(text.slice(at))
  return parts
}

const LANGUAGES: Record<string, string> = {
  js: 'javascript', javascript: 'javascript', jsx: 'javascript',
  ts: 'typescript', typescript: 'typescript', tsx: 'typescript',
  py: 'python', python: 'python',
  java: 'java',
  html: 'html', htm: 'html',
  css: 'css',
  json: 'json',
}

export function languageOf(tag: string | undefined): 'javascript' | 'typescript' | 'python' | 'java' | 'html' | 'css' | 'json' | 'text' {
  return (LANGUAGES[tag?.toLowerCase() ?? ''] ?? 'text') as 'javascript' | 'typescript' | 'python' | 'java' | 'html' | 'css' | 'json' | 'text'
}
