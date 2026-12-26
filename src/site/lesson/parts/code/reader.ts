// The colours of code. They are small, so every language a lesson shows is fetched before the page that shows it comes.
import { useEffect, useReducer } from 'react'
import type { Parser } from '@lezer/common'
import type { PageDoc } from '@syntax-platform/course'
import type { CodeLanguage } from '@syntax-platform/course/parts/core/code'
import type { ReadCode } from './grammars'

const GRAMMARS: Record<CodeLanguage, () => Promise<Parser | null>> = {
  javascript: async () => (await import('@lezer/javascript')).parser.configure({ dialect: 'jsx' }),
  typescript: async () => (await import('@lezer/javascript')).parser.configure({ dialect: 'ts' }),
  python: async () => (await import('@lezer/python')).parser,
  java: async () => (await import('@lezer/java')).parser,
  css: async () => (await import('@lezer/css')).parser,
  json: async () => (await import('@lezer/json')).parser,
  html: async () => {
    const [html, css, js] = await Promise.all([import('@lezer/html'), import('@lezer/css'), import('@lezer/javascript')])
    return html.parser.configure({ wrap: html.configureNesting([
      { tag: 'script', parser: js.parser },
      { tag: 'style', parser: css.parser },
    ]) })
  },
  text: async () => null,
}

const here = new Map<CodeLanguage, ReadCode>()

async function fetchReader(language: CodeLanguage): Promise<void> {
  if (here.has(language)) return
  // Asked for together: on a slow line, whatever waits for the other comes behind everything else that is fetched.
  const [grammar, { readerOf }] = await Promise.all([GRAMMARS[language](), import('./grammars')])
  here.set(language, readerOf(grammar))
}

/** Code stands in questions, pictures, gaps and explanations alike, and says its language in the same way in all of them. */
function languagesOf(pages: readonly PageDoc[]): Set<CodeLanguage> {
  const said = [...JSON.stringify(pages).matchAll(/"language":"(\w+)"/g)].map(([, language]) => language as CodeLanguage)
  return new Set(pages.some(page => page.kind === 'drive-rover') ? [...said, 'python'] : said)
}

/** Colour is a help, not the lesson: if it cannot be fetched the code is still there to read. */
export const fetchReaders = (pages: readonly PageDoc[]) => Promise.allSettled([...languagesOf(pages)].map(fetchReader))

/** The program's colours, from the first picture on when they were fetched ahead. Until they are here it is plain, in the same place. */
export function useReader(language: CodeLanguage | undefined): ReadCode | null {
  const [, arrived] = useReducer((times: number) => times + 1, 0)
  const read = (language && here.get(language)) ?? null
  useEffect(() => {
    if (!language || read) return
    let gone = false
    fetchReader(language).then(() => { if (!gone) arrived() }, () => undefined)
    return () => { gone = true }
  }, [language, read])
  return read
}
