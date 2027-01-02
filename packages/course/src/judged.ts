// Words that guess what the learner knows, or say how hard it is. Somebody who does not know it, or finds it hard, hears that
// they are behind. They are a fault wherever a page speaks: in its explanation, its question, its help and its replies.
import { toldIn } from './certain.js'
import type { PageDoc } from './doc.js'
import { strings } from './point.js'

/** The same words in a plain sense pass: "the line you just drew", "just above 3", "simple interest", "you know two sides". */
const JUDGES = [
  /\byou(?: already|['’]ve already| have already)(?: know| knew| learn(?:ed|t)| understand| remember| met| seen)\b/i,
  /\b(?:as|like|since|because) you(?: already)? know\b/i, /(?:^|[.!?:]\s+)you know (?:this|that|it|these|how)\b/i, /\bby now you know\b/i,
  /\b(?:is|are|was|['’]s|very|quite|pretty|so|really|an?|the|this|here's an) easy(?:\s*[.!,;:]|$|\s+(?:ones?|questions?|steps?|sums?|parts?|bits?|ways?|(?:for|once|when|if)\b|to (?:see|find|solve|work|do|tell|get|learn|understand|remember|check|answer)\b))/i, /\byou can easily\b|\beasily (?:see|find|solve|work|do|tell)\b/i,
  /\bsimply\b/i, /\bobviously\b/i, /\bas always\b/i, /\bof course\b/i, /\btrivial(?:ly)?\b/i, /\bstraightforward\b/i,
  /\bsimple as that\b|\b(?:it|this|that)(?: is|['’]s) (?:so |very |really |quite )?simple\b(?! (?:interest|harmonic|random|fraction|circuit|machine))|\ba simple (?:sum|question|step|calculation|matter|trick)\b/i,
  /(?:^|[.!?:]\s+)just\b(?! (?:above|below|before|after|under|over|past|inside|outside|left|right|as|enough|one|then|now|like)\b)|\byou just (?:have|need|add|put|take|multiply|divide|subtract|write|move)\b/i,
  /(?:^|[.!?:]\s+)remember[,:]|\byou(?:['’]ll)? remember\b/i,
]

/** The first such words in a text. Code and maths are nobody's words. */
export function judgedIn(text: string): string | undefined {
  const said = text.replace(/```[\s\S]*?```|`[^`]*`|\$[^$]*\$/g, ' … ')
  return JUDGES.map(words => words.exec(said)?.[0]).find(Boolean)?.replace(/^[^\p{L}]+/u, '')
}

/** Every place of a page that says such a thing, by its field. */
export function judgedOn(page: PageDoc): { field: string; words: string }[] {
  const input = (page.input ?? {}) as Record<string, unknown>
  const own = ['title', 'teach', 'prompt', 'case', 'what', 'course'].flatMap(field => (typeof input[field] === 'string' ? [[field, input[field]] as const] : Array.isArray(input[field]) ? [[field, strings(input[field]).join('\n')] as const] : []))
  const above = (page.before ?? []).flatMap((part, n) => ('text' in part && typeof part.text === 'string' ? [[`before[${n}].text`, part.text] as const] : []))
  const help = page.help ? [['help.step', page.help.step] as const, ...(page.help.pick ?? []).map(({ say = '' }, n) => [`help.pick[${n}].say`, say] as const)] : []
  const told = [...own, ...toldIn(page)].map(([field, text]) => [`input.${field}`, text] as const)
  // Somebody's own writing says what it likes.
  return page.kind === 'passage' ? [] : [...above, ...told, ...help].flatMap(([field, text]) => { const words = judgedIn(text); return words ? [{ field, words }] : [] })
}
