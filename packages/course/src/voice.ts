// What a reader trips on in an explanation, found by reading it. The AI that wrote it is told once, with its own words
// quoted, while it writes the explanation again. Nothing here ever refuses a lesson.
import { stepOf } from './parts/core/steps.js'
import { proseOf, wordCount } from './said.js'

/** What a told page aims at. TELLING says what it may never be over. */
const AIM = { words: 50, say: 40, sentence: 20, chopped: 6, inARow: 3 }
const FILLER = /\b(?:simply|obviously|crucial(?:ly)?|essential(?:ly)?|powerful|fundamental(?:ly)?|delve|leverage|let['’]s|in this lesson|important to (?:note|remember)|in (?:summary|conclusion)|to sum up|great job|well done)\b|[—!]/giu

const LIST_LINE = /^\s*(?:[-*•]|\d+[.)])\s+/
/** Maths and code stand for one word each, so a sentence keeps its length. */
const read = (sentence: string) => wordCount(sentence.replace(/`[^`]*`|\$[^$]*\$/g, ' x '))
/** What stands outside code. */
const outsideCode = (text: string) => text.replace(/```[\s\S]*?(?:```|$)|`[^`\n]*`/g, ' ')
const sentencesOf = (line: string) => line.split(/(?<=[.!?:])\s+(?=\S)/).map(one => one.trim()).filter(one => read(one))
const short = (text: string) => (text.length > 70 ? `${text.slice(0, 67).trimEnd()}...` : text)

export function stumbles(said: string): string[] {
  const found: string[] = []
  const lines = said.replace(/```[\s\S]*?(?:```|$)/g, '\n\n').split('\n')
  const words = wordCount(proseOf(said))
  if (words > AIM.words) found.push(`It has ${words} words. Say it in about ${AIM.say}: leave out what the next question does not need.`)
  const first = said.trimStart().split('\n')[0]!
  if (first.startsWith('```') || stepOf(first)) found.push('It opens with the example. Say first, in one sentence, what the thing is.')
  const told = lines.filter(line => !stepOf(line) && !/^\s*#/.test(line))
  for (const sentence of told.flatMap(line => sentencesOf(line.replace(LIST_LINE, '')))) {
    if (read(sentence) > AIM.sentence) found.push(`"${short(sentence)}" has ${read(sentence)} words. Cut it in two, or cut what is not needed.`)
  }
  for (const line of told.filter(line => !LIST_LINE.test(line))) {
    const all = sentencesOf(line)
    const at = all.findIndex((_, n) => n + AIM.inARow <= all.length && all.slice(n, n + AIM.inARow).every(one => read(one) <= AIM.chopped))
    if (at >= 0) found.push(`"${short(all.slice(at, at + AIM.inARow).join(' '))}" is chopped up. Join what belongs together with because, so, but or when.`)
  }
  if (said.includes('```') && /\$[^$\n]+\$/.test(outsideCode(said))) found.push('Code stands between $ signs, which are for maths. Put code in `backticks`.')
  const filler = [...new Set([...proseOf(said).matchAll(FILLER)].map(([one]) => one.toLowerCase()))]
  if (filler.length) found.push(`Take out ${filler.map(one => `"${one}"`).join(', ')}.`)
  return found
}
