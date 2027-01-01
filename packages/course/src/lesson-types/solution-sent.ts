// A written solution as an AI sends it, with the slips that have one meaning put right. A small AI writes the lines of a
// solution the way it writes everything else, with words round them and $ signs in them: "Take 2 away: $2x = 8$."
import { isLetter } from '../parts/keypad/entry.js'
import { decimalOf, valueAt } from '../parts/keypad/judge.js'
import { givenIn, readLine, toldOfLines } from './solution-lines.js'
import { workedSolution, type SolutionInput } from './solution.js'

const MATHS = /\$([^$]+)\$/g
/** Three letters together are a word, once the names of functions are gone. */
const isProse = (text: string) => /[a-z]{3}/i.test(text.replace(/\\[a-z]+|sqrt|a?(?:sin|cos|tan)|\band\b/gi, ' '))
function reads(text: string): string | null {
  const line = text.trim().replace(/[.;,]+$/, '').replace(/,?\s*\b(?:so|then|thus|hence)\b\s*/gi, ', ').replace(/^[,\s]+/, '').replace(/\beither\b\s*/i, '')
  if (!line || line.includes('$') || isProse(line)) return null
  try { return readLine(line).length ? line : null } catch { return null }
}
/** Each thing a line says, as maths alone, or nothing where it is only words. */
function partsOf(text: string): string[] {
  const marked = [...text.matchAll(MATHS)].map(([, maths]) => reads(maths!)).filter(maths => maths !== null)
  if (marked.length) {
    const around = text.replace(MATHS, ' ').replace(/\b(?:so|or|and|either|then|thus|hence)\b/gi, ' ')
    const said = marked.filter(maths => maths.includes('='))
    return /[a-z]/i.test(around) ? said.slice(-1) : said
  }
  const whole = reads(text) ?? reads(text.slice(text.lastIndexOf(':') + 1))
  return whole?.includes('=') ? [whole] : []
}

/** The letters that are asked for, in "$x$", "x and y" or "h, the height". */
function lettersAsked(find: readonly string[]): string[] {
  return [...new Set(find.flatMap(asked => {
    const marked = [...asked.matchAll(/\$([a-z])\$/gi)].map(([, letter]) => letter!)
    if (marked.length) return marked
    return /^[a-z](?:\s*(?:,|and|&)\s*[a-z])*$/i.test(asked.trim()) ? asked.match(/\b[a-z]\b/gi)! : asked.match(/^\s*([a-z])\s*[,:(=]/i)?.slice(1) ?? []
  }))]
}

const SAID_OF = [/^\s*\$?([a-z])\$?\s*[,:(]\s*(the\s.+?)\)?[.\s]*$/i, /^\s*(the\s.+?)[,:(\s]*\$([a-z])\$\)?[.\s]*$/i] as const
/** "$h$, the height of the wall" and "The height of the wall, $h$" say what h is, where the question does not. */
function meant(asked: string): { letter: string; sentence: string } | null {
  const [, first, after] = SAID_OF[0].exec(asked) ?? [], [, before, last] = SAID_OF[1].exec(asked) ?? []
  const letter = first ?? last, thing = after ?? before
  return letter && thing ? { letter, sentence: `Let $${letter}$ be ${thing.charAt(0).toLowerCase()}${thing.slice(1)}.` } : null
}

/** Two numbers as near as this are one, written once more when it was rounded. */
const ONE_NUMBER = 0.05
/** Two answers on two lines are two answers, and not one that changed. */
function togetherAtEnd(lines: string[], [letter, another]: readonly string[]): string[] {
  const ends = lines.slice(-2)
  if (!letter || another || !ends.every(line => new RegExp(`^\\s*${letter}\\s*=[^=]+$`).test(line))) return lines
  const values = ends.map(line => givenIn([readLine(line)], [letter]).map(({ given }) => decimalOf(valueAt(given.as, {}))))
  if (values.some(one => one.length !== 1)) return lines
  const [a, b] = values.map(([value]) => value!) as [number, number]
  return Math.abs(a - b) <= ONE_NUMBER * Math.max(Math.abs(a), Math.abs(b)) ? lines : [...lines.slice(0, -2), ends.join(' or ')]
}

const isTexts = (value: unknown): value is string[] => Array.isArray(value) && value.every(one => typeof one === 'string')

export function solutionTidied<Sent extends Record<string, unknown>>(sent: Sent): Sent {
  const { given, mistakes, ...rest } = sent
  const { prompt, find, solution } = rest
  if (typeof prompt !== 'string' || !isTexts(solution)) return sent
  const lines = solution.map(line => partsOf(line).join(', ')).filter((line, i, all) => line && line !== all[i - 1])
  if (lines.length < 2) return sent
  let letters = isTexts(find) ? lettersAsked(find) : []
  if (!letters.length) {
    const [last] = readLine(lines.at(-1)!)
    if (isLetter(last)) letters = [last as string]
  }
  const facts = (isTexts(given) ? given : []).map(text => ({ text, maths: partsOf(text).join(', ') }))
  // What a letter stands for is said in the question, where words are read, and not in what is given or asked for.
  const unsaid = letters.filter(letter => !prompt.includes(`$${letter}$`))
  const names = facts.filter(({ text, maths }) => !maths && unsaid.some(letter => text.includes(`$${letter}$`))).map(({ text }) => text)
  if (!names.length && isTexts(find)) names.push(...find.flatMap(asked => { const said = meant(asked); return said && unsaid.includes(said.letter) ? [said.sentence] : [] }))
  const told = facts.map(({ maths }) => maths).filter(Boolean)
  const page = { ...rest, prompt: [prompt, ...names].join(' '), find: letters.length ? letters : find, solution: togetherAtEnd(lines, letters), ...(told.length ? { given: told } : {}) }
  const wrong = Array.isArray(mistakes) ? wrongIn(page as unknown as SolutionInput, mistakes) : []
  return { ...page, ...(wrong.length ? { mistakes: wrong } : {}) } as unknown as Sent
}

/** A mistake that is true after all would never be shown, so it is left out. */
function wrongIn(page: SolutionInput, mistakes: { line?: unknown }[]) {
  try {
    const { truths } = workedSolution(page)
    return mistakes.flatMap(one => {
      const line = partsOf(String(one?.line)).flatMap(part => part.split(/,\s+/)).find(part => toldOfLines([readLine(part)], truths)[0] === 'wrong')
      return line ? [{ ...one, line }] : []
    })
  } catch { return mistakes }
}
