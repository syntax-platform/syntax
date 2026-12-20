// What the command line tool draws with: colours, a part of the screen it can redraw, keys and motion.
// Only a person at a terminal gets any of it. Everyone else (a pipe, CI, an AI) gets plain lines.
import { emitKeypressEvents } from 'node:readline'
import { stripVTControlCharacters } from 'node:util'

/**
 * Set by CI and by AI apps, some of which run commands in a real terminal. AGENT and AI_AGENT are the names
 * the agents.md proposal and others ask every AI app to set; the rest are the apps' own.
 */
const NOT_A_PERSON = ['CI', 'AGENT', 'AI_AGENT', 'CLAUDECODE', 'CODEX_SANDBOX', 'CURSOR_AGENT', 'GEMINI_CLI']

export function isPerson(env: NodeJS.ProcessEnv = process.env, tty = !!(process.stdin.isTTY && process.stdout.isTTY)): boolean {
  return tty && env.TERM !== 'dumb' && !NOT_A_PERSON.some(name => env[name])
}

// ---- Colour ------------------------------------------------------------------------------------

const ESC = '\x1b['
const sgr = (codes: string) => (text: string) => (process.env.NO_COLOR || !text ? text : `${ESC}${codes}m${text}${ESC}0m`)
export const bold = sgr('1')
export const dim = sgr('2')
export const green = sgr('38;5;71')
export const red = sgr('38;5;203')
export const amber = sgr('38;5;172')

/** Each course colour, as the nearest of the 256 that reads on a dark and on a light terminal. */
const COURSE: Record<string, number> = {
  blue: 33, violet: 99, amber: 172, rose: 204, green: 71, teal: 37, indigo: 63, emerald: 36, sky: 38, orange: 208, coral: 209, plum: 133, neutral: 244,
}
export const courseColour = (name = 'blue') => sgr(`38;5;${COURSE[name] ?? COURSE.blue}`)
export const CONFETTI = Object.values(COURSE).map(code => sgr(`38;5;${code}`))

// ---- Measuring ---------------------------------------------------------------------------------

/** How many columns a text takes: marks that sit on a letter take none, wide letters and emoji take two. */
export function width(text: string): number {
  let columns = 0
  for (const c of stripVTControlCharacters(text)) {
    if (/[\p{M}\u200d\ufe0f]/u.test(c)) continue
    columns += /[\u1100-\u115f\u2e80-\ua4cf\uac00-\ud7a3\uf900-\ufaff\ufe30-\ufe6f\uff00-\uff60\uffe0-\uffe6]|\p{Emoji_Presentation}/u.test(c) ? 2 : 1
  }
  return columns
}

export const pad = (text: string, to: number) => text + ' '.repeat(Math.max(0, to - width(text)))

/** Words onto lines of at most `to` columns. Colours may run inside a word, never across a space. */
export function wrap(text: string, to: number): string[] {
  return text.split('\n').flatMap(paragraph => {
    const lines = ['']
    for (const word of paragraph.split(' ')) {
      const line = lines[lines.length - 1]!
      if (line && width(line) + 1 + width(word) > to) lines.push(word)
      else lines[lines.length - 1] = line ? `${line} ${word}` : word
    }
    return lines
  })
}

/** A line cut to the terminal, so it can never wrap and break the redraw. */
function cut(line: string, to: number): string {
  if (width(line) <= to) return line
  let columns = 0
  let out = ''
  for (const part of line.split(/(\x1b\[[0-9;]*m)/)) {
    if (part.startsWith('\x1b')) { out += part; continue }
    for (const c of part) {
      columns += width(c)
      if (columns <= to) out += c
    }
  }
  return out
}

// ---- The screen --------------------------------------------------------------------------------

export interface Key { name?: string; sequence: string; ctrl?: boolean }

/** A part of the terminal that is drawn again in place. `full` takes the whole window and gives it back. */
export class Screen {
  private height = 0
  private last = ''
  private hurried = false
  private waiting: ((key: Key) => void) | null = null
  private readonly typed: Key[] = []

  constructor(private readonly full = false) {
    process.stdout.write((full ? `${ESC}?1049h${ESC}H` : '') + `${ESC}?25l`)
    emitKeypressEvents(process.stdin)
    process.stdin.setRawMode(true).resume().on('keypress', this.press)
    process.on('exit', this.close)
  }

  get columns() { return process.stdout.columns || 80 }

  private press = (text: string | undefined, key: Key) => {
    if (key.ctrl && key.name === 'c') process.exit(130)
    const pressed = { ...key, sequence: text ?? key.sequence }
    this.hurried = true
    const waiting = this.waiting
    this.waiting = null
    if (waiting) waiting(pressed)
    else this.typed.push(pressed)
  }

  key(): Promise<Key> {
    const next = this.typed.shift()
    return next ? Promise.resolve(next) : new Promise(resolve => (this.waiting = resolve))
  }

  draw(lines: readonly string[]) {
    const room = (process.stdout.rows || 24) - 1
    // A lesson taller than the window keeps its top bar and its end, where the answer and the keys are.
    const fits = lines.length <= room || !this.full ? lines.slice(0, room) : [...lines.slice(0, 4), ...lines.slice(lines.length - room + 4)]
    const shown = fits.map(line => cut(line, this.columns - 1))
    const text = shown.map(line => `${line}${ESC}K\n`).join('')
    if (text === this.last) return
    const back = this.full ? `${ESC}H` : this.height ? `${ESC}${this.height}A\r` : '\r'
    // The first and last marks ask the terminal to show the whole change at once, so nothing flickers.
    process.stdout.write(`${ESC}?2026h${back}${text}${ESC}J${ESC}?2026l`)
    this.height = shown.length
    this.last = text
  }

  /** Draws from 0 to 1 over a time. A key ends it at once: nobody waits for motion. */
  async animate(ms: number, lines: (t: number) => readonly string[]) {
    this.hurried = this.typed.length > 0
    const start = performance.now()
    while (!this.hurried) {
      const t = (performance.now() - start) / ms
      if (t >= 1) break
      this.draw(lines(t))
      await new Promise(resolve => setTimeout(resolve, 16))
    }
    this.draw(lines(1))
  }

  close = () => {
    if (!process.stdin.isRaw) return
    process.off('exit', this.close)
    process.stdin.off('keypress', this.press).setRawMode(false).pause()
    process.stdout.write(`${ESC}?25h${this.full ? `${ESC}?1049l` : ''}`)
  }
}

/** Quick at first, then settling. */
export const ease = (t: number) => 1 - (1 - t) ** 3

/** Choose one of a list with the arrow keys. Null when the person leaves. */
export async function pick(screen: Screen, title: string, items: readonly { name: string; note?: string }[], colour = courseColour()): Promise<number | null> {
  let at = 0
  const lines = (t = 1) => [
    '', `  ${bold(title)}`, '',
    ...items.slice(0, Math.ceil(items.length * t)).map(({ name, note }, i) =>
      `  ${i === at ? colour(`❯ ${bold(name)}`) : `  ${name}`}${note ? `  ${dim(note)}` : ''}`),
    ...Array<string>(items.length - Math.ceil(items.length * t)).fill(''),
    '', `  ${dim('↑ ↓ Move   Enter Choose   Esc Leave')}`,
  ]
  await screen.animate(160, t => lines(ease(t)))
  for (;;) {
    const { name } = await screen.key()
    if (name === 'up') at = (at + items.length - 1) % items.length
    else if (name === 'down') at = (at + 1) % items.length
    else if (name === 'return') return at
    else if (name === 'escape' || name === 'q') return null
    screen.draw(lines())
  }
}

/** Ask for one line of words. Null when the person leaves. */
export async function ask(screen: Screen, title: string): Promise<string | null> {
  let text = ''
  for (;;) {
    screen.draw(['', `  ${bold(title)}`, '', `  ${courseColour()('❯')} ${text}${courseColour()('▏')}`, '', `  ${dim('Enter Done   Esc Leave')}`])
    const { name, sequence, ctrl } = await screen.key()
    if (name === 'escape') return null
    if (name === 'return' && text.trim()) {
      screen.draw([])
      return text.trim()
    }
    if (name === 'backspace') text = [...text].slice(0, -1).join('')
    else if (!ctrl && sequence && !/[\x00-\x1f\x7f]/.test(sequence)) text += sequence
  }
}
