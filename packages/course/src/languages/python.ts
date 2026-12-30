import { stoppedInWords, written, type Stopped } from '../parts/code/run.js'
import type { WrittenWorkspace } from '../parts/workspace/declaration.js'
import type { Import, LanguageRules } from './rules.js'

const moduleOf = (name: string) => name.replace(/\.py$/, '')
/** The line with its text and its comment blanked out, so that every place in it stays where it was. */
const bare = (line: string) => line.replace(/"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'/g, text => `"${' '.repeat(text.length - 2)}"`).replace(/#.*/, note => ' '.repeat(note.length))
const quoted = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/** What to look for in the line, the surest first. */
function clues({ name, message }: Stopped): RegExp[] {
  const word = /'([^']+)'[^']*$/.exec(message)?.[1]
  const called = word && new RegExp(`\\b${quoted(word)}\\b`)
  if (name === 'NameError' || name === 'ImportError' || name === 'ModuleNotFoundError') return called ? [called] : []
  if (name === 'AttributeError') return word ? [new RegExp(`\\.${quoted(word)}\\b`)] : []
  if (name === 'ZeroDivisionError') return [/(?:\/\/?|%)\s*(?:\w[\w.]*(?:\[[^\]]*\]|\([^)]*\))*|\([^)]*\))/]
  if (name === 'IndexError' || name === 'KeyError') return [/\w[\w.]*\[[^\]]*\]/]
  if (name === 'EOFError') return [/\binput\s*\([^)]*\)/]
  if (name === 'ValueError' && /int\(\)/.test(message)) return [/\bint\s*\((?:[^()]|\([^)]*\))*\)/]
  return []
}

const example: WrittenWorkspace = {
  title: 'A Function That Answers',
  teach: [
    '`print` shows a value, and then the program has no more use of it. **`return`** hands the value back to the line that called the function, so that line can go on with it.',
    '```\ndef double(n):\n    return n * 2\n\ntotal = double(4) + 1\nprint(total)\n```',
    '`double(4)` becomes `8`, so `total` is `9`.',
    '## Values From Another File',
    'A larger program is kept in several files. `import` brings one in, and a dot reaches what is inside it.',
    '```\nimport ores\n\nprint(ores.WORTH["coal"])\n```',
  ].join('\n\n'),
  prompt: 'Finish `haul_worth` in `main.py`. It is given the name of an ore and how many you dug up.\n\n- Return what they are worth together. `ores.py` says what one is worth.\n- For 10 or more, add a bonus of 5.',
  language: 'python',
  files: [
    {
      name: 'main.py',
      code: 'import ores\n\n\ndef haul_worth(ore, count):\n    # Write your code here\n    pass\n\n\nprint(haul_worth("iron", 3))\n',
      solution: 'import ores\n\n\ndef haul_worth(ore, count):\n    worth = ores.WORTH[ore] * count\n    if count >= 10:\n        worth = worth + 5\n    return worth\n\n\nprint(haul_worth("iron", 3))\n',
    },
    { name: 'ores.py', code: '# What one piece of each ore is worth.\nWORTH = {\n    "coal": 1,\n    "iron": 4,\n    "gold": 9,\n}\n', locked: true },
  ],
  tests: [
    { run: 'haul_worth("iron", 3)', gives: 12 },
    { run: 'haul_worth("coal", 9)', gives: 9, hint: 'Nine pieces are not 10 or more, so there is no bonus.' },
    { run: 'haul_worth("gold", 10)', gives: 95, hint: '10 pieces earn the bonus too. `>=` means "or more".' },
    { run: 'haul_worth("iron", 25)', gives: 105, hidden: true },
  ],
  hints: ['`ores.WORTH[ore]` is what one piece is worth. Multiply it by `count`.', 'Keep the worth in a name, add 5 to it under an `if`, and return it on the last line.'],
  why: '`return` hands the number back, so the same function serves `print`, the tests and any other line that needs it.',
}

/** `import a, b as c` and `from a import b`, each at the start of its line. A text of many lines is not read. */
function imports(code: string): Import[] {
  const read = code.replace(/"""[^]*?"""|'''[^]*?'''/g, text => text.replace(/[^\n]/g, ' '))
  return read.split('\n').flatMap((text, i) => {
    const from = /^\s*from\s+([\w.]+)\s+import\b/.exec(text)?.[1]
    const names = from ? [from] : (/^\s*import\s+([\w., ]+)/.exec(text)?.[1] ?? '').split(',').map(name => name.trim().split(/\s/)[0]!).filter(Boolean)
    return names.map(name => ({ name: name.split('.')[0]!, line: i + 1 }))
  })
}

export const python: LanguageRules = {
  name: 'Python',
  version: 'Python 3 (MicroPython 1.29)',
  ending: '.py',
  main: 'main.py',
  runs: 'browser',
  libraries: [
    { name: 'math', gives: 'sqrt, floor, ceil, pi, sin and the rest of the usual maths' },
    { name: 'random', gives: 'randint, choice, random, uniform, seed. Its own list of numbers, not the one CPython gives for a seed' },
    { name: 'numpy', gives: 'arrays of numbers, and maths on all of them at once', large: true },
    { name: 'pandas', gives: 'tables: DataFrame, Series, groupby, merge. No file or address to read from, so the data is in the program', large: true },
    { name: 'matplotlib', gives: 'charts. The learner sees each one that plt.show() shows. A test asks for a number, such as `len(plt.gca().patches)`', large: true },
  ],
  full: { version: 'Python 3.14 (Pyodide 314.0.8), numpy 2.4.6, pandas 3.0.2, matplotlib 3.10.8', limits: { page: 10_000, proof: 3000 } },
  imports,
  fileName: /^[a-z_][a-z0-9_]{0,30}$/,
  fileNameSays: 'Use small letters, digits and "_", such as "ores.py".',
  testForm: '"run" is an expression as main.py could write it: `double(4)`, or `ores.WORTH["iron"]` when it imports ores. "gives" is its value as JSON: None is null, a tuple is a list.',
  firstSteps: [
    { name: 'print', find: /\bprint\s*\(/, tier: 'basic', says: false },
    { name: 'input', find: /\binput\s*\(/, tier: 'basic', says: false },
    { name: 'int()', find: /\bint\s*\(/, tier: 'basic' },
    { name: 'str()', find: /\bstr\s*\(/, tier: 'basic' },
    { name: 'float()', find: /\bfloat\s*\(/, tier: 'basic' },
    { name: '%', find: /\w\s*%\s*\w/, tier: 'basic' },
    { name: '//', find: /\w\s*\/\/\s*\w/, tier: 'basic' },
    { name: '**', find: /\w\s*\*\*\s*\w/, tier: 'basic' },
    { name: '+=', find: /\+=/, tier: 'basic' },
    { name: '==', find: /[^=!<>]==[^=]/, tier: 'basic' },
    { name: 'if', find: /^\s*if\b/m, tier: 'basic', says: false },
    { name: 'elif', find: /\belif\b/, tier: 'basic', says: false },
    { name: 'else', find: /\belse\s*:/, tier: 'basic', says: false },
    { name: 'and, or, not', find: /\b(?:and|or|not)\b(?=[^\n]*:\s*$)/m, tier: 'basic', says: false },
    { name: 'while', find: /^\s*while\b/m, tier: 'basic', says: false },
    { name: 'for', find: /^\s*for\b/m, tier: 'basic', says: false },
    { name: 'range', find: /\brange\s*\(/, tier: 'basic', says: false },
    { name: 'len', find: /\blen\s*\(/, tier: 'basic' },
    { name: 'lists', find: /\[[^\]]*,[^\]]*\]|\.append\(/, tier: 'later', says: false },
    { name: 'f-strings', find: /\bf["']/, tier: 'later' },
    { name: 'def', find: /\bdef \w/, tier: 'later', says: false },
    { name: 'return', find: /\breturn\b/, tier: 'later', says: false },
    { name: 'dict', find: /\{\s*["'\w]+\s*:/, tier: 'later' },
    { name: 'import', find: /^\s*(?:from \w+ )?import\b/m, tier: 'later', says: false },
    { name: 'class', find: /^\s*class \w/m, tier: 'later', says: false },
    { name: 'try', find: /^\s*try\s*:/m, tier: 'later', says: false },
  ],
  advice: [
    'Give each function 3 to 10 lines to write, and a clear name in small_letters.',
    'No "import *", no other packages than those here, no open(), no time, no input() inside a function a test calls unless the test has "types".',
  ],
  limits: { page: 4000, proof: 400 },
  tongue: { print: 'print()', written: value => written(value, 'python'), part: 'function' },
  example,
  sample: {
    title: 'Give a Number Back',
    teach: '**`return`** hands a value to the line that called.\n\n```\ndef doubled(n):\n    return n * 2\n```\n\n`doubled(4)` becomes `8`.',
    prompt: 'Finish `price`. A ticket costs 3. From 5 tickets on, take 2 off the total.',
    language: 'python',
    files: [{ name: 'main.py', code: 'def price(tickets):\n    # Write here\n    pass\n\nprint(price(2))', solution: 'def price(tickets):\n    total = tickets * 3\n    if tickets >= 5:\n        total = total - 2\n    return total\n\nprint(price(2))' }],
    tests: [{ run: 'price(2)', gives: 6 }, { run: 'price(5)', gives: 13, hint: '5 is enough. `>=` means "or more".' }, { run: 'price(8)', gives: 22, hidden: true }],
    why: '`return` hands the total back, so any line can use it.',
  },
  taken: ['math', 'random', 'builtins', 'numpy', 'pandas', 'matplotlib'],
  explain(stopped, at, files) {
    const missing = /^module '([^']+)' has no attribute '([^']+)'/.exec(stopped.message)
    if (missing) return `There is no \`${missing[2]}\` in \`${missing[1]}.py\`. Check its spelling in both files.`
    if (stopped.name === 'ImportError' || stopped.name === 'ModuleNotFoundError') {
      const name = /'([^']+)'/.exec(stopped.message)?.[1] ?? ''
      const large = python.libraries.find(library => library.large && library.name === name)
      if (large) return `This lesson does not have \`${name}\`. It can be written without it.`
      if (/not \*$/.test(stopped.message)) return `Name what you need: \`from ${name} import ...\` with the names in place of the star.`
      const own = files.slice(1).map(file => `\`${moduleOf(file.name)}\``)
      return `There is no file \`${name}.py\` here.${own.length ? ` You can import ${own.join(', ')}, \`math\` and \`random\`.` : ' You can import `math` and `random`.'}`
    }
    const words = stoppedInWords(stopped, at.code, 'python')
    // A program of one file has only one line 3.
    return at === files[0] || !stopped.line ? words : `In \`${at.name}\`: ${words.startsWith('`') ? words : words[0]!.toLowerCase() + words.slice(1)}`
  },
  says: ({ name, message, line }, file) => `${line ? `  File "${file}", line ${line}\n` : ''}${name}${message ? `: ${message}` : ''}`,
  about(stopped, line) {
    for (const clue of clues(stopped)) {
      // A key is a text of its own, so there the line is read as it stands.
      const found = clue.exec(stopped.name === 'KeyError' ? line : bare(line))
      if (found) return [found.index, found.index + found[0].trimEnd().length]
    }
    return null
  },
}
