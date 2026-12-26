// What the editor offers while a name is typed: names that already stand in the learner's own files, what an imported
// file holds, and Python's own words. It never knows the solution.
import type { Completion, CompletionContext, CompletionResult } from '@codemirror/autocomplete'
import { syntaxTree } from '@codemirror/language'

const list = (words: string, type: string, boost: number): Completion[] => words.split(' ').map(label => ({ label, type, boost }))
const WORDS = list('and as assert break class continue def del elif else except False finally for from global if import in is lambda None not or pass raise return True try while with yield', 'keyword', 0)
const BUILT_IN = list('abs all any bool dict enumerate filter float input int isinstance len list map max min print range reversed round set sorted str sum tuple type zip', 'function', 1)
const METHODS = list('append clear copy count endswith extend find format get index insert isdigit items join keys lower pop remove replace reverse sort split startswith strip upper update values', 'method', 0)
const MODULES: Record<string, Completion[]> = {
  math: list('ceil cos floor pi sin sqrt tan', 'function', 1),
  random: list('choice randint random randrange', 'function', 1),
}
const QUIET = /#.*|("""|''')[^]*?\1|(["'])(?:\\.|(?!\2).)*\2/g

/** The names a file makes for others: what stands at its left edge. */
export const namesMade = (code: string): string[] =>
  [...new Set([...code.matchAll(/^(?:(?:def|class)\s+([A-Za-z_]\w*)|([A-Za-z_]\w*)\s*=(?!=))/gm)].map(found => found[1] ?? found[2]!))]

export function complete(context: CompletionContext, others: () => Record<string, string>): CompletionResult | null {
  const { state, pos, explicit } = context
  if (/String|Comment/.test(syntaxTree(state).resolveInner(pos, -1).name)) return null
  const line = state.doc.lineAt(pos)
  const before = line.text.slice(0, pos - line.from)
  if (/\b(?:def|class)\s+\w*$/.test(before) || /(?:^|\W)\d\w*$/.test(before)) return null
  const word = /[A-Za-z_]\w*$/.exec(before)?.[0] ?? ''
  const from = pos - word.length
  const owner = /([A-Za-z_]\w*)?\.$/.exec(before.slice(0, before.length - word.length))
  const files = others()
  let options: Completion[]
  if (owner) {
    const name = owner[1] ?? ''
    const own = files[name]
    options = own !== undefined ? namesMade(own).map(label => ({ label, type: 'variable' })) : MODULES[name] ?? (word || explicit ? METHODS : [])
  } else if (/^\s*(?:import|from)\s+\w*$/.test(before)) options = [...Object.keys(files), ...Object.keys(MODULES)].map(label => ({ label, type: 'module' }))
  else {
    if (word.length < 2 && !explicit) return null
    const text = state.doc.toString()
    const rest = `${text.slice(0, from)} ${text.slice(pos)}`.replace(QUIET, ' ')
    const known = new Set([...WORDS, ...BUILT_IN].map(option => option.label))
    const own = [...new Set(rest.match(/[A-Za-z_]\w*/g))].filter(name => !known.has(name) && name.length > 1)
    options = [...own.map(label => ({ label, type: 'variable', boost: 2 })), ...BUILT_IN, ...WORDS]
  }
  // A word that is whole already has nothing to be offered.
  if (options.some(option => option.label === word)) return null
  return options.length ? { from, options } : null
}
