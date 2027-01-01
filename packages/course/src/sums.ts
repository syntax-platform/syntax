// Sums that stand on a page, worked out again. Only what is certainly a sum is read: anything with a letter, a power, a
// clock or a remainder in it is left alone, because a true page that is refused costs more than a false one missed.

type Token = { is: 'number'; value: number; places: number; percent: boolean } | { is: 'op'; op: string } | { is: 'open' } | { is: 'close' } | { is: 'equals'; word: boolean } | { is: 'stop'; bad: boolean }

const plain = (text: string) => text
  .replace(/```[\s\S]*?```/g, ' ; ')
  .replace(/\\(?:times|cdot)(?![a-z])/gi, ' × ').replace(/\\div(?![a-z])/gi, ' ÷ ').replace(/\\d?frac\{(\d+)\}\{(\d+)\}/g, '($1/$2)').replace(/\\([%$£€])/g, '$1')
  .replace(/(\d)(?:\{,\}|,)(?=\d{3}(?!\d))/g, '$1')
  .replace(/(?<=\S)\*\*|\*\*(?=\S)/g, '').replace(/[`£€$]/g, '')
  .replace(/(?<=[\d)%]) +(?:times|multiplied by) +(?=[\d(])/gi, ' × ').replace(/(?<=[\d)%]) +plus +(?=[\d(])/gi, ' + ')
  .replace(/(?<=[\d)%]) +minus +(?=[\d(])/gi, ' - ').replace(/(?<=[\d)%]) +divided by +(\d+)\/(\d+)/gi, ' ÷ ($1/$2)').replace(/(?<=[\d)%]) +divided by +(?=[\d(])/gi, ' ÷ ')
  .replace(/(?<=\d%) of (?=\d)/gi, ' × ').replace(/\bhalf of (?=\d)/gi, ' 0.5 × ')
  .replace(/(?<=[\d)%]) +(?:is|equals|gives|makes) +(?=[\d(-])/gi, ' ⩵ ')

function tokens(text: string): Token[] {
  const found: Token[] = []
  const reader = /(\d+(?:\.\d+)?)(%| ?p\b(?! ?[=+]))?|(==|!=|=>|<=|>=|\+=|-=|\*=|\/\/|[≠<>≈≥≤^²³√_[\]{}'"“”\\|~&]|:(?=\d))|([+*/×✕·÷−]|-|–| x (?=\d))|(\()|(\))|([=⩵])|([\p{L}]+)|(\s+)|([\s\S])/giu
  let spaced = true
  for (const [all, number, unit, bad, op, open, close, equals, word, space] of text.matchAll(reader)) {
    if (space) { spaced = true; continue }
    const before = found.at(-1)
    if (number) {
      // "3x", "x2" and "1st" are not numbers in a sum.
      if (before?.is === 'stop' && !spaced && !/^\d/.test(all[0]!)) found.push({ is: 'stop', bad: true })
      if (before?.is === 'number') found.push({ is: 'stop', bad: true })
      found.push({ is: 'number', value: Number(number), places: /\.(\d+)/.exec(number)?.[1]!.length ?? 0, percent: unit === '%' })
    } else if (op) {
      const sign = op.trim()
      if (sign === '–' && !spaced) found.push({ is: 'stop', bad: true })
      else found.push({ is: 'op', op: /[×✕·x*]/i.test(sign) ? '*' : sign === '÷' || sign === '/' ? '/' : sign === '+' ? '+' : '-' })
    } else if (open) found.push(...(!spaced && before?.is === 'stop' ? [{ is: 'stop', bad: true } as const] : []), { is: 'open' })
    else if (close) found.push({ is: 'close' })
    else if (equals) found.push({ is: 'equals', word: equals === '⩵' })
    else found.push({ is: 'stop', bad: !!bad || (!!word && !spaced && before?.is !== 'stop') || (!!word && word.length === 1 && !/^[aI]$/.test(word)) })
    spaced = false
  }
  return found
}

interface Side { value: number; exact: boolean; places: number | null; percent: boolean; text: Token[]; ops: number }
function work(side: Token[]): Side | null {
  let at = 0
  let exact = true
  let ops = 0
  const percents = side.filter(token => token.is === 'number' && token.percent).length
  const numbers = side.filter(token => token.is === 'number').length
  const value = (): number => {
    const token = side[at++]
    if (token?.is === 'number') { if (token.places || token.percent) exact = false; return token.percent ? token.value / 100 : token.value }
    if (token?.is === 'op' && token.op === '-') return -value()
    if (token?.is === 'open') { const inside = sum(); if (side[at++]?.is !== 'close') throw 0; return inside }
    throw 0
  }
  const product = (): number => {
    let total = value()
    for (;;) {
      const next = side[at]
      if (next?.is === 'op' && (next.op === '*' || next.op === '/')) { at++; ops++; const by = value(); if (next.op === '/') { exact = false; if (!by) throw 0 } total = next.op === '*' ? total * by : total / by }
      else return total
    }
  }
  const sum = (): number => {
    let total = product()
    for (;;) {
      const next = side[at]
      if (next?.is === 'op' && (next.op === '+' || next.op === '-')) {
        // "100 + 10%" means one thing on a calculator and another in class.
        if (percents && percents < numbers) throw 0
        at++; ops++; const by = product(); total = next.op === '+' ? total + by : total - by
      } else return total
    }
  }
  try {
    const total = sum()
    const only = side.length === 1 && side[0]!.is === 'number' ? side[0] as Extract<Token, { is: 'number' }> : null
    return at === side.length ? { value: total, exact, places: only ? only.places + (only.percent ? 2 : 0) : null, percent: percents > 0, text: side, ops } : null
  } catch { return null }
}

/** Two sides that may be equal: rounded, cut off, or a share written as a percentage, all count. */
function mayEqual(a: Side, b: Side): boolean {
  const near = (x: number, y: number) => {
    const loose = a.exact && b.exact ? 0 : Math.max(...[a, b].map(side => (side.places === null ? 0 : 10 ** -side.places)))
    return Math.abs(x - y) <= loose + 1e-9 * Math.max(1, Math.abs(x), Math.abs(y))
  }
  return near(a.value, b.value) || ((a.percent || b.percent) && (near(a.value * 100, b.value) || near(a.value, b.value * 100)))
}

/** Words after a sum that finish the number: "7 remainder 1", "2 thousand", "1 more than 4", "3 o'clock". */
const GOES_ON = /^[\s.]*(?:remainder|r|rem|and|with|dozen|hundred|thousand|million|billion|more|less|fewer|times|of|away|too|above|below|short|hours?|minutes?|o'clock|am|pm|mod|out|to|or|per|point|squared|cubed)\b/i
/** Sums said to be wrong, or done round a clock. */
const NOT_SAID = /\b(?:not|never|wrong|wrongly|mistake|instead|thinks?|says?|said|writes?|wrote|claims?|would|if|mod|modulo|clock|binary|remainder|wraps?|about|roughly|around|nearly|almost)\b|n't\b|n’t\b/i

const written = (side: Token[]) => side.map(token => (token.is === 'number' ? `${Number(token.value.toFixed(6))}${token.percent ? '%' : ''}` : token.is === 'op' ? ` ${{ '*': '×', '/': '÷' }[token.op] ?? token.op} ` : token.is === 'open' ? '(' : token.is === 'close' ? ')' : '')).join('').trim()

type Falsehood = { sum: string; is: string }
/** "9,7 × 2 = 19,4" and "1.020 + 20 = 1.040", as most of Europe and South America write numbers. */
const COMMA_FIRST = /\d(?:\{,\}|,)\d{1,2}(?![\d,])/
const withPoints = (text: string) => text.replaceAll('{,}', ',').replace(/(\d)\.(?=\d{3}(?!\d))/g, '$1').replace(/(?<![\d,])(\d+),(\d+)(?![\d,])/g, '$1.$2')

/** The first sum in the text that is certainly false, or null. One that is true either way of writing numbers is true. */
export function falseSum(text: string): Falsehood | null {
  const found = falseAsWritten(text)
  const other = found && /\d(?:\{,\}|[.,])\d/.test(text) ? falseAsWritten(withPoints(text)) : found
  return other && (COMMA_FIRST.test(text) ? other : found)
}
function falseAsWritten(text: string): Falsehood | null {
  for (const sentence of plain(text).split(/(?<=[^\d\s][.!?;])\s+|(?<=\d[.!?;])\s+(?=[\p{Lu}(\d])|\n+|[;,]\s|\s[—|]\s|→|⇒|\s\/\/\s/u)) {
    if (!/[=⩵]/.test(sentence) || NOT_SAID.test(sentence)) continue
    const all = tokens(sentence)
    let run: Token[] = []
    const runs: Token[][] = []
    for (const token of [...all, { is: 'stop', bad: false } as const]) {
      if (token.is !== 'stop') { run.push(token); continue }
      // A strange sign on either side means that this is only part of something else.
      if (!token.bad) runs.push(run)
      run = token.bad ? [{ is: 'stop', bad: true }] : []
    }
    for (const one of runs) {
      if (one.some(token => token.is === 'stop')) continue
      const sides: Token[][] = [[]]
      for (const token of one) if (token.is === 'equals') sides.push([]); else sides.at(-1)!.push(token)
      if (sides.length < 2) continue
      const first = sides[0]![0]
      // "x + 1 = 7" with a word before it: the start is missing.
      if (first?.is === 'op' && (first.op !== '-' || all.indexOf(first) > 0)) continue
      const last = sides.at(-1)!.at(-1)
      if (!last || last.is === 'op') continue
      const worked = sides.map(work)
      const signs = one.filter(token => token.is === 'equals')
      for (let i = 1; i < worked.length; i++) {
        const [a, b] = [worked[i - 1], worked[i]]
        // "A chance of 4 is 1/6" names the 4. Only after a sum is "is" an equals sign.
        if (!a || !b || !(a.ops + b.ops) || (signs[i - 1]!.word && !a.ops) || mayEqual(a, b)) continue
        const end = i === worked.length - 1 ? sentence.slice(Math.max(sentence.lastIndexOf('='), sentence.lastIndexOf('⩵')) + 1).replace(/^[\s\d.%()+*/×÷−-]+p?/, ' ') : ''
        if (GOES_ON.test(end)) continue
        return { sum: `${written(a.text)} = ${written(b.text)}`, is: written([{ is: 'number', value: a.ops ? a.value : b.value, places: 0, percent: false }]) }
      }
    }
  }
  return null
}

const numbersIn = (text: string) => [...plain(text).matchAll(/(?<![\p{L}\d.])(\d+)\/(\d+)(?!\d|\.\d)|(?<![\p{L}\d./])(\d+(?:\.\d+)?)(?![\p{L}\d])/gu)].map(([, top, bottom, number]) => (top ? Number(top) / Number(bottom) : Number(number))).filter(Number.isFinite)
const valueOf = (entry: string) => { const side = work(tokens(plain(entry)).filter(token => token.is !== 'stop')); return side && !/[\p{L}^√]/u.test(plain(entry)) ? side.value : null }

const SAYS: Record<string, RegExp> = {
  adds: /^(?:that|this|you|it)(?: just| only)? (?:adds?|added)\b/i, multiplies: /^(?:that|this|you|it)(?: just| only)? (?:multipl(?:y|ies|ied))\b/i,
  subtracts: /^(?:that|this|you|it)(?: just| only)? (?:subtracts?|subtracted)\b/i, divides: /^(?:that|this|you|it)(?: just| only)? (?:divides?|divided)\b/i,
}
const DOES: Record<string, (a: number, b: number) => number> = { adds: (a, b) => a + b, multiplies: (a, b) => a * b, subtracts: (a, b) => a - b, divides: (a, b) => a / b }
const NOUN: Record<string, string> = { adds: 'Adding', multiplies: 'Multiplying', subtracts: 'Subtracting', divides: 'Dividing' }
const SIGN: Record<string, string> = { adds: '+', multiplies: '×', subtracts: '-', divides: '÷' }

/** A rounded entry stands for the whole number of places it leaves out: 0.33 for 4 ÷ 12. */
const lastPlace = (entry: string) => { const places = /\.(\d+)$/.exec(entry.trim())?.[1]?.length; return places ? 10 ** -places : 0 }

const TAKES_OFF = /^(?:that|this|you|it)(?: just| only)? (?:takes?|took)(?: just| only)? (?:(?:off|away) (\d+(?:\.\d+)?)(%?)|(\d+(?:\.\d+)?)(%?) (?:off|away))(?! (?:both|each|every|twice)\b)/i
/** "That takes 5 off", said of the 95 that is 120 with 25 taken off. Only when another number on the page is what was taken. */
function tookOff(wrong: number, say: string, seen: readonly number[], ways: ReadonlySet<number>): string | null {
  const [, after, afterSign, before, beforeSign] = TAKES_OFF.exec(plain(say).trim()) ?? []
  const said = Number(after ?? before)
  if (!Number.isFinite(said)) return null
  const near = (a: number) => Math.abs(a - wrong) < 0.006
  const left = (from: number, off: number, share: boolean) => (share ? from * (1 - off / 100) : from - off)
  if ([...ways].some(from => near(left(from, said, !!(afterSign || beforeSign))))) return null
  for (const from of seen) for (const off of seen) if (from !== off && off !== said && near(left(from, off, false))) return `${from} with ${said}${afterSign || beforeSign || ''} off is not that. It is ${from} - ${off}.`
  return null
}

/** A reply that says a wrong answer comes from one kind of sum, when it comes from another. `shown`: what the page says. */
export function wrongReply(entry: string, say: string, shown: string): string | null {
  const wrong = valueOf(entry)
  if (wrong === null) return null
  const same = (a: number, b = wrong) => Math.abs(a - b) <= 1e-6 * Math.max(1, Math.abs(b))
  // "That is 3% + 5%", said of 3.
  const named = /^(?:that|this|it)(?:'s| is| looks like| would be)(?: just| only)? ([^.;,!?—a-z]*\d[^;,!?—a-z]*?)(?:[.;,!?](?:\s|$)|\s[—–]\s|$)/i.exec(plain(say))
  const own = named && work(tokens(named[1]!).filter(token => token.is !== 'stop'))
  if (own?.ops && !/[=]/.test(named![1]!) && !same(own.value) && !same(own.value * 100) && Math.abs(own.value - wrong) > Math.max(0.01 * Math.abs(wrong), lastPlace(entry))) return `${written(own.text)} is ${own.percent ? `${Number((own.value * 100).toFixed(4))}%` : Number(own.value.toFixed(4))}.`
  const says = Object.keys(SAYS).find(kind => SAYS[kind]!.test(say.trim()))
  const all = numbersIn(shown)
  const seen = [...new Set(all)]
  if (seen.length < 2 || seen.length > 6) return null
  const ways = new Set(seen)
  for (let step = 0; step < 2; step++) for (const a of [...ways]) for (const b of seen) for (const each of Object.values(DOES)) if (ways.size < 4000) ways.add(each(a, b))
  if (!says) return tookOff(wrong, say, seen, ways)
  const makes = (kind: string) => {
    for (const a of seen) for (const b of seen) if ((a !== b || all.filter(one => one === a).length > 1) && same(DOES[kind]!(a, b))) return [a, b]
    return null
  }
  // "You added the three rises", and "you added the percentages to 100", where the 100 is only a % sign on the page.
  const together = /%/.test(shown) && !seen.includes(100) ? [...seen, 100] : seen
  const whole = (says === 'adds' || says === 'multiplies') && together.reduce<{ made: number; of: number }[]>((sets, number) => [...sets, ...sets.map(({ made, of }) => ({ made: of ? DOES[says]!(made, number) : number, of: of + 1 }))], [{ made: 0, of: 0 }]).some(({ made, of }) => of > 1 && same(made))
  // "You added 8 dollars" to the 50, where the page never says 8.
  const withItsOwn = numbersIn(say).some(number => !seen.includes(number) && seen.some(one => same(DOES[says]!(one, number))))
  if (whole || withItsOwn || makes(says) || (says !== 'multiplies' && [...ways].some(a => seen.some(b => same(DOES[says]!(a, b)))) && !Object.keys(DOES).some(kind => kind !== says && makes(kind)))) return null
  const real = Object.keys(DOES).find(kind => kind !== says && makes(kind))
  if (!real) return null
  const [a, b] = makes(real)!
  const from = [a!, b!].every(Number.isInteger) ? ` It is ${a} ${SIGN[real]} ${b}.` : ''
  return `${NOUN[says]} numbers from this page does not give that.${from}`
}
