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

const SENDS: Record<string, string> = {
  string: 'text', number: 'a number', int: 'a whole number', boolean: 'true or false', array: 'a list', object: 'an object', record: 'an object',
}

/** A refusal of a value's shape, as what is wrong and what to send. A schema's own message still wins. */
export const plainly: z.core.$ZodErrorMap = issue => {
  const counted = (limit: unknown) => `${limit} ${issue.origin === 'string' ? 'character' : 'item'}${limit === 1 ? '' : 's'}`
  switch (issue.code) {
    case 'invalid_type': {
      const send = SENDS[issue.expected] ?? 'a value'
      return issue.input === undefined ? `Missing. Send ${send}.` : `Wrong kind of value. Send ${send}.`
    }
    case 'too_small':
      if (issue.origin === 'string' || issue.origin === 'array') {
        return Number(issue.minimum) === 1 ? `Empty. Send at least ${counted(1)}.` : `Too short. Send at least ${counted(issue.minimum)}.`
      }
      return `Too low. Send ${issue.minimum} or more.`
    case 'too_big':
      return issue.origin === 'string' || issue.origin === 'array' ? `Too long. Send at most ${counted(issue.maximum)}.` : `Too high. Send ${issue.maximum} or less.`
    case 'invalid_value':
      return `${issue.input === undefined ? 'Missing. ' : ''}Send one of: ${issue.values.join(', ')}.`
    case 'unrecognized_keys':
      return `Remove ${issue.keys.map(key => `"${key}"`).join(', ')}: there is no such field here.`
    default:
      return undefined
  }
}

/** One refusal a place: the first says what is wrong, and a value of the wrong kind fails later checks too. */
export const onePerPlace = <Issue extends { path: readonly PropertyKey[] }>(issues: readonly Issue[]) =>
  issues.filter((issue, i) => issues.findIndex(other => String(other.path) === String(issue.path)) === i)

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
  // What plainly says already tells what to send, and is not said twice.
  return { at, code, message, fix: message }
}
