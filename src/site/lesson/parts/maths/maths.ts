// One line of maths, as it is typed on paper. It is the keypad's entry (packages/course) with the signs working out
// needs besides: equals and its kind, a comma, therefore, and small low letters, as in the slope of AB.
import {
  backspace, betweenRows, end, entryWords, home, isBox, isFn, left, makeFn, makeFraction, makePower, makeRoot, readTyped, right, rowAt, typeChar,
  type Cursor, type FnBox, type Item, type Row, type Typed,
} from '@syntax-platform/course/parts/keypad/entry'

export type { Row, Typed }

/** A small low letter or digit is one item with this in front of it. */
const LOW = '_'
const FNS = ['sin', 'cos', 'tan', 'asin', 'acos', 'atan']
/** More than a line of working needs, and a stop for a stuck key. */
const MOST = 160

/** Signs the typesetter puts room round, so they stand bare. */
const BARE: Record<string, string> = {
  '+': '+', '-': '-', '×': '\\times ', '÷': '\\div ', '±': '\\pm ', '=': '=', '≠': '\\neq ', '<': '<', '>': '>', '≤': '\\leq ', '≥': '\\geq ', '∴': '\\therefore\\; ',
  '⊥': '\\perp ', '∥': '\\parallel ', ',': ',\\,', '(': '(', ')': ')', ' ': '\\;\\,',
}
const NAMED: Record<string, string> = { π: '\\pi ', θ: '\\theta ', '°': '{}^{\\circ}', '△': '\\triangle ', '∠': '\\angle ', '%': '\\%', '!': '!' }
const SAID: Record<string, string> = {
  '=': 'equals', '≠': 'is not', '<': 'is less than', '>': 'is more than', '≤': 'is at most', '≥': 'is at least', '±': 'plus or minus', '∴': 'therefore',
  '⊥': 'is perpendicular to', '∥': 'is parallel to', ',': 'comma', ' ': '', '°': 'degrees', '△': 'triangle', '∠': 'angle', θ: 'theta',
}

/** Whether the line can hold this character. */
export const canHold = (c: string): boolean => /^[0-9a-zA-Z.]$/.test(c) || c in BARE || c in NAMED

const isLow = (item: Item | undefined): item is string => typeof item === 'string' && item.length > 1 && item.startsWith(LOW)
const count = (row: Row): number => row.reduce((n, item) => n + 1 + (isBox(item) ? item.rows.reduce((m, r) => m + count(r), 0) : 0), 0)

/** The words that become a sign as soon as they are typed out. */
const WORDS: [string, (t: Typed) => Typed][] = [
  ['sqrt', makeRoot],
  ['theta', t => typeChar(t, 'θ')],
  ['sin', t => makeFn(t, 'sin')],
  ['cos', t => makeFn(t, 'cos')],
  ['tan', t => makeFn(t, 'tan')],
  ['pi', t => typeChar(t, 'π')],
  ['<=', t => typeChar(t, '≤')],
  ['>=', t => typeChar(t, '≥')],
  ['!=', t => typeChar(t, '≠')],
]

function takeBack(t: Typed, n: number): Typed {
  for (let i = 0; i < n; i++) t = backspace(t)
  return t
}

function withWords(t: Typed): Typed {
  const row = rowAt(t.entry, t.cursor.path)
  for (const [word, make] of WORDS) {
    const from = t.cursor.at - word.length
    if (from >= 0 && [...word].every((c, i) => row[from + i] === c)) return make(takeBack(t, word.length))
  }
  return t
}

/** One key, by its name: a character, a box, or a way to move. `low` writes a small low letter. */
export function pressMaths(t: Typed, key: string, low = false): Typed {
  switch (key) {
    case 'left': return left(t)
    case 'right': return right(t)
    case 'up': case 'down': return betweenRows(t, key)
    case 'home': return home(t)
    case 'end': return end(t)
    case 'delete': return backspace(t)
  }
  if (count(t.entry) >= MOST) return t
  if (key === 'fraction') return makeFraction(t)
  if (key === 'power') return makePower(t)
  if (key === 'squared') return right(typeChar(makePower(t), '2'))
  if (key === 'root') return makeRoot(t)
  if (FNS.includes(key)) return makeFn(t, key as FnBox)
  // Space goes on out of a fraction, a power or a root, but not from within a bracket in it.
  if (key === ' ' && t.cursor.path.length) return isOpen(rowAt(t.entry, t.cursor.path).slice(0, t.cursor.at)) ? t : right(end(t))
  if (!canHold(key)) return t
  if (key === ',' || key === ')') t = outOf(t, key)
  // Signs have their own room round them, so a space typed beside one is not another.
  const before = rowAt(t.entry, t.cursor.path)[t.cursor.at - 1]
  if (key === ' ' && (before === undefined || (typeof before === 'string' && before in BARE && before !== ')'))) return t
  if (key in BARE && key !== ' ' && key !== '(' && before === ' ') t = backspace(t)
  if (low && /^[0-9a-zA-Z]$/.test(key)) return typeChar(t, LOW + key)
  const { path } = t.cursor
  const around = path.length ? rowAt(t.entry, path.slice(0, -2))[path.at(-2)!] : undefined
  if (isFn(around)) {
    const inside = rowAt(t.entry, path)
    // "sin(35)" typed out: the box has brackets of its own.
    if (key === '(' && !inside.length) return t
    if (key === ')' && t.cursor.at === inside.length && inside.filter(c => c === '(').length <= inside.filter(c => c === ')').length) return right(t)
  }
  return withWords(typeChar(t, key))
}

const isOpen = (row: Row) => row.filter(c => c === '(').length > row.filter(c => c === ')').length
/** A comma, and a bracket that closes one outside, are not part of the fraction or the power that they are typed at the end
 *  of: "(a/2, b/2)". */
function outOf(t: Typed, key: string): Typed {
  const { path, at } = t.cursor, here = rowAt(t.entry, path), around = path.slice(0, -2), [k, r] = path.slice(-2) as [number, number]
  if (!path.length || at < here.length || isOpen(here)) return t
  const outside = rowAt(t.entry, around), box = outside[k]
  if (!isBox(box) || isFn(box) || r + 1 < box.rows.length) return t
  const out = { entry: t.entry, cursor: { path: around, at: k + 1 } }
  if (key === ',') return outOf(out, key)
  return isOpen(outside.slice(0, k)) ? out : t
}

/** On to the next empty place: from the top of a fraction to its foot, and then out of it. */
export function onward(t: Typed): Typed {
  const { path } = t.cursor
  if (!path.length) return t
  const around = path.slice(0, -2), [k, r] = path.slice(-2) as [number, number]
  const under = [...around, k, r + 1], box = rowAt(t.entry, around)[k]
  return isBox(box) && r + 1 < box.rows.length
    ? { entry: t.entry, cursor: { path: under, at: rowAt(t.entry, under).length } }
    : { entry: t.entry, cursor: { path: around, at: k + 1 } }
}

/** Words copied from somewhere else, read as maths where they are maths. What cannot be read is left out. */
export function pasteMaths(t: Typed, text: string): Typed {
  const put = (items: Row) => items.reduce<Typed>((now, item) => {
    if (typeof item === 'string') return canHold(item) ? typeChar(now, item) : now
    const row = rowAt(now.entry, now.cursor.path)
    const { path, at } = now.cursor
    return { entry: replaceRow(now.entry, path, [...row.slice(0, at), item, ...row.slice(at)]), cursor: { path, at: at + 1 } }
  }, t)
  const line = text.split(/\r?\n/).find(part => part.trim())?.trim().slice(0, MOST) ?? ''
  // One stray character must not cost the fraction beside it.
  const items = [...line.replace(/\u2212/g, '-')].filter(c => canHold(c) || '/^*:{}\\'.includes(c)).join('').replace(/<=/g, '≤').replace(/>=/g, '≥').replace(/!=/g, '≠').split(/([=≠<>≤≥±∴⊥∥,°△∠])/).flatMap((part): Row => {
    if (part in BARE || part in NAMED) return [part]
    try {
      return readTyped(part)
    } catch {
      return [...part].filter(c => c !== ' ' && canHold(c))
    }
  })
  return count(t.entry) + count(items) > MOST ? t : put(items)
}

function replaceRow(entry: Row, path: readonly number[], row: Row): Row {
  if (!path.length) return row
  const [i, r, ...rest] = path as [number, number, ...number[]]
  return entry.map((item, k) => (k === i && isBox(item) ? { ...item, rows: item.rows.map((old, j) => (j === r ? replaceRow(old, rest, row) : old)) } : item))
}

/** The line as LaTeX. With `cursor` each thing in it also carries its place, so that a press can find it. */
export function mathsLatex(row: Row, cursor: Cursor | null = null, low = false, path: number[] = []): string {
  const here = cursor && cursor.path.length === path.length && cursor.path.every((v, k) => v === path[k]) ? cursor.at : -1
  const caret = `\\htmlClass{sx-caret${low ? ' is-low' : ''}}{\\vphantom{8}}`
  const place = (k: number, piece: string) => `\\htmlData{place=${[...path, k].join('.')}}{${piece}}`
  let out = ''
  row.forEach((item, k) => {
    const before = row[k - 1]
    if (isLow(item)) {
      // A run of low letters is one, or the second would hang under the first.
      if (!isLow(before)) out += `${k === 0 || (typeof before === 'string' && before in BARE) ? '{}' : ''}${k === here && !low ? caret : ''}_{${k === here && low ? caret : ''}`
      else if (k === here) out += caret
      out += place(k, item.slice(LOW.length))
      if (!isLow(row[k + 1])) out += `${low && here === k + 1 ? caret : ''}}`
      return
    }
    if (k === here && !(low && isLow(before))) out += caret
    if (!isBox(item)) {
      out += BARE[item] ?? place(k, NAMED[item] ?? item)
      return
    }
    const inner = item.rows.map((r, j) => {
      const body = mathsLatex(r, cursor, low, [...path, k, j])
      return r.length ? body : `\\htmlClass{sx-hole}{\\htmlData{row=${[...path, k, j].join('.')}}{${body}\\phantom{0}}}`
    })
    if (item.box === 'power') out += `${before === undefined || (typeof before === 'string' && before in BARE && before !== ')') || (isBox(before) && before.box === 'power') ? '{}' : ''}^{${place(k, inner[0]!)}}`
    else if (isFn(item)) out += place(k, `\\${item.box.replace(/^a/, '')}${item.box.startsWith('a') ? '^{-1}' : ''}(${inner[0]})`)
    else out += place(k, item.box === 'fraction' ? `\\dfrac{${inner[0]}}{${inner[1]}}` : `\\sqrt{${inner[0]}}`)
  })
  if (here === row.length && !(low && isLow(row.at(-1)))) out += caret
  return out
}

/** The line read out. */
export function mathsWords(row: Row): string {
  const said = (items: Row): Row => items.map(item => (isBox(item) ? { ...item, rows: item.rows.map(said) } : isLow(item) ? `sub ${item.slice(LOW.length)}` : SAID[item] ?? item))
  return entryWords(said(row)).replace(/\s+/g, ' ').trim()
}
