// Code a learner reads, and the notes that live inside it. A note points at the code by quoting it, so
// nobody counts characters: the checker finds the quote and says so when it is missing or not the only one.
import { z } from 'zod'
import { advice } from '../../problems.js'

export const CODE_LANGUAGES = ['javascript', 'typescript', 'python', 'java', 'html', 'css', 'json', 'text'] as const
export type CodeLanguage = (typeof CODE_LANGUAGES)[number]
export const CodeLanguage = z.enum(CODE_LANGUAGES, { message: `"language" is one of: ${CODE_LANGUAGES.join(', ')}.` })

export const codeNoteFixes = {
  'code-note-not-found': 'Copy the words for "on" exactly from the code.',
  'code-note-repeats': 'Quote a longer piece of the code, or add "nth" to say which one.',
  'code-note-line': 'Use a line number the code has, counted from 1.',
  'code-note-try': 'Give "try" only to a note whose "on" is quoted code, and put something different in "put".',
}

export const CodeNote = z.strictObject({
  on: z.union([z.string().min(1).max(300), z.int().min(1)], { error: 'Send a piece of the code copied exactly, or a line number.' })
    .describe('What the note points at: a piece of the code copied exactly, such as "total += n", or a line number counted from 1. Prefer copied code.'),
  through: z.int().min(1).optional().describe('Only with a line number: the last line the note covers.'),
  nth: z.int().min(1).max(50).optional().describe('Only when the copied code appears more than once: 1 for the first, 2 for the second.'),
  say: z.string().trim().min(1, 'A note needs words.').max(280, 'A note is at most 280 characters. Say one thing.')
    .describe('What this part does and why, in one or two short sentences.'),
  try: z.strictObject({
    put: z.string().max(200).describe('The code to put in place of the quoted code.'),
    see: z.string().trim().min(1).max(200).describe('What changes when it does, in one sentence.'),
  }).optional().describe('An optional change the learner can switch on and off to see what this part controls.'),
})
export type CodeNote = z.infer<typeof CodeNote>

export const CodeNotes = z.array(CodeNote).max(8, 'Give at most 8 notes. A learner reads them one at a time.')
  .describe('Notes that open inside the code, under the exact part each one explains, in the order to read them.')

export interface PlacedNote {
  /** Its place in the author's list, which is the order it is read in. */
  index: number
  note: CodeNote
  /** Where the part it points at starts and ends in the code. */
  from: number
  to: number
  /** Lines counted from 1. */
  firstLine: number
  lastLine: number
}

const WORD = /[\w$]/
const lineAt = (code: string, at: number) => code.slice(0, at).split('\n').length

/** Every place the quote appears. A name is found as a whole word first, so "n" is not the "n" in "line". Spaces
 *  and line breaks may differ when there is no exact match. */
export function findAll(code: string, quote: string): { from: number; to: number }[] {
  // An empty quote would be found forever, and pages are read here before anything has refused them.
  if (typeof quote !== 'string' || !quote) return []
  const found: { from: number; to: number }[] = []
  for (let at = code.indexOf(quote); at >= 0; at = code.indexOf(quote, at + Math.max(1, quote.length))) found.push({ from: at, to: at + quote.length })
  const whole = found.filter(({ from, to }) => !(WORD.test(quote[0]!) && WORD.test(code[from - 1] ?? '')) && !(WORD.test(quote.at(-1)!) && WORD.test(code[to] ?? '')))
  if (whole.length) return whole
  if (found.length) return found
  const words = quote.trim().split(/\s+/).filter(Boolean)
  if (!words.length) return []
  const loose = new RegExp(words.map(word => word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('\\s+'), 'g')
  return [...code.matchAll(loose)].map(match => ({ from: match.index, to: match.index + match[0].length }))
}

type Trouble = { code: keyof typeof codeNoteFixes; field: 'on' | 'through' | 'nth' | 'try'; message: string }

function place(code: string, note: CodeNote): { from: number; to: number } | Trouble {
  if (typeof note.on === 'number') {
    const lines = code.split('\n')
    const last = note.through ?? note.on
    if (note.on > lines.length) return { code: 'code-note-line', field: 'on', message: `The note points at line ${note.on}, and the code has ${lines.length} lines.` }
    if (last < note.on || last > lines.length) return { code: 'code-note-line', field: 'through', message: `"through" is ${last}. Use a line from ${note.on} to ${lines.length}.` }
    const start = lines.slice(0, note.on - 1).reduce((sum, line) => sum + line.length + 1, 0)
    const end = lines.slice(0, last).reduce((sum, line) => sum + line.length + 1, 0) - 1
    // The indent is not part of what is pointed at.
    const indent = /^\s*/.exec(lines[note.on - 1]!)![0].length
    return { from: Math.min(start + indent, end), to: end }
  }
  const found = findAll(code, note.on)
  if (!found.length) return { code: 'code-note-not-found', field: 'on', message: `"${note.on}" is not in the code. Copy the words exactly from the code, or use a line number.` }
  if (note.nth === undefined && found.length > 1) {
    return { code: 'code-note-repeats', field: 'on', message: `"${note.on}" is in the code ${found.length} times. Quote a longer piece, or add "nth" (1 to ${found.length}).` }
  }
  return found[(note.nth ?? 1) - 1] ?? { code: 'code-note-repeats', field: 'nth', message: `"nth" is ${note.nth}, and "${note.on}" is in the code ${found.length === 1 ? 'once' : `${found.length} times`}.` }
}

/** Where each note goes. One whose code is no longer there, because the learner changed it, is left out. */
export function placeNotes(code: string, notes: readonly CodeNote[] = []): PlacedNote[] {
  return notes.flatMap((note, index) => {
    const at = place(code, note)
    if ('code' in at) return []
    return [{ index, note, ...at, firstLine: lineAt(code, at.from), lastLine: lineAt(code, at.to) }]
  })
}

/** Reports every note that points at nothing, for a schema's own check. */
export function checkNotes(code: string, notes: readonly CodeNote[] | undefined, ctx: z.core.$RefinementCtx, path: PropertyKey[] = ['notes']): void {
  notes?.forEach((note, i) => {
    const at = place(code, note)
    if ('code' in at) {
      ctx.addIssue({ code: 'custom', params: advice(codeNoteFixes, at.code), path: [...path, i, at.field], message: at.message, input: note })
    } else if (note.try && (typeof note.on === 'number' || note.try.put === code.slice(at.from, at.to))) {
      ctx.addIssue({
        code: 'custom', params: advice(codeNoteFixes, 'code-note-try'), path: [...path, i, 'try'], input: note,
        message: typeof note.on === 'number' ? '"try" swaps quoted code, so "on" must be a piece of the code, not a line number.' : '"put" is the same as the code it replaces. Put something different.',
      })
    }
  })
}
