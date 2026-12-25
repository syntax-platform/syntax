// A question is one sentence that needs nothing above it. One short sentence may lead into it: "`>=` means that much or
// more. How do you make 20 free?" What an AI writes above its question is joined to it, and more than that is sent back.
import type { PageDoc } from './doc.js'
import { plain, QUESTION_HOLDS } from './parts/core/text.js'

const words = (value: unknown) => (typeof value === 'string' ? value : '')
/** As it is read: no marks of bold, code or maths, and no point that does not end a sentence. */
const shown = (said: string) => said
  .replace(/`([^`]+)`|\$([^$]+)\$/g, (_, code, sum) => (code ?? sum).replace(/[.!?…。！？]+(?=\s|$)/g, ''))
  // "She says **Deux euros.** and waits" is one sentence, and "She says **Deux euros.** What is it?" is two.
  .replace(/(?:\*\*(.+?)\*\*|["“«]([^"”»]+)["”»])(?=(\s*[\p{Ll}(,])?)/gu, (_, bold, quoted, goesOn) => { const said: string = bold ?? quoted; return said.replace(/[.!?…。！？]+(?=\s|$)/g, '') + (!goesOn && /[.!?]$/.test(said) ? '.' : '') })
  .replace(/\\[a-z]+/gi, ' ').replace(/\b(?:Mr|Mrs|Ms|Dr|St|No|vs|e\.g|i\.e|a\.m|p\.m)\.(?=\s)/gi, all => all.replaceAll('.', '')).replace(/(\d)[.,](?=\d)/g, '$1·')
const sentencesOf = (said: string) => shown(said).split(/(?<=[.!?…]["'”’»)]*)\s+|(?<=[。！？])|\n+/).map(one => one.trim()).filter(one => /[\p{L}\p{N}]/u.test(one))

const aboveOf = (page: Pick<PageDoc, 'before'>) => (Array.isArray(page.before) ? page.before : []).flatMap(part => ('text' in part && words(part.text).trim() ? [part.text.trim()] : []))

/** What stands before the question of a page, above it or in it, and how long it all is together. */
export function leadOf(page: Pick<PageDoc, 'before' | 'input'>): { sentences: string[]; letters: number } {
  const prompt = words((page.input as { prompt?: unknown } | undefined)?.prompt)
  const own = sentencesOf(prompt)
  const asks = own.map(one => /[?？؟]\W*$/.test(one)).lastIndexOf(true)
  const above = aboveOf(page)
  return { sentences: [...above.flatMap(sentencesOf), ...own.slice(0, asks < 0 ? -1 : asks)], letters: plain([...above, prompt].join(' ')).length }
}

export const leadTooLong = ({ sentences, letters }: ReturnType<typeof leadOf>) => sentences.length > 1 || (sentences.length === 1 && letters > QUESTION_HOLDS)

/** A page with its one short sentence joined to its question, or the page as it was. */
export function questionJoined<Page extends { before?: unknown; input?: unknown }>(page: Page): Page {
  const { before, input } = page as { before?: PageDoc['before']; input?: { prompt?: unknown } }
  const above = aboveOf({ before })
  // "The table `orders`:" is the title of what stands under it.
  if (!above.length || above.some(said => /[:：]$/.test(said)) || !input || !words(input.prompt).trim() || leadTooLong(leadOf(page as unknown as PageDoc))) return page
  const { before: _, ...rest } = page
  const pictures = before!.filter(part => !('text' in part))
  const said = above.join(' ')
  return { ...rest, ...(pictures.length ? { before: pictures } : {}), input: { ...input, prompt: `${/[.!?…。！？:]["'”’»)*]*$/.test(said) ? said : `${said}.`} ${words(input.prompt).trim()}` } } as unknown as Page
}
