// What a reader trips on in an explanation, found by reading it. The AI that wrote it is told once, with its own words
// quoted, while it writes the explanation again. Nothing here ever refuses a lesson.
import { stepOf } from './parts/core/steps.js'
import { proseOf, wordCount } from './said.js'

/** What a told page aims at. TELLING says what it may never be over. */
const AIM = { words: 50, say: 40, sentence: 20, chopped: 8, inARow: 2 }
const FILLER = /\b(?:simply|obviously|crucial(?:ly)?|essential(?:ly)?|powerful|fundamental(?:ly)?|delve|leverage|let['’]s|in this lesson|important to (?:note|remember)|in (?:summary|conclusion)|to sum up|great job|well done)\b|[—!]/giu

const PARTS = /\b(?:two|three|four|five|[2-5]) (?:\w+ )?(?:parts|steps|things|rules|kinds|ways|types|pieces|stages)\b/i
const LIST_LINE = /^\s*(?:[-*•]|\d+[.)])\s+/
/** Maths and code stand for one word each, so a sentence keeps its length. */
const read = (sentence: string) => wordCount(sentence.replace(/`[^`]*`|\$[^$]*\$/g, ' x '))
/** Two short lines of words, not a sum or a line that leads into an example. */
const chopped = (sentence: string) => read(sentence) <= AIM.chopped && wordCount(sentence.replace(/`[^`]*`|\$[^$]*\$/g, ' ')) >= 3 && !sentence.endsWith(':')
/** What stands outside code. */
const outsideCode = (text: string) => text.replace(/```[\s\S]*?(?:```|$)|`[^`\n]*`/g, ' ')
const sentencesOf = (line: string) => line.split(/(?<=[.!?:])\s+(?=\S)/).map(one => one.trim()).filter(one => read(one))
const short = (text: string) => (text.length > 70 ? `${text.slice(0, 67).trimEnd()}...` : text)

/** A page that says what the course is, and explains no step. */
const ABOUT_THE_COURSE = /\bthis course\b|\bby the end\b|\byou will (?:be able|learn)\b/i
/** What an example looks like in this subject, for the subjects where a method is only clear once it is seen. */
const EXAMPLE: Record<string, string> = { maths: 'one small sum, each step on a line of its own between $ signs', coding: 'one small program' }

export function stumbles(said: string, subject = ''): string[] {
  const found: string[] = []
  const lines = said.replace(/```[\s\S]*?(?:```|$)/g, '\n\n').split('\n')
  const words = wordCount(proseOf(said))
  if (words > AIM.words) found.push(`It has ${words} words. Say it in about ${AIM.say}: leave out a second idea or example, and keep the reason.`)
  const samples = said.match(/```[\s\S]*?```/g)?.length ?? 0
  if (samples > 1) found.push(`It shows ${samples} examples. Keep the smallest one.`)
  const wanted = EXAMPLE[subject]
  if (wanted && !samples && !lines.some(line => stepOf(line)) && !ABOUT_THE_COURSE.test(said)) found.push(`It shows no example. Add ${wanted}. It is not counted in the words.`)
  const parts = lines.some(line => LIST_LINE.test(line)) ? null : PARTS.exec(said)
  if (parts) found.push(`It tells of ${parts[0].toLowerCase()} in sentences. Give each one a bullet.`)
  const first = said.trimStart().split('\n')[0]!
  if (first.startsWith('```') || stepOf(first)) found.push('It opens with the example. Say first, in one sentence, what the thing is.')
  const told = lines.filter(line => !stepOf(line) && !/^\s*#/.test(line))
  for (const sentence of told.flatMap(line => sentencesOf(line.replace(LIST_LINE, '')))) {
    if (read(sentence) > AIM.sentence) found.push(`"${short(sentence)}" has ${read(sentence)} words. Cut it in two, or cut what is not needed.`)
  }
  for (const line of told.filter(line => !LIST_LINE.test(line))) {
    const all = sentencesOf(line)
    const at = all.findIndex((_, n) => n + AIM.inARow <= all.length && all.slice(n, n + AIM.inARow).every(chopped))
    if (at >= 0) found.push(`"${short(all.slice(at, at + AIM.inARow).join(' '))}" is chopped up. Say it in one sentence that gives the reason, with because, so, but or when.`)
  }
  if (said.includes('```') && /\$[^$\n]+\$/.test(outsideCode(said))) found.push('Code stands between $ signs, which are for maths. Put code in `backticks`.')
  const filler = [...new Set([...proseOf(said).matchAll(FILLER)].map(([one]) => one.toLowerCase()))]
  if (filler.length) found.push(`Take out ${filler.map(one => `"${one}"`).join(', ')}.`)
  return found
}
