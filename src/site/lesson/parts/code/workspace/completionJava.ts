// What the editor offers in Java while a name is typed: the learner's own names, what another file holds, and the usual
// words. It never knows the solution.
import type { Completion, CompletionContext, CompletionResult } from '@codemirror/autocomplete'
import { syntaxTree } from '@codemirror/language'

const list = (words: string, type: string, boost: number): Completion[] => words.split(' ').map(label => ({ label, type, boost }))
const WORDS = list('boolean break case catch char class continue default do double else enum extends false final finally for if implements import int interface long new null private public record return static super switch this throw true try var void while', 'keyword', 0)
const CLASSES = list('ArrayList Arrays Boolean Collections Double HashMap HashSet Integer List Map Math Random Scanner Set String StringBuilder System', 'class', 1)
const MEMBERS: Record<string, Completion[]> = {
  System: list('out', 'property', 1),
  out: list('println print printf', 'function', 1),
  Math: list('abs ceil floor max min pow random round sqrt', 'function', 1),
  Integer: list('parseInt MAX_VALUE MIN_VALUE', 'function', 1),
  Double: list('parseDouble', 'function', 1),
  List: list('of', 'function', 1),
  Map: list('of', 'function', 1),
  Arrays: list('asList fill sort toString', 'function', 1),
}
const METHODS = list('add charAt clear contains containsKey equals get getOrDefault indexOf isEmpty length nextInt nextLine put remove replace set size split substring toLowerCase toUpperCase', 'method', 0)
const QUIET = /\/\*[^]*?\*\/|\/\/.*|"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'/g
const TYPE = String.raw`(?:[A-Z]\w*(?:<[^()]*>)?|int|long|double|boolean|char|void)(?:\[\])*`

/** What a class gives to the others: its methods and its fields, without what is private. */
export const membersOf = (code: string): string[] =>
  [...new Set([...code.replace(QUIET, ' ').matchAll(new RegExp(String.raw`^[ \t]*((?:(?:public|private|protected|static|final|abstract)\s+)*)${TYPE}\s+(\w+)\s*(?:\(|=|;)`, 'gm'))].filter(([, before]) => !before!.includes('private')).map(([, , name]) => name!))]

export function completeJava(context: CompletionContext, others: () => Record<string, string>): CompletionResult | null {
  const { state, pos, explicit } = context
  if (/String|Character|Comment|TextBlock/.test(syntaxTree(state).resolveInner(pos, -1).name)) return null
  const line = state.doc.lineAt(pos)
  const before = line.text.slice(0, pos - line.from)
  // A name being made has nothing to be offered.
  if (/(?:^|\W)\d\w*$/.test(before) || new RegExp(String.raw`(?:^|[\s(])(?:class|record|enum|interface|${TYPE})\s+\w*$`).test(before) && !/\b(?:return|new|else)\s+\w*$/.test(before)) return null
  const word = /[A-Za-z_]\w*$/.exec(before)?.[0] ?? ''
  const from = pos - word.length
  const owner = /([A-Za-z_]\w*)?\.$/.exec(before.slice(0, before.length - word.length))
  const files = others()
  const text = state.doc.toString()
  let options: Completion[]
  if (owner) {
    const name = owner[1] ?? ''
    // An object of a class that has a file here.
    const made = new RegExp(String.raw`\b([A-Z]\w*)\s+${name}\s*[=;,)]`).exec(text)?.[1]
    const own = files[name] ?? (made ? files[made] : undefined) ?? (name === 'this' ? text : undefined)
    options = own !== undefined ? membersOf(own).map(label => ({ label, type: 'variable' })) : MEMBERS[name] ?? (word || explicit ? METHODS : [])
  } else {
    if (word.length < 2 && !explicit) return null
    const rest = `${text.slice(0, from)} ${text.slice(pos)}`.replace(QUIET, ' ')
    const known = new Set([...WORDS, ...CLASSES].map(option => option.label))
    const own = [...new Set([...Object.keys(files), ...(rest.match(/[A-Za-z_]\w*/g) ?? [])])].filter(name => !known.has(name) && name.length > 1)
    options = [...own.map(label => ({ label, type: 'variable', boost: 2 })), ...CLASSES, ...WORDS]
  }
  if (options.some(option => option.label === word)) return null
  return options.length ? { from, options } : null
}
