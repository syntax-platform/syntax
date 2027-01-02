// A story of numbers, one fact at a time: each sentence by itself, its numbers seen first, and what a letter stands for set
// beside the letter. The words are the author's. Only where they stand is ours.
import { workedSolution, type SolutionInput } from '@syntax-platform/course/parts'
import { askedOf, sentences } from '../core/asked'

/** What is given with the question. Equations the learner has to write come once the page is over. */
export const givenShown = (input: SolutionInput, over: boolean) => (input.hideGiven && !over ? [] : workedSolution(input).given)

export type Fact = { say: string } | { letter: string; means: string }
/** `drawn` is what the graph says by itself. */
export interface Story { facts: Fact[]; ask: string; after: string; drawn?: string }

const LET = /^Let \$([a-zA-Z])\$ (?:be|stand for|represent) ([^$]+?)(?:,? and (?:let )?\$([a-zA-Z])\$ (?:(?:be|stand for|represent) )?([^$]+?))?\.$/
/** Written by the author in some way of their own already, or maths. */
const SET = /(\$[^$]+\$|\*\*[^*]+\*\*|`[^`]+`|\[\[[^\]]+\]\])/
const NUMBER = /(^|[\s(])([-−+]?[$\uE000]?\d+(?:,\d+)*(?:\.\d+)?(?:\/\d+)?(?:\s?[%°])?)(?=$|[\s,.;:!?)])/g

/** Money is written \$25, and two prices in a sentence are not the two ends of some maths. */
const MONEY = '\uE000'
const seen = (words: string) => words.replaceAll('\\$', MONEY).split(SET).map((part, i) => (i % 2 ? part : part.replace(NUMBER, '$1**$2**'))).join('').replaceAll(MONEY, '\\$')

function factsOf(sentence: string): Fact[] {
  const [whole, letter, means, other, also] = LET.exec(sentence) ?? []
  if (!whole) return [{ say: seen(sentence) }]
  return [{ letter: letter!, means: means! }, ...(other && also ? [{ letter: other, means: also }] : [])]
}

const PLACE = /\$?[A-Z]\s*(?:\\left)?\([^()]*\)\$?/g
const FIGURE = /^(?:an?|the|triangle|quadrilateral|figure|line|segment|has|have|with|its|and|are|is|at|of|from|to|points?|corners?|vertices|vertex|ends?|endpoints?|[,.:;\s])*$/i
/** Where the points of a figure are, and nothing else: "A triangle has corners A(1, 2), B(3, 4) and C(5, 0)." */
const isDrawn = (sentence: string) => sentence.search(PLACE) >= 0 && FIGURE.test(sentence.replace(PLACE, ' '))

/** Null when there is nothing but the question. Beside a graph, what the graph says is not told once more. */
export function storyOf(text: string, graph = false): Story | null {
  const { setting, ask, after } = askedOf(text)
  if (!setting) return null
  const all = setting.split('\n').flatMap(paragraph => sentences(paragraph).map(({ words }) => words)), drawn = graph ? all.filter(isDrawn) : []
  return { facts: all.filter(words => !drawn.includes(words)).flatMap(factsOf), ask, after, ...(drawn.length ? { drawn: drawn.join(' ') } : {}) }
}
