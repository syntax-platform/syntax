// The maths that works out a keypad or tiles answer. read() has to return at once,
// so this import sits with the reader. Nothing on the home page imports the reader,
// and workPage runs only when a pasted page is one of these two kinds.
import { workPage, type Worked } from '@syntax-platform/course/work'

export function workPageNow(kind: string, input: unknown): Worked {
  return workPage(kind, input)
}
