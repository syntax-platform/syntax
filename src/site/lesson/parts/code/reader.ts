// The colours of code. They are small, so every language a lesson shows is fetched before the page that shows it comes.
import { useEffect, useReducer } from 'react'
import type { PageDoc } from '@syntax-platform/course'
import type { CodeLanguage } from '@syntax-platform/course/parts/core/code'
import type { ReadCode } from './grammars'

const here = new Map<CodeLanguage, ReadCode>()

async function fetchReader(language: CodeLanguage): Promise<void> {
  if (here.has(language)) return
  const { readerFor } = await import('./grammars')
  here.set(language, await readerFor(language))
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
