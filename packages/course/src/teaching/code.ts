// Computer science: programs, read and written. Its notation is the language of the course, as the language says it of
// itself (languages/), so a new language brings its own first steps.
import { LANGUAGES, type WorkLanguage } from '../languages/index.js'
import { BY_LEVEL, registerSubject, type Notation } from './subject.js'

const NAMED: Record<WorkLanguage, RegExp> = { java: /\bjava\b(?!\s*script)/i, python: /\bpython/i }
const CODE_FIELDS = new Set(['code', 'program', 'solution', 'starter', 'line', 'lines', 'above', 'below', 'files', 'items'])

export const code = registerSubject({
  key: 'code',
  pages: [['workspace', 'write a real program, a whole lesson in one page'], ['read-code', 'press each line of a program and see what it does'], ['logic-gates', 'finish a circuit of gates, then watch the signal run'], ['drive-rover', 'finish a program, then watch a rover drive just as it says'], ['run-code', 'complete a Python expression and run it'], ['write-code', 'edit and test a short program'], ['keypad', 'what does it print'], ['fill-gaps', 'finish the line'], ['put-in-order', 'build the program'], ['choose-one', 'what does the screen show'], ['choose-many', 'every line that is true']],
  firstTry: 'a ready program that prints a line: they change one word in it, or fill one gap, and see what it prints now',
  ending: 'a workspace where the learner writes the program: say what it must do as short requirements, each checked by a test, some hidden, and leave the details (the names, the numbers, the theme) for the learner to choose.',
  special: ['algorithm', 'API', 'argument', 'array', 'assignment operator', 'asynchronous', 'boolean', 'bytecode', 'callback', 'class', 'compile', 'compiler', 'compiled', 'concatenate', 'concatenation', 'conditional', 'constructor', 'data type', 'debug', 'declaration', 'declare', 'dependency', 'encapsulation', 'exception', 'execute', 'expression', 'float', 'floating-point', 'framework', 'function', 'garbage collection', 'generic', 'IDE', 'immutable', 'increment', 'index', 'inheritance', 'initialize', 'initialise', 'instance', 'instantiate', 'integer', 'interface', 'iterate', 'iteration', 'JDK', 'JRE', 'JVM', 'keyword', 'literal', 'loop', 'method', 'modifier', 'mutable', 'namespace', 'nested', 'null', 'object-oriented', 'operator', 'overload', 'override', 'package', 'parameter', 'parse', 'pointer', 'polymorphism', 'primitive', 'recursion', 'reference type', 'repository', 'runtime', 'scope', 'script', 'SDK', 'statement', 'static', 'string', 'terminal', 'tuple', 'variable', 'whitespace'],
  known: level => (level === 'professional' || level === 'advanced' ? ['algorithm', 'API', 'argument', 'array', 'assignment operator', 'asynchronous', 'boolean', 'bytecode', 'callback', 'class', 'compile', 'compiler', 'compiled', 'concatenate', 'concatenation', 'conditional', 'constructor', 'data type', 'debug', 'declaration', 'declare', 'dependency', 'encapsulation', 'exception', 'execute', 'expression', 'float', 'floating-point', 'framework', 'function', 'garbage collection', 'generic', 'IDE', 'immutable', 'increment', 'index', 'inheritance', 'initialize', 'initialise', 'instance', 'instantiate', 'integer', 'interface', 'iterate', 'iteration', 'JDK', 'JRE', 'JVM', 'keyword', 'literal', 'loop', 'method', 'modifier', 'mutable', 'namespace', 'nested', 'null', 'object-oriented', 'operator', 'overload', 'override', 'package', 'parameter', 'parse', 'pointer', 'polymorphism', 'primitive', 'recursion', 'reference type', 'repository', 'runtime', 'scope', 'script', 'SDK', 'statement', 'static', 'string', 'terminal', 'tuple', 'variable', 'whitespace'] : level === 'intermediate' ? ['argument', 'array', 'boolean', 'class', 'debug', 'declare', 'float', 'function', 'increment', 'index', 'integer', 'loop', 'method', 'parameter', 'print', 'script', 'statement', 'string', 'terminal', 'variable', 'whitespace'] : []),
  notation(topic): Notation | undefined {
    const language = (Object.keys(NAMED) as WorkLanguage[]).find(name => NAMED[name].test(topic))
    if (!language) return undefined
    const { firstSteps, boilerplate } = LANGUAGES[language]
    return { terms: firstSteps, marked: /```[^\n]*\n?([\s\S]*?)```|`([^`\n]+)`/g, fields: CODE_FIELDS, ...(boilerplate ? { drop: boilerplate } : {}) }
  },
  assumes: level => BY_LEVEL[level],
})
