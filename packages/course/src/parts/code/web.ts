// Reads a small web page the way a beginner's lesson needs it read: what is on it, how it looks, and the first
// mistake in it, with its line. A browser hides mistakes by guessing; this says them. The same reading checks the
// author's page and the learner's, so there is one answer to "is it right".
import type { CodeTest, RawRun, RawTest, Stopped } from './run.js'

interface Tag { tag: string; attrs: Map<string, string>; inside: (Tag | string)[]; up: Tag | null; line: number }
interface Rule { selectors: Step[][]; style: Map<string, string> }
interface Step { tag: string; id: string; classes: string[]; attrs: [string, string | null][]; child: boolean }
export interface WebPage { all: Tag[]; title: string; rules: Rule[]; stopped: Stopped | null }

const VOID = new Set('area base br col embed hr img input link meta source track wbr'.split(' '))
const RAW = new Set(['style', 'script', 'title', 'textarea'])
const BLOCKS = new Set('address article aside blockquote div dl fieldset footer form h1 h2 h3 h4 h5 h6 header hr main nav ol p pre section table ul'.split(' '))
const TAGS = new Set([...VOID, ...RAW, ...BLOCKS, ...'a abbr audio b bdi bdo body button canvas caption cite code colgroup data datalist dd del details dfn dialog dt em figcaption figure head hgroup html i iframe ins kbd label legend li map mark menu meter noscript object optgroup option output picture progress q rp rt ruby s samp search select slot small span strong sub summary sup svg tbody td template tfoot th thead time tr u var video'.split(' ')])
const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', copy: '©', eacute: 'é', euro: '€', pound: '£', hearts: '♥' }
const INHERITED = /^(?:color|font(?:-.+)?|line-height|text-align|letter-spacing|list-style(?:-.+)?|visibility)$/

const mistake = (message: string, line: number): Stopped => ({ name: 'Page', message, line })
const spaced = (text: string) => text.replace(/\s+/g, ' ').trim()
const readable = (text: string) => text.replace(/&(?:#(\d+)|#x([\da-f]+)|(\w+));/gi, (all, tens, hex, name) =>
  tens || hex ? String.fromCodePoint(Math.min(parseInt(tens ?? hex, tens ? 10 : 16), 0x10ffff)) : ENTITIES[name as string] ?? all)

/** Everything a person reads inside a tag. */
const wordsIn = (tag: Tag): string => spaced(tag.inside.map(part => (typeof part === 'string' ? part : wordsIn(part))).join(''))

export function readPage(source: string): WebPage {
  const top: Tag = { tag: '', attrs: new Map(), inside: [], up: null, line: 1 }
  const all: Tag[] = []
  const rules: Rule[] = []
  let stopped: Stopped | null = null
  const wrong = (message: string, line: number) => { stopped ??= mistake(message, line) }
  let open = top
  let at = 0
  let line = 1
  const go = (to: number) => {
    for (; at < to; at++) if (source[at] === '\n') line++
  }
  const close = (name: string) => {
    if (VOID.has(name)) return wrong(`\`<${name}>\` stands alone. Take out \`</${name}>\`.`, line)
    let holder: Tag | null = open
    while (holder && holder.tag !== name) holder = holder.up
    if (!holder || holder === top) {
      return wrong(open !== top && open.line === line
        ? `Line ${line} opens \`<${open.tag}>\` and closes \`</${name}>\`. The two must match.`
        : `Line ${line} has \`</${name}>\`, and no \`<${name}>\` was opened before it.`, line)
    }
    if (holder !== open) {
      const twice = open.tag === open.up?.tag && !wordsIn(open)
      wrong(twice ? `Line ${open.line} opens \`<${open.tag}>\` a second time. A closing tag has a slash: \`</${open.tag}>\`.`
        : `The \`<${open.tag}>\` on line ${open.line} is not closed before \`</${name}>\`. Write \`</${open.tag}>\` first.`, open.line)
    }
    open = holder.up!
  }
  while (at < source.length) {
    const next = source.indexOf('<', at)
    const text = source.slice(at, next < 0 ? source.length : next)
    if (text) open.inside.push(readable(text))
    if (next < 0) break
    go(next)
    if (source.startsWith('<!--', at)) {
      const end = source.indexOf('-->', at + 4)
      if (end < 0) { wrong(`The comment on line ${line} is never closed. End it with \`-->\`.`, line); break }
      go(end + 3)
      continue
    }
    const name = /^<\/?([a-z][\w-]*)/i.exec(source.slice(at, at + 40))
    if (source.startsWith('<!', at)) {
      const end = source.indexOf('>', at)
      if (end < 0) { wrong(`Line ${line} has a tag with no \`>\` at its end.`, line); break }
      go(end + 1)
      continue
    }
    if (!name) {
      if (/^<(?:\s+\/?[a-z]|\/?\s*>)/i.test(source.slice(at, at + 12))) wrong(`Line ${line} has a \`<\` with no tag name right after it.`, line)
      open.inside.push('<')
      go(at + 1)
      continue
    }
    const tag = name[1]!.toLowerCase()
    const began = line
    const closing = source[at + 1] === '/'
    const attrs = new Map<string, string>()
    let to = at + name[0].length
    let ended = false
    while (to < source.length) {
      const part = /^(?:\s+|\/(?=\s*>))/.exec(source.slice(to, to + 200))
      if (part) { to += part[0].length; continue }
      if (source[to] === '>') { ended = true; to++; break }
      if (source[to] === '<') break
      const attr = /^([^\s"'<>/=]+)(?:\s*=\s*(?:"([^"<>]*)"|'([^'<>]*)'|(?!["'])([^\s<>]+)))?/.exec(source.slice(to))
      if (!attr) { to = -1; break }
      attrs.set(attr[1]!.toLowerCase(), readable(attr[2] ?? attr[3] ?? attr[4] ?? ''))
      to += attr[0].length
      if (/^\s*=/.test(source.slice(to, to + 20))) { to = -1; break }
    }
    if (to < 0) { wrong(`The \`<${tag}>\` on line ${began} has a quote that is missing. Put one on each side of the value: \`name="value"\`.`, began); break }
    if (!ended) wrong(`\`${name[0]}\` on line ${began} has no \`>\` at its end.`, began)
    if (!TAGS.has(tag) && !tag.includes('-')) wrong(`HTML has no \`<${tag}>\` tag. Check its spelling on line ${began}.`, began)
    go(to)
    if (closing) { close(tag); continue }
    const made: Tag = { tag, attrs, inside: [], up: open, line: began }
    if (open.tag === 'p' && BLOCKS.has(tag) && (tag !== 'p' || wordsIn(open))) {
      wrong(tag === 'p' ? `The \`<p>\` on line ${open.line} is still open at line ${began}. End it with \`</p>\`, with its slash.` : `A \`<p>\` cannot hold \`<${tag}>\`. Close it with \`</p>\` first.`, began)
    }
    open.inside.push(made)
    all.push(made)
    if (VOID.has(tag)) continue
    if (RAW.has(tag)) {
      const end = source.slice(at).search(new RegExp(`</${tag}\\s*>`, 'i'))
      const raw = end < 0 ? source.slice(at) : source.slice(at, at + end)
      if (tag === 'style') readRules(raw, line, rules, wrong)
      if (tag === 'title' || tag === 'textarea') made.inside.push(readable(raw))
      if (end < 0) { wrong(`The \`<${tag}>\` on line ${began} is never closed. End it with \`</${tag}>\`.`, began); break }
      go(at + end)
      go(source.indexOf('>', at) + 1)
      continue
    }
    open = made
  }
  if (open !== top) {
    const slashless = open.tag === open.up?.tag && !wordsIn(open)
    wrong(slashless ? `Line ${open.line} opens \`<${open.tag}>\` a second time. A closing tag has a slash: \`</${open.tag}>\`.`
      : `The \`<${open.tag}>\` on line ${open.line} is never closed. End it with \`</${open.tag}>\`.`, open.line)
  }
  return { all, rules, stopped, title: all.filter(({ tag }) => tag === 'title').map(wordsIn)[0] ?? '' }
}

const tidy = (value: string) => {
  const plain = spaced(value.toLowerCase()).replace(/\s*,\s*/g, ', ').replace(/\s*!important$/, '').replace(/["']/g, '')
  return plain.replace(/#([\da-f])([\da-f])([\da-f])(?![\da-f])/g, '#$1$1$2$2$3$3').replace(/(^|[^\d.])0(?:px|em|rem|%)(?!\w)/g, '$10')
}

/** `color: red; margin: 4px`, with the first thing wrong in it. */
function readStyle(text: string, line: number, wrong: (message: string, line: number) => void): Map<string, string> {
  const style = new Map<string, string>()
  let at = line
  for (const piece of text.split(';')) {
    const lead = piece.length - piece.trimStart().length
    const here = at + piece.slice(0, lead).split('\n').length - 1
    at += piece.split('\n').length - 1
    const said = piece.trim()
    if (!said) continue
    const [, name, value = ''] = /^([\w-]+)\s*:([^]*)$/.exec(said) ?? []
    if (!name) { wrong(`Line ${here} needs a colon between the property and its value: \`color: red;\`.`, here); continue }
    if (/\n\s*[\w-]+\s*:/.test(value)) wrong(`Line ${here} needs a semicolon \`;\` at its end.`, here)
    if (name.toLowerCase().includes('colour')) wrong(`CSS spells it \`${name.toLowerCase().replace('colour', 'color')}\`, without the u. Look at line ${here}.`, here)
    if (!value.trim()) wrong(`\`${name}\` on line ${here} has no value yet.`, here)
    style.set(name.toLowerCase(), tidy(value))
  }
  return style
}

function readRules(raw: string, line: number, rules: Rule[], wrong: (message: string, line: number) => void) {
  const css = raw.replace(/\/\*[^]*?(?:\*\/|$)/g, all => all.replace(/[^\n]/g, ' '))
  let at = 0
  const lineAt = (place: number) => line + css.slice(0, place).split('\n').length - 1
  while (css.slice(at).trim()) {
    at += css.slice(at).length - css.slice(at).trimStart().length
    const brace = css.indexOf('{', at)
    if (css[at] === '}') return wrong(`Line ${lineAt(at)} has a \`}\` too many.`, lineAt(at))
    if (brace < 0) return wrong(`Line ${lineAt(at)} needs a \`{\` after the name of what it is about.`, lineAt(at))
    const name = css.slice(at, brace).trim()
    let end = brace + 1
    for (let deep = 1; end < css.length; end++) {
      if (css[end] === '{') {
        if (!name.startsWith('@')) break
        deep++
      } else if (css[end] === '}' && --deep === 0) break
    }
    if (css[end] !== '}') return wrong(`The \`{\` on line ${lineAt(brace)} is never closed. End it with \`}\`.`, lineAt(brace))
    // What only holds sometimes, such as on a phone or under a pointer, is not how the page looks now.
    if (!name.startsWith('@')) {
      rules.push({ selectors: groups(name), style: readStyle(css.slice(brace + 1, end), lineAt(brace + 1), wrong) })
    }
    at = end + 1
  }
}

const groups = (name: string) => name.split(',').flatMap(one => {
  const steps = readSelector(one.trim())
  return steps ? [steps] : []
})

/** `ul > li.new` in steps, or null for one that says more than this reads. */
export function readSelector(text: string): Step[] | null {
  const steps: Step[] = []
  let child = false
  for (const part of text.replace(/\s*>\s*/g, ' > ').split(/\s+/)) {
    if (part === '>') { child = true; continue }
    const whole = /^(\*|[a-z][\w-]*)?((?:[.#][\w-]+|\[[\w-]+(?:="?[^\]"]*"?)?\])*)$/i.exec(part)
    if (!whole || !part) return null
    const step: Step = { tag: (whole[1] ?? '*').toLowerCase(), id: '', classes: [], attrs: [], child }
    for (const [, sign, name, attr, value] of whole[2]!.matchAll(/([.#])([\w-]+)|\[([\w-]+)(?:="?([^\]"]*)"?)?\]/g)) {
      if (sign === '#') step.id = name!
      else if (sign) step.classes.push(name!)
      else step.attrs.push([attr!.toLowerCase(), value ?? null])
    }
    steps.push(step)
    child = false
  }
  return steps.length && !child ? steps : null
}

const fits = (tag: Tag, step: Step) => (step.tag === '*' || step.tag === tag.tag) && (!step.id || tag.attrs.get('id') === step.id)
  && step.classes.every(name => (tag.attrs.get('class') ?? '').split(/\s+/).includes(name))
  && step.attrs.every(([name, value]) => tag.attrs.has(name) && (value === null || tag.attrs.get(name) === value))

function matches(tag: Tag, steps: Step[], from = steps.length - 1): boolean {
  if (!fits(tag, steps[from]!)) return false
  if (from === 0) return true
  for (let up = tag.up; up?.tag; up = up.up) {
    if (matches(up, steps, from - 1)) return true
    if (steps[from]!.child) return false
  }
  return false
}

const weight = (steps: Step[]) => steps.reduce((sum, { id, classes, attrs, tag }) => sum + (id ? 10000 : 0) + (classes.length + attrs.length) * 100 + (tag === '*' ? 0 : 1), 0)
const SAME: Record<string, string> = { background: 'background-color', 'background-color': 'background' }

/** What a property comes to on one tag: the strongest rule that names it, the last of equals, or what it takes from around it. */
function styleOf(page: WebPage, tag: Tag, name: string): string | undefined {
  const own = readStyle(tag.attrs.get('style') ?? '', 0, () => undefined)
  const from = (style: Map<string, string>) => style.get(name) ?? (SAME[name] && !style.get(SAME[name])?.includes(' ') ? style.get(SAME[name]) : undefined)
  let found = from(own)
  if (found !== undefined) return found
  let best = -1
  for (const { selectors, style } of page.rules) {
    const value = from(style)
    if (value === undefined) continue
    const strength = Math.max(-1, ...selectors.filter(steps => matches(tag, steps)).map(weight))
    if (strength >= 0 && strength >= best) [best, found] = [strength, value]
  }
  return found ?? (INHERITED.test(name) && tag.up?.tag ? styleOf(page, tag.up, name) : undefined)
}

const tick = (text: string) => `\`${text}\``
/** `ul li` the way it is said: `li` inside `ul`. */
const named = (find: string) => {
  const parts = find.trim().split(/\s*>\s*|\s+/)
  return parts.reverse().map(tick).join(' inside ')
}

/** What a test wants, in words, for a list of what the page needs. */
export function wantedOnPage({ find = '', count, text, has, style }: CodeTest): string {
  const wants = [
    ...(text === undefined ? [] : [`says ${tick(text)}`]),
    ...Object.entries(has ?? {}).map(([name, value]) => `has ${tick(value ? `${name}="${value}"` : name)}`),
    ...Object.entries(style ?? {}).map(([name, value]) => `has ${tick(`${name}: ${value}`)}`),
  ]
  const many = count === undefined ? '' : count === 0 ? `There is no ${named(find)}` : `There ${count === 1 ? 'is 1' : `are ${count}`} ${named(find)}`
  if (many) return wants.length ? `${many}, and one ${wants.join(' and ')}` : many
  return wants.length ? `The ${named(find)} ${wants.join(' and ')}` : `There is a ${named(find)}`
}

function tryTest(page: WebPage, test: CodeTest): string | null {
  const steps = groups(test.find ?? '')
  const found = page.all.filter(tag => steps.some(one => matches(tag, one)))
  const it = named(test.find ?? '')
  if (test.count === 0) return found.length ? `There ${found.length === 1 ? 'is still a' : `are still ${found.length}`} ${it}.` : null
  if (!found.length) return `There is no ${it} yet.`
  if (test.count !== undefined && found.length !== test.count) return `There ${found.length === 1 ? 'is 1' : `are ${found.length}`} ${it}, and there should be ${test.count}.`
  let nearest = { passed: -1, said: '' }
  for (const tag of found) {
    let passed = 0
    let said: string | null = null
    const ask = (right: boolean, words: () => string) => {
      if (right) passed++
      else said ??= words()
    }
    if (test.text !== undefined) {
      const words = wordsIn(tag)
      const wanted = spaced(test.text)
      ask(words === wanted, () => (!words ? `The ${it} is empty. It should say ${tick(wanted)}.`
        : words.toLowerCase().replace(/\s/g, '') === wanted.toLowerCase().replace(/\s/g, '') ? `Almost. Check the spaces and the capital letters in the ${it}.`
        : `The ${it} says ${tick(words.length > 60 ? `${words.slice(0, 60)}…` : words)}. It should say ${tick(wanted)}.`))
    }
    for (const [name, wanted] of Object.entries(test.has ?? {})) {
      const value = tag.attrs.get(name.toLowerCase())
      ask(value === wanted, () => (value === undefined ? `The ${it} needs ${tick(wanted ? `${name}="${wanted}"` : name)}.` : `The ${tick(name)} of the ${it} is ${tick(value || '""')}. It should be ${tick(wanted)}.`))
    }
    for (const [name, wanted] of Object.entries(test.style ?? {})) {
      const value = styleOf(page, tag, name.toLowerCase())
      ask(value === tidy(wanted), () => (value === undefined ? `The ${it} has no ${tick(name)} yet.` : `The ${tick(name)} of the ${it} is ${tick(value)}. It should be ${tick(wanted)}.`))
    }
    if (said === null) return null
    if (passed > nearest.passed) nearest = { passed, said }
  }
  return nearest.said
}

/** Tries a page against its tests, in the shape every run has. */
export function runPage(source: string, tests: readonly CodeTest[]): RawRun {
  const page = readPage(source)
  const nothing = { got: null, type: null, wanted: null, printed: null, stopped: null }
  return {
    printed: [], more: false, stopped: page.stopped,
    tests: page.stopped ? [] : tests.map((test): RawTest => {
      const said = tryTest(page, test)
      return { ...nothing, ok: said === null, ...(said === null ? {} : { said }) }
    }),
  }
}
