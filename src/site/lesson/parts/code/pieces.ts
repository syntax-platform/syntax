// What a thumb can press instead of typing it: the names in this program first, then the signs a phone's keyboard hides.
import type { WorkLanguage } from '@syntax-platform/course/languages'
import type { RunLanguage } from '@syntax-platform/course/parts/code/run'

const SYMBOLS = ['(', ')', '{', '}', '=', '+', '-', '*', '/', '"', '[', ']', '<', '>', '.', ',', '!', '&', '|', '%']
const PYTHON_SYMBOLS = [':', '(', ')', '[', ']', '"', '=', '_', '+', '-', '*', '/', '<', '>', '.', ',', '{', '}', '!', '%']
const JAVA_SYMBOLS = [';', '(', ')', '{', '}', '"', '=', '.', '+', '-', '*', '/', '<', '>', ',', '[', ']', '!', '&', '|', '%']
const WORDS = { script: ['return ', 'let ', 'const ', 'if ', 'for ', 'console.log'], python: ['    ', 'print', 'input', 'if ', 'else:', 'int', 'for ', 'in ', 'def ', 'return '], java: ['    ', 'return ', 'int ', 'String ', 'if ', 'else ', 'for ', 'new ', 'static ', 'System.out.println'] }
/** For a page: the signs first, then CSS's own once there is some, then the usual names. */
const webPieces = (code: string) => [...(code.includes('<style') ? ['{', '}', ':', ';', '#', '.'] : []), '<', '>', '</', '"', '=', '/', ...['h1', 'h2', 'p', 'ul', 'li', 'a', 'href', 'img', 'src', 'alt', 'class', 'style']]
const TAKEN = new Set('return let const var if else for while of in function new class extends true false null undefined console log typeof break continue number string boolean print input int str def elif and or not None True False import from range len pass f'.split(' '))
const JAVA_TAKEN = new Set([...TAKEN, ...'public private static void final double char String Main args System out println'.split(' ')])

/** The names a program already uses, so a thumb can press one instead of spelling it. */
function namesIn(code: string, taken = TAKEN): string[] {
  const plain = code.replace(/#.*|\/\/.*|\/\*[^]*?\*\/|(["'`])(?:\\.|(?!\1).)*\1/g, ' ')
  return [...new Set(plain.match(/[A-Za-z_$][\w$]*/g))].filter(name => !taken.has(name)).slice(0, 6)
}

export function piecesFor(language: RunLanguage | WorkLanguage, source: string): string[] {
  if (language === 'html') return webPieces(source)
  const names = namesIn(source, language === 'java' ? JAVA_TAKEN : TAKEN)
  if (language === 'java') return [WORDS.java[0]!, ...JAVA_SYMBOLS.slice(0, 9), ...names, ...JAVA_SYMBOLS.slice(9), ...WORDS.java.slice(1)]
  return language === 'python' ? [WORDS.python[0]!, ...PYTHON_SYMBOLS.slice(0, 8), ...names, ...PYTHON_SYMBOLS.slice(8), ...WORDS.python.slice(1)] : [...names, 'return ', ...SYMBOLS, ...WORDS.script.slice(1)]
}

/** Written with a thumb, on a keyboard that covers half the page. */
export const byThumb = (): boolean => typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches

/** A press on a piece must not take the keyboard away. */
export const keepsKeyboard = (event: { preventDefault(): void }) => event.preventDefault()
