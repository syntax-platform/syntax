import { getSiteAccount } from '../account'
import { logInfo, logWarn } from '../core/log'

/**
 * The one question at sign-up, asked once (owner, 2026-12-13: "We just ask if they are over 16").
 * What each answer keeps where belongs to the Library (plan/library-v2/piece-1-library.md, section 10).
 * The answer is kept on this device per account, and on the account itself under `syntaxAge`.
 */
export type AgeAnswer = '16-or-older' | 'under-16'

const AGE_KEY = 'syntax.account.age.v1'
export const AGE_METADATA_KEY = 'syntaxAge'

export function isAgeAnswer(value: unknown): value is AgeAnswer {
  return value === '16-or-older' || value === 'under-16'
}

function readAll(): Record<string, AgeAnswer> {
  try {
    const raw = JSON.parse(localStorage.getItem(AGE_KEY) ?? '{}') as Record<string, unknown>
    const out: Record<string, AgeAnswer> = {}
    for (const [uid, value] of Object.entries(raw)) if (isAgeAnswer(value)) out[uid] = value
    return out
  } catch {
    return {}
  }
}

let current: { uid: string; answer: AgeAnswer } | null = null

/**
 * The answer of an account on this device, by default the one signed in. Null when it has not
 * answered, or nobody is signed in.
 */
export function readAgeAnswer(uid: string | null = getSiteAccount()?.uid ?? null): AgeAnswer | null {
  if (!uid) return null
  return readAll()[uid] ?? (current?.uid === uid ? current.answer : null)
}

/** Remembers the answer for this account on this device. */
export function rememberAgeAnswer(uid: string, answer: AgeAnswer, source: 'asked' | 'account'): void {
  current = { uid, answer }
  try {
    const all = readAll()
    all[uid] = answer
    localStorage.setItem(AGE_KEY, JSON.stringify(all))
  } catch {
    logWarn('welcome', 'welcome.age_not_saved', 'Could not keep the age answer on this device; it stays on the account.', {
      source,
    })
  }
  if (source === 'asked') logInfo('welcome', 'welcome.age_answered', 'Answered the age question.', { answer })
}
