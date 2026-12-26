// The languages a learner can write in. The list an author may choose from is made of these and is written nowhere else.
import { java } from './java/index.js'
import { python } from './python.js'
import type { LanguageRules } from './rules.js'

export type { FileNow, Import, LanguageRules, Library } from './rules.js'

export const LANGUAGES = { python, java } satisfies Record<string, LanguageRules>
export type WorkLanguage = keyof typeof LANGUAGES
export const WORK_LANGUAGES = Object.keys(LANGUAGES) as [WorkLanguage, ...WorkLanguage[]]
export const rulesOf = (language: WorkLanguage): LanguageRules => LANGUAGES[language]

interface Written { language: WorkLanguage; files: readonly { code: string; solution?: string }[] }
/** The large libraries a lesson brings in, in the order of the table. With none, the language's own small engine runs it. */
export function largeLibraries({ language, files }: Written): string[] {
  const { libraries, imports } = rulesOf(language)
  const large = libraries.filter(library => library.large)
  if (!large.length) return []
  const asked = new Set(files.flatMap(({ code, solution = '' }) => [code, solution].flatMap(imports)).map(({ name }) => name))
  return large.filter(({ name }) => asked.has(name)).map(({ name }) => name)
}
/** Exactly what runs it, and how long it may take. */
export function engineOf(written: Written): Pick<LanguageRules, 'version' | 'limits'> {
  const { version, limits, full } = rulesOf(written.language)
  return full && largeLibraries(written).length ? full : { version, limits }
}
