// What went wrong in a Python program, in words a beginner can use. Python says only "invalid syntax" for most slips,
// so the line itself is read for the ones that beginners make.
import type { Stopped } from './run.js'

const tick = (text: string) => (text.includes('`') ? text : `\`${text}\``)
const SIGNS: Record<string, string> = { add: '+', sub: '-', mul: '*', truediv: '/', floordiv: '//', mod: '%', pow: '**', lt: '<', gt: '>', le: '<=', ge: '>=' }
const KINDS: Record<string, string> = { str: 'text', int: 'a number', float: 'a number', NoneType: 'nothing (`None`)', list: 'a list', dict: 'a dictionary', bool: '`True` or `False`', tuple: 'a tuple' }
const kind = (name = '') => KINDS[name] ?? tick(name)
const KNOWN = ['print', 'input', 'int', 'str', 'float', 'len', 'range', 'True', 'False', 'None', 'round', 'sum', 'max', 'min', 'list', 'sorted']
const OPENS = /^\s*(if|elif|else|for|while|def|class|try|except|finally|with)\b/

/** The line without its text and its comment, so that a sign inside them is not read as code. */
const bare = (line: string) => line.replace(/("""|''')[^]*?\1|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'/g, '""').replace(/#.*/, '').trimEnd()
const PAIRS: Record<string, string> = { ')': '(', ']': '[', '}': '{' }

/** One letter more, less or other: the usual slip in a name. */
function nearly(one: string, other: string): boolean {
  if (one.toLowerCase() === other.toLowerCase()) return true
  if (Math.min(one.length, other.length) < 4 || Math.abs(one.length - other.length) > 1) return false
  let at = 0
  while (at < one.length && one[at] === other[at]) at++
  return one.slice(at + 1) === other.slice(at + 1) || one.slice(at) === other.slice(at + 1) || one.slice(at + 1) === other.slice(at)
    || (one[at] === other[at + 1] && one[at + 1] === other[at] && one.slice(at + 2) === other.slice(at + 2))
}
const deep = (line = '') => /^\s*/.exec(line)![0].length

/** The line whose spaces fit nothing above it. Python itself names the line before. */
function misfit(lines: string[]): number | null {
  const steps = [0]
  for (const [i, text] of lines.entries()) {
    if (!text.trim()) continue
    const here = deep(text)
    if (here > steps.at(-1)!) steps.push(here)
    while (here < steps.at(-1)!) steps.pop()
    if (here !== steps.at(-1)) return i + 1
  }
  return null
}

function syntax(lines: string[], line: number | null): string {
  // Something left open is only noticed on a later line, so the line that opened it is looked for.
  const upTo = line ? lines.slice(0, line) : lines
  const open: { sign: string; line: number }[] = []
  for (const [i, text] of upTo.entries()) {
    const code = bare(text)
    if (/["']/.test(code.replace(/""/g, '')) && !/"""|'''/.test(text)) {
      if (/'[^'"]*\w'\w[^"]*'/.test(text)) return `The \`'\` inside the text on line ${i + 1} ends it too early. Put the whole text between \`"\` signs.`
      return `The text on line ${i + 1} is opened with a quote and never closed. Put the same quote at its end.`
    }
    for (const sign of code) {
      if ('([{'.includes(sign)) open.push({ sign, line: i + 1 })
      else if (PAIRS[sign] && open.pop()?.sign !== PAIRS[sign]) return `The \`${sign}\` on line ${i + 1} closes nothing. Count the \`${PAIRS[sign]}\` and the \`${sign}\`.`
    }
  }
  const left = open.pop()
  if (left) return `The \`${left.sign}\` on line ${left.line} is opened and never closed. Put the missing \`${Object.keys(PAIRS).find(sign => PAIRS[sign] === left.sign)}\`.`
  // Python may name a line past the last one written.
  const at = Math.min(line ?? lines.length, lines.length)
  for (const n of [at, at - 1]) {
    const code = bare(lines[n - 1] ?? '')
    const word = OPENS.exec(code)?.[1]
    if (word && !code.includes(':')) return `Line ${n} needs a colon \`:\` at its end. Python wants one after \`${word}\`.`
    if (word && /^\s*(?:if|elif|while)\b[^=]*[^=!<>]=(?!=)/.test(code)) return `On line ${n}, one \`=\` stores a value. To ask whether two things are the same, write \`==\`.`
  }
  const code = bare(lines[at - 1] ?? '')
  let before = at - 2
  while (before >= 0 && !lines[before]!.trim()) before--
  if (before >= 0 && bare(lines[before]!).endsWith(':') && deep(lines[at - 1]) <= deep(lines[before])) return `Line ${at} belongs to line ${before + 1}, which ends with a colon. Put four spaces in front of it.`
  if (bare(lines[at - 1] ?? '').endsWith(':') && !lines.slice(at).some(text => text.trim())) return `Line ${at} ends with a colon, and nothing follows it. Put the lines that belong to it below, with four spaces in front.`
  if (/^\s*print\s+[^(=\s]/.test(code)) return `\`print\` on line ${at} needs brackets round what it prints: \`print(...)\`.`
  if (/^\s*(?:else|elif)\b/.test(code)) return `The \`${/else|elif/.exec(code)![0]}\` on line ${at} has no \`if\` just before it, with the same spaces in front.`
  if (/^\s*(?:let|const|var)\s/.test(code)) return `Python makes a name without a word in front: \`price = 5\`. Look at line ${at}.`
  if (/\+\+|&&|\|\|/.test(code)) return `Python does not have the sign \`${/\+\+|&&|\|\|/.exec(code)![0]}\` on line ${at}. ${/\+\+/.test(code) ? 'Write `+= 1`' : /&&/.test(code) ? 'Write `and`' : 'Write `or`'}.`
  if (/""\s*[\w"]|[\w)]\s+""/.test(code.replace(/\b(?:and|or|not|in|is|if|else|return|print)\b/g, ',').replace(/\b[fr]""/g, '""'))) return `Something is missing between two parts of line ${at}: a comma, or a \`+\`.`
  return `Python cannot read line ${at}. Look there${at > 1 ? ', and on the line before,' : ''} for a missing bracket, quote or colon.`
}

/** Full Python's words for a mistake as the small one says it, so that each is explained in one place. */
const asSmall = (message: string) => message
  .replace(/^unsupported operand type\(s\) for (\S+?)=?: '(\w+)' and '(\w+)'.*/, (_, sign: string, one: string, other: string) => `unsupported types for __${named(sign)}__: '${one}', '${other}'`)
  .replace(/^can only concatenate str \(not "(\w+)"\) to str$/, "unsupported types for __add__: 'str', '$1'")
  .replace(/^'(\S+)' not supported between instances of '(\w+)' and '(\w+)'$/, (_, sign: string, one: string, other: string) => `unsupported types for __${named(sign)}__: '${one}', '${other}'`)
const named = (sign: string) => Object.keys(SIGNS).find(name => SIGNS[name] === sign) ?? sign

export function pythonInWords({ name, message: said, line }: Stopped, source: string): string {
  const message = asSmall(said)
  const where = line ? ` on line ${line}` : ''
  const lines = source.trimEnd().split('\n')
  if (name === 'IndentationError') {
    return /unindent/.test(message) ? `The spaces in front of line ${misfit(lines) ?? line} fit none of the lines above. Lines that belong together start at the same place.`
      : `Line ${line ?? ''} has spaces in front that it does not need. Take them away, or end the line before with a colon.`
  }
  if (name === 'SyntaxError') return /outside/.test(message) ? `\`${/'(\w+)'/.exec(message)?.[1] ?? 'return'}\`${where} stands outside the place it belongs to. Check the spaces in front of it.` : syntax(lines, line)
  if (name === 'NameError') {
    const missing = /name '([^']+)'/.exec(message)?.[1]
    if (!missing) return `A name is used${where} before it has a value.`
    if (missing === 'open') return `There are no files here, so \`open\`${where} has nothing to open.`
    const later = lines.findIndex((text, i) => line !== null && i >= line && new RegExp(`^\\s*${missing}\\s*=(?!=)`).test(text))
    if (later >= 0) return `\`${missing}\` is used${where}, but it only gets its value on line ${later + 1}.`
    const near = [...KNOWN, ...(source.match(/^\s*[A-Za-z_]\w*(?=\s*=(?!=))/gm) ?? []).map(found => found.trim())].find(known => known !== missing && nearly(known, missing))
    if (near && near.toLowerCase() !== missing.toLowerCase()) return `Python does not know \`${missing}\`${where}. Did you mean \`${near}\`?`
    if (near) return `Python sees capitals and small letters as different. \`${missing}\`${where} should be \`${near}\`.`
    return `Python does not know \`${missing}\`${where}. If it is text, put quotes round it. If it is a name, check its spelling and give it a value first.`
  }
  if (name === 'TypeError') {
    const signs = /unsupported types? for __r?i?(\w+?)__: '(\w+)'(?:, '(\w+)')?/.exec(message)
    if (signs) {
      const [, sign, one, other] = signs
      const both = `${kind(one)} and ${kind(other)}`
      if (sign === 'add' && [one, other].includes('str') && /int|float/.test(`${one}${other}`)) return `\`+\`${where} is given text and a number. Make both text with \`str()\`, or both numbers with \`int()\`.`
      return `\`${SIGNS[sign!] ?? sign}\`${where} does not work with ${both}.${one === 'str' && other === 'str' ? ' Turn both into numbers with `int()`.' : /str/.test(`${one}${other}`) && /int|float/.test(`${one}${other}`) ? ' Turn the text into a number with `int()`.' : ''}`
    }
    const need = /takes (\d+) positional arguments? but (\d+)/.exec(message)
    if (need) return `The function called${where} takes ${need[1]} ${need[1] === '1' ? 'value' : 'values'} in its brackets, and it is given ${need[2]}.`
    const left = /missing (\d+) required positional arguments?: (.+)/.exec(message)
    if (left) return `The function called${where} still needs ${left[1] === '1' ? 'a value' : `${left[1]} values`} in its brackets: ${left[2]!.replace(/'(\w+)'/g, '`$1`')}.`
    const type = /'(\w+)' object|type '(\w+)'/.exec(message)?.slice(1).find(Boolean)
    if (/iterable/.test(message)) return `The loop${where} is given ${kind(type)}, and it needs something to go through${type === 'int' ? ', such as `range(5)`' : ''}.`
    if (/callable/.test(message)) return `Something${where} is used like a function, with brackets after it, and it is ${kind(type)}.`
    if (/len\(\)/.test(message)) return `\`len()\`${where} is given ${kind(type)}. It counts letters in text or things in a list.`
    if (/subscriptable/.test(message)) return `Square brackets${where} are used on ${kind(type)}, which has no parts to pick from.`
    return `A value${where} is of the wrong kind there. Python says: ${message}`
  }
  if (name === 'ValueError') {
    const shapes = /could not be broadcast together with shapes (\(.*?\)) (\(.*?\))/.exec(message)
    if (shapes) return `The two arrays${where} are not the same size: ${tick(shapes[1]!)} and ${tick(shapes[2]!)}. Give both as many numbers.`
    const given = /invalid literal for int\(\).*?: (.*)$/.exec(message)?.[1]
    if (given) return `\`int()\`${where} is given ${tick(given)}, which is not a whole number.`
    return `A value${where} is not one Python can use there. Python says: ${message}`
  }
  if (name === 'IndexError') return `There is nothing at that place${where}. Counting starts at 0, so the last of three is number 2.`
  if (name === 'KeyError') return `The dictionary has no ${tick(message || 'such key')}${where}.`
  if (name === 'ZeroDivisionError') return `Something is divided by 0${where}, and that has no answer.`
  if (name === 'AttributeError') return `${message.replace(/^'(\w+)' object has no attribute '([^']+)'$/, (_, type: string, asked: string) => `There is no \`.${asked}\` on ${kind(type)}`)}${where}. Check its spelling.`
  if (name === 'EOFError') return `The program asks a question${where}, and there is nobody left to answer. Ask only as often as the page says.`
  if (name === 'MemoryError') return `The program kept more and more until there was no room${where}. Look for a list or text that never stops growing.`
  if (name === 'RuntimeError' && /recursion/.test(message)) return `A function keeps calling itself${where} and never stops. Give it a case where it returns.`
  if (name === 'ImportError' || name === 'ModuleNotFoundError') return `${tick(/'([^']+)'/.exec(message)?.[1] ?? 'That')}${where} cannot be brought in here. \`math\` and \`random\` can.`
  if (name === 'NotImplementedError') return `The small Python in Syntax cannot do that${where}. Find another way to write it.`
  return `The program stopped${where}. Python says: ${message || name}`
}
