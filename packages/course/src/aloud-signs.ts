// How signs are said: a sum as a teacher says it, in groups with a breath between them, and code as a programmer does.
import { chemistryAloud } from './parts/core/chemistry.js'
import { mathsInWords } from './parts/core/say-maths.js'

const PARTS = ['', '', 'half', 'third', 'quarter', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth']
const NUMBERS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine']
/** 3/4 is "three quarters", and 7/32 is "7 over 32". */
function fraction(over: string, under: string): string {
  const [n, d] = [Number(over), Number(under)], part = PARTS[d]
  if (!part || !(n > 0 && n < 10)) return `${over} over ${under}`
  return `${NUMBERS[n]} ${n === 1 ? part : d === 2 ? 'halves' : `${part}s`}`
}

/** One and several, and whether it is so short that it is a unit only after a number. */
const UNITS: Record<string, readonly [one: string, several: string, alone?: false]> = {
  mm: ['millimetre', 'millimetres'], cm: ['centimetre', 'centimetres'], km: ['kilometre', 'kilometres'], kg: ['kilogram', 'kilograms'], ml: ['millilitre', 'millilitres'],
  'km/h': ['kilometre an hour', 'kilometres an hour'], 'm/s': ['metre a second', 'metres a second'], 'm/s²': ['metre a second squared', 'metres a second squared'], 'N/kg': ['newton a kilogram', 'newtons a kilogram'],
  Hz: ['hertz', 'hertz'], kWh: ['kilowatt hour', 'kilowatt hours'], ms: ['millisecond', 'milliseconds', false], m: ['metre', 'metres', false], g: ['gram', 'grams', false], s: ['second', 'seconds', false],
  N: ['newton', 'newtons', false], J: ['joule', 'joules', false], W: ['watt', 'watts', false], V: ['volt', 'volts', false], Ω: ['ohm', 'ohms', false], L: ['litre', 'litres', false], h: ['hour', 'hours', false],
}
const UNIT = new RegExp(`^(-?[\\d.,]*\\d)?(${Object.keys(UNITS).sort((a, b) => b.length - a.length).join('|')})([²³]?)([.,;:!?)]*)$`)
const ALONE: Record<string, string> = { '+': 'plus', '=': 'equals', '-': 'minus', '−': 'minus', '*': 'times', '×': 'times', '÷': 'divided by', '/': 'divided by', '<': 'is less than', '>': 'is greater than', '≤': 'is at most', '≥': 'is at least', '≠': 'is not equal to', '≈': 'is about', '→': 'to', '–': '\u2014', '\u2014': '\u2014', '&': 'and' }

const COUNTED = /(?:^|\s)(?:two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|twenty|hundred|few|many)$/i
const LETTERS: Record<string, string> = { θ: 'theta', α: 'alpha', β: 'beta', λ: 'lambda', μ: 'mu', ω: 'omega', φ: 'phi', ρ: 'rho', σ: 'sigma', Δ: 'delta', π: 'pi' }
const HALVES: Record<string, string> = { '½': 'one half', '¼': 'one quarter', '¾': 'three quarters', '⅓': 'one third', '⅔': 'two thirds' }
const TURNS: Record<string, string> = { sin: 'sine', cos: 'cosine', tan: 'tangent' }
/** A password or a code, which is said number by number: 1234, 0071. 1250 is an amount. */
const A_CODE = /^(?:0\d+|1234\d*)(?=[.,;:!?]*$)/
/** Something that can be taken away from stands at the end of it. */
const AN_AMOUNT = /(?:^|\s)(?:[a-z]|\S*\d|degrees|percent|squared|cubed|pi)$/
/** A word of a sentence, between what was said before it and what comes next: "2 N" is two newtons, and "2m + b" is no metres. */
export function wordAloud(word: string, before = '', next = ''): string {
  const plain = word.replace(/[\u2060\u201c\u201d"()]/g, '').replace(/[\u2018\u2019]/g, "'")
  if (A_CODE.test(plain)) return plain.replace(A_CODE, digits => [...digits].join(' '))
  const sign = ALONE[plain]
  // A dash between words is a breath, and between numbers it takes away.
  // Between two bits of code it touches both: `if`/`else`.
  if (sign && !before && !next) return plain === '/' ? ', ' : ` ${sign} `
  if (sign) return sign === 'minus' && !AN_AMOUNT.test(before) ? '\u2014' : sign
  if (TURNS[plain] && /^\(?[-−]?[\dθαβ]|^[A-Za-z][.,?]?$/.test(next)) return `${TURNS[plain]} of`
  const unit = UNIT.exec(plain)
  const many = unit?.[1] ?? /(?:^|\s)(-?[\d.,]*\d)(?: square| cubic)?$/.exec(before)?.[1] ?? (COUNTED.test(before) ? 'some' : undefined)
  const isLetter = unit?.[1] && UNITS[unit[2]!]![2] === false && (/^[-+−=×*/÷]$/.test(next) || (unit[2] === 's' && /(?:^|\s)of$/.test(before)))
  if (unit && !isLetter && (many !== undefined || UNITS[unit[2]!]![2] !== false)) {
    const [one, several] = UNITS[unit[2]!]!
    const power = { '²': 'square ', '³': 'cubic ' }[unit[3]!] ?? ''
    return `${unit[1] ? `${unit[1]} ` : ''}${power}${many === undefined || Number(many) === 1 ? one : several}${unit[4]!}`
  }
  const called = word.replace(/\b(sin|cos|tan)(²?)(?=[(θαβ\d])/g, (_, turn: string, squared: string) => `${TURNS[turn]}${squared ? ' squared' : ''} of `)
    .replace(/\b([A-Z])\((?=[\d−-])/g, '$1, ').replace(/[\u2060\u201c\u201d"()]/g, '').replace(/[\u2018\u2019]/g, "'")
  return called.replace(/√(\w+)\/(\w+)/g, '√$1 over $2').replace(/(^|[^\d/])(\d+)\/(\d+)(?![\d/])/g, (_, start: string, over: string, under: string) => start + fraction(over, under))
    .replace(/(^|\s)[-−](?=\d)/g, '$1minus ').replace(/−(?=\d)/g, 'minus ').replace(/(\d)%/g, '$1 percent').replace(/(\d)°C\b/g, '$1 degrees celsius').replace(/(\d)°/g, '$1 degrees')
    .replace(/²/g, ' squared ').replace(/³/g, ' cubed ').replace(/√/g, 'the square root of ').replace(/[½¼¾⅓⅔]/g, half => ` ${HALVES[half]} `).replace(/[θαβλμωφρσΔπ]/g, letter => ` ${LETTERS[letter]} `)
    .replace(/(\d)([a-z])$/, isLetter && unit[2] !== 's' ? '$1 $2' : '$1$2')
    .replace(/(\d)\*(?=\d)/g, '$1×').replace(/\*/g, '')
    .replace(/(\S)([×÷+=≈→])(?=\S)/g, (_, left: string, mark: string) => `${left} ${ALONE[mark]} `).replace(/\s+/g, ' ').replace(/ (?=[.,;:!?])/g, '').trim()
}

/** What people call a sign that stands by itself. */
const CALLED: Record<string, string> = {
  ':': 'colon', ';': 'semicolon', ',': 'comma', '.': 'dot', '"': 'double quote', "'": 'quote', '""': 'double quotes', "''": 'quotes', '()': 'brackets', '(': 'open bracket', ')': 'close bracket',
  '[]': 'square brackets', '[': 'open square bracket', ']': 'close square bracket', '{}': 'curly brackets', '{': 'open curly bracket', '}': 'close curly bracket', '#': 'hash', '_': 'underscore', '\\': 'backslash', '\\n': 'backslash N',
  '=': 'equals', '==': 'double equals', '===': 'triple equals', '!=': 'not equals', '+': 'plus', '-': 'minus', '*': 'star', '/': 'slash', '//': 'double slash', '**': 'double star', '%': 'percent', '!': 'exclamation mark', '<': 'less than', '>': 'greater than', '<=': 'less than or equal to', '>=': 'greater than or equal to', '&&': 'and', '||': 'or', '=>': 'arrow', '->': 'arrow', '+=': 'plus equals', '-=': 'minus equals',
}
/** What is done with what stands in the brackets, and not "print of x". */
const DOES = /^(?:print(?:ln|f)?|log|input|return|if|while|elif|for|and|or|not|in)$/
const SIGNS: readonly [RegExp, string][] = [
  [/===?/g, ' is equal to '], [/!==?/g, ' is not equal to '], [/>=/g, ' is at least '], [/<=/g, ' is at most '], [/\+=/g, ' plus equals '], [/-=/g, ' minus equals '], [/[=-]>/g, ' gives '],
  [/=/g, ' equals '], [/>/g, ' is greater than '], [/</g, ' is less than '], [/&&/g, ' and '], [/\|\|/g, ' or '], [/!(?=\w)/g, ' not '],
  [/\belif\b/g, 'el if'], [/\bstr\b/g, 'string'], [/\brandint\b/g, 'rand int'], [/\bprintln\b/g, 'print line'], [/\.py\b/g, ' dot pie'], [/\.js\b/g, ' dot J S'],
  [/\+\+/g, ' plus plus '], [/\+/g, ' plus '], [/\*\*/g, ' to the power of '], [/\*/g, ' times '], [/\/\//g, ' floor divided by '], [/\//g, ' divided by '], [/%/g, ' mod '],
  [/(^|[\s(,[]|(?:equals|to|than|times|plus|by|least|most) )-(?=[\w.])/g, '$1 minus '], [/-/g, ' minus '], [/_/g, ' '], [/\.(?=[a-z_]|$)/gi, ' dot '],
]
const IN_BRACKETS = /(\w*)\(([^()]*)\)/
/** Code as it is talked about: `double(4)` is "double of 4", and `names[0]` is "names at 0". */
export function codeAloud(code: string): string {
  const bare = code.trim()
  if (CALLED[bare]) return CALLED[bare]
  if (A_CODE.test(bare)) return [...bare].join(' ')
  const tag = /^<(\/?)([a-z][\w-]*)[^<>]*>$/i.exec(bare)
  if (tag) return `${tag[1] ? 'closing ' : ''}${tag[2]}`
  // What stands in quotes is words, and its signs are no signs.
  const quoted: string[] = []
  let said = bare.replace(/\(?(?:\.\.\.|…)\)?/g, ' ').replace(/"([^"]*)"|'([^']*)'/g, (_, one?: string, other?: string) => { quoted.push((one ?? other ?? '').trim().replace(/[:,.;]$/, '') || 'an empty string'); return ` q${quoted.length - 1}q ` })
  for (let i = 0; i < 6 && IN_BRACKETS.test(said); i++) said = said.replace(IN_BRACKETS, (_, name: string, inside: string) => (!inside.trim() ? name : !name || DOES.test(name) ? `${name} ${inside}` : `${name} of ${inside}`) + ' ')
  said = said.replace(/(\w)\[([^[\]]*)\]/g, '$1 at $2 ')
  return SIGNS.reduce((text, [sign, words]) => text.replace(sign, words), said)
    .replace(/[()[\]{};:#\\"'`]/g, ' ').replace(/([a-z])([A-Z])/g, '$1 $2').replace(/\bq(\d+)q\b/g, (_, n) => quoted[Number(n)]!)
    .replace(/[*\n]/g, ' ').replace(/\s+/g, ' ').replace(/\s+,/g, ',').replace(/^[\s,]+|[\s,]+$/g, '')
}

const COMPARED: readonly [RegExp, string][] = [
  [/\\leq?(?![a-zA-Z])|≤/g, ' is at most '], [/\\geq?(?![a-zA-Z])|≥/g, ' is at least '],
  [/\\neq?(?![a-zA-Z])|≠/g, ' is not equal to '], [/\\approx|≈/g, ' is about '], [/\\pm|±/g, ' plus or minus '], [/\\(?:to|rightarrow)(?![a-zA-Z])/g, ' to '],
  [/\\%|%/g, ' percent '], [/\\\$/g, '$'], [/</g, ' is less than '], [/>/g, ' is greater than '], [/−/g, '-'], [/\^\s*\{?\s*\\circ\s*\}?|°/g, ' degrees '],
  [/\\sin(?![a-z])/g, ' sine of '], [/\\cos(?![a-z])/g, ' cosine of '], [/\\tan(?![a-z])/g, ' tangent of '], [/\\log(?![a-z])/g, ' log of '], [/\\pi(?![a-z])|π/g, ' pi '],
]
/** With this many words before it, "equals" comes after a breath. */
const A_GROUP = 6
/** Maths for the ear: a bracket is a breath, a number before one is "times", and a point is its two numbers. */
export function mathsAloud(latex: string): string {
  const chemistry = chemistryAloud(latex)
  if (chemistry) return chemistry
  const bare = latex.replace(/\\(?:left|right|displaystyle)(?![a-zA-Z])/g, '').replace(/\\mark\s*\{([^{}]*)\}/g, '$1').replace(/\\(?:text|mathrm|boldsymbol)\s*\{([^{}]*)\}/g, ' $1 ')
    .replace(/\\[dt]?frac\s*\{\s*(\d+)\s*\}\s*\{\s*(\d+)\s*\}/g, (_, over: string, under: string) => ` ${fraction(over, under)} `).replace(/\\[dt]frac/g, '\\frac')
  const joined = COMPARED.reduce((said, [sign, words]) => said.replace(sign, words), bare)
    .replace(/\b([fgh])\s*\(\s*([a-z\d]|-\d+)\s*\)/g, '$1 of $2 ').replace(/([\da-z)])\s*\((?![^()]*,)/g, (all, left: string, at: number, whole: string) => (/ of$/.test(whole.slice(0, at + 1)) ? all : `${left} times (`)).replace(/\(\s*(-?[\da-z.]+)\s*\)/g, ' $1 ')
  const said = mathsInWords(joined).replace(/the root of/g, 'the square root of').replace(/to the power (?!of)/g, 'to the power of ')
    .replace(/(?:open|close) bracket/g, ',')
    .replace(/(\d)([a-zA-Z])/g, '$1 $2')
    .replace(/\ba\b(?! [a-z]{2,} (?!equals|plus|minus|times|over|squared|cubed))/g, 'A')
    .replace(/\*/g, ' times ').replace(/\//g, ' over ').replace(/\bof ,/g, 'of').replace(/\s+/g, ' ')
  const groups = said.split(/ (?=(?:equals|is at most|is at least|is about|is less than|is greater than) )/)
  return groups.map((group, n) => (n ? (groups[n - 1]!.replace(/^(?:equals|is [a-z]+ [a-z]+) /, '').split(' ').length >= A_GROUP ? ', ' : ' ') : '') + group).join('')
    .replace(/\s+,/g, ',').replace(/,(?:\s*,)+/g, ',').replace(/^[\s,]+|[\s,]+$/g, '').replace(/,(?=\S)/g, ', ')
}
