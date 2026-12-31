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
