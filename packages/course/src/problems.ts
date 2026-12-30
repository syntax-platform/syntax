import type { z } from 'zod'

export interface Problem {
  /** The field to change, for example lessons[1].pages[0].input.answer. */
  at: string
  /** A stable name an editor can use without parsing a sentence. */
  code: string
  message: string
  fix: string
}

export function advice<T extends Record<string, string>>(table: T, code: keyof T & string) {
  return { code, fix: table[code]! }
}

export const shapeFixes = {
  'shape-invalid-type': 'Supply a value of the expected type.',
  'shape-invalid-value': 'Choose one of the allowed values.',
  'shape-unrecognized-keys': 'Remove the unrecognized fields.',
  'shape-too-small': 'Increase the value or add the missing entries.',
  'shape-too-big': 'Shorten the value or remove extra entries.',
  'shape-invalid-format': 'Use the format shown in the field description.',
  'shape-invalid-union': 'Use one of the allowed forms for this field.',
  'shape-invalid-key': 'Use a valid field name.',
  'shape-invalid-element': 'Use a valid entry in the collection.',
  'shape-not-multiple-of': 'Use a multiple of the given step.',
  'shape-custom': 'Use the format described for this field.',
}

export function pathText(path: readonly PropertyKey[]): string {
  let out = ''
  for (const part of path) {
    if (typeof part === 'number') out += `[${part}]`
    else out += out ? `.${String(part)}` : String(part)
  }
  return out
}

export function describeIssue(issue: z.core.$ZodIssue, at: string, message: string): Problem {
  if (issue.code === 'custom' && issue.params) {
    const { code, fix } = issue.params
    if (typeof code === 'string' && typeof fix === 'string') return { at, code, message, fix }
  }
  const code = `shape-${issue.code.replaceAll('_', '-')}` as keyof typeof shapeFixes
  const fix = issue.code === 'invalid_type' ? `Use a value of type "${issue.expected}".`
    : issue.code === 'unrecognized_keys' ? `Remove ${issue.keys.join(', ')}.`
    : issue.code === 'invalid_value' ? `Choose one of ${issue.values.join(', ')}.`
    : issue.code === 'custom' || issue.code === 'invalid_format' ? message
    : shapeFixes[code] ?? message
  return { at, code, message, fix }
}

/**
 * What Syntax can only guess about teaching: how long a page reads, which words a list calls special, how alike two
 * lessons look. An AI is never refused for these. They are kept as notes and shown when the course is looked over, so
 * a small AI is not sent round a lesson it cannot see is wrong (plan/authoring/DESIGN.md, decision 7). Everything not
 * here breaks a page or makes it say something untrue, and is refused with its fix.
 */
export const NOTE_CODES: ReadonlySet<string> = new Set([
  'reading-run', 'reading-most', 'reading-long', 'parts-long', 'page-heavy', 'reading-list', 'nothing-to-do', 'only-choosing',
  'one-kind-only', 'asks-about-the-text', 'not-on-the-page', 'only-press', 'told-above', 'about-the-course', 'sends-away',
  'silent-mistake', 'hint-gives-answer', 'no-reason', 'only-picks', 'one-mould', 'thinking-aloud', 'asked-twice',
  'answers-unalike', 'crowded-name', 'not-code',
  'ends-telling', 'telling-long', 'not-explained', 'many-new-words', 'tells-more',
  'word-unexplained', 'word-asked-first', 'mostly-picks', 'not-learned-by', 'asks-meanings', 'copies-number', 'idle-line',
  'question-long', 'question-not-last', 'which-first', 'orders-steps', 'pairs-overlap', 'silent-pairs', 'only-asks',
  'same-reason', 'nothing-to-see', 'asked-unseen', 'code-not-shown',
  'code-in-words', 'points-by-place', 'screen-talk', 'line-runs-on', 'why-without-case', 'section-unheaded', 'quantity-two-ways',
])
/** Notes said the moment a lesson is saved, while it is fresh: the AI mends one with edit_course, or carries on. */
export const SAID_NOW: ReadonlySet<string> = new Set(['asked-unseen', 'code-not-shown'])
/** Whether a problem stops a save, or is only a note. */
export const refuses = (problem: Pick<Problem, 'code'>) => !NOTE_CODES.has(problem.code)
