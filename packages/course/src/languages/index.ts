// The languages a learner can write in. The list an author may choose from is made of these and is written nowhere else.
import { java } from './java/index.js'
import { python } from './python.js'
import type { LanguageRules } from './rules.js'

export type { FileNow, Import, LanguageRules, Library } from './rules.js'

export const LANGUAGES = { python, java } satisfies Record<string, LanguageRules>
export type WorkLanguage = keyof typeof LANGUAGES
export const WORK_LANGUAGES = Object.keys(LANGUAGES) as [WorkLanguage, ...WorkLanguage[]]
export const rulesOf = (language: WorkLanguage): LanguageRules => LANGUAGES[language]
