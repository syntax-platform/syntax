// One diagnostic shape for the app, the CLI and the docs (spec 08 section 5, spec 05 section 6.13).
// A diagnostic is a catalogued code plus the values that fill its copy and where it happened.
import { formatMessage, messages, type MessageCode, type MessageLevel } from './messages.ts'

export type Severity = 'error' | 'warning' | 'info'

export interface SourceLocation {
  file: string
  line?: number
  column?: number
}

/** A text edit a tool can apply to fix the problem in one step. */
export interface FixEdit {
  file: string
  /** 1-based, inclusive start and exclusive end, in the file as it is now. */
  start: { line: number; column: number }
  end: { line: number; column: number }
  text: string
}

export interface Diagnostic {
  code: MessageCode
  severity: Severity
  /** Filled title: the one line a person reads first. */
  message: string
  /** Filled hint: what to do about it. */
  hint: string
  values?: Record<string, string | number>
  location?: SourceLocation
  fix?: { description: string; edits: FixEdit[] }
}

const SEVERITY: Record<MessageLevel, Severity> = { info: 'info', warn: 'warning', error: 'error', fatal: 'error' }

/** Builds a diagnostic from the catalogue. Missing placeholder values stay visible as {name}. */
export function diagnostic(
  code: MessageCode,
  values: Record<string, string | number> = {},
  extra: Pick<Diagnostic, 'location' | 'fix'> = {},
): Diagnostic {
  const spec = messages[code]
  return {
    code,
    severity: SEVERITY[spec.level],
    message: formatMessage(spec.title, values),
    hint: formatMessage(spec.hint, values),
    ...(Object.keys(values).length ? { values } : {}),
    ...extra,
  }
}

/** Plain-English "did you mean" for a misspelled name, or '' when nothing is close. */
export function didYouMean(input: string, candidates: readonly string[]): string {
  let best = ''
  let bestDistance = Infinity
  for (const candidate of candidates) {
    const d = editDistance(input.toLowerCase(), candidate.toLowerCase())
    if (d < bestDistance) {
      best = candidate
      bestDistance = d
    }
  }
  return best && bestDistance <= Math.max(2, Math.floor(input.length / 3)) ? ` Did you mean "${best}"?` : ''
}

function editDistance(a: string, b: string): number {
  const row = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (let i = 1; i <= a.length; i++) {
    let previous = row[0]
    row[0] = i
    for (let j = 1; j <= b.length; j++) {
      const current = row[j]
      row[j] = Math.min(row[j] + 1, row[j - 1] + 1, previous + (a[i - 1] === b[j - 1] ? 0 : 1))
      previous = current
    }
  }
  return row[b.length]
}
