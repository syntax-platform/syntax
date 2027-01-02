// What one simulation is, said once, in its own file: <subject>/<name>.ts. From that file come what an AI is told, what
// the checker lets through, which of PhET's files is served, and how it is set when it opens. To add one, write its file
// and name it in <subject>/index.ts.
//
// A name in `set` or `hide` is a word a person would use for what is on the screen: "below", "laser", "tools".

/** A simulation from the inside. PhET publishes no types for its programs, so these three are not checked: a test opens
 *  every one and sets everything. Each file is pinned, so what was there stays there. */
type Program = any
export interface Inside {
  /** What it is about: the laser, the line, the particles. */
  model: Program
  /** What is drawn. */
  view: Program
  /** What PhET calls its own lists of names, such as the states of matter. */
  names: Program
  /** Every part of the screen that passes. */
  parts(test: (part: Program) => boolean): Program[]
  /** The part of the screen with these words in it, and nothing larger than it needs to be. */
  panel(...words: string[]): Program
  /** Ticks or clears every box with this label. */
  tick(label: string, on: boolean): void
  /** Whether this may be read now. What the question asks for is worked out first, so it is there as it opens, from a
   *  Check until something is changed again, and for good once it is right. */
  seen(name: string): boolean
  /** Chooses the value that PhET calls this. */
  choose(property: Program, name: string): void
}

/** As a learner reads it: "the slope", "the laser is on". What only an author needs stands in brackets at its end. */
type Said = string
/** One thing about a simulation that has a value: the slope of the line, the liquid in the beaker, whether the laser is on.
 *  `put` sets it, `look` reads it. What a hand on the screen can change has a `look`, so that a goal can ask for it; null
 *  is that it is not there yet, such as the median of no numbers. */
interface Ways<Value> { says: Said; /** What its control is called, where that depends on what the lesson set. */ called?(set: Readonly<Record<string, unknown>>): string; /** What is said when it is not as the goal asks, from all that can be read. */ misses?(now: Readonly<Record<string, unknown>>): string | undefined; /** What is wrong with this goal after what the lesson set, if it can never be so. */ never?(set: Readonly<Record<string, unknown>>, goal: Readonly<Record<string, unknown>>): string | undefined; put?(inside: Inside, value: Value): void; look?(inside: Inside): Value | null }
export type Thing =
  | ({ kind: 'switch' } & Ways<boolean>)
  | ({ kind: 'number'; from: number; to: number; whole: boolean; unit: string; /** How far off still counts, for a hand that cannot stop on a hundredth. */ near: number } & Ways<number>)
  | ({ kind: 'list'; from: number; to: number; most: number } & Ways<readonly number[]>)
  | ({ kind: 'choice'; of: readonly string[] } & Ways<string>)
  | ({ kind: 'sum'; like: string } & Ways<string>)

type Put<Value> = (inside: Inside, value: Value) => void
type Look<Value> = (inside: Inside) => Value | null
/** What is read but not set needs no `put`. */
const NOTHING = undefined
interface Reading { look?: Look<number>; unit?: string; near?: number; called?(set: Readonly<Record<string, unknown>>): string }

/** On or off, said as what is true when it is on: "the laser is on". */
export const onOff = (says: Said, put?: Put<boolean>, look?: Look<boolean>): Thing => ({ kind: 'switch', says, put, look })
/** A whole number from one to another, said as what it is: "the angle of the laser". */
export const count = (from: number, to: number, says: Said, put?: Put<number>, { look, unit = '', near = 0, called }: Reading = {}): Thing => ({ kind: 'number', from, to, whole: true, says, called, put, look, unit, near })
/** Any number from one to another. */
export const amount = (from: number, to: number, says: Said, put?: Put<number>, { look, unit = '', near = 0.01 }: Reading = {}): Thing => ({ kind: 'number', from, to, whole: false, says, put, look, unit, near })
/** Whole numbers, each from one to another, and no more than `most` of them. */
export const list = (from: number, to: number, most: number, says: Said, put: Put<readonly number[]>): Thing => ({ kind: 'list', from, to, most, says, put })
/** One of these words. Where PhET has another name for it, that stands beside it. `look` gives PhET's name. */
export function oneOf(words: Readonly<Record<string, string>>, says: Said, put?: Put<string>, look?: Look<string>): Thing {
  return {
    kind: 'choice', of: Object.keys(words), says,
    put: put && ((inside, word) => put(inside, words[word]!)),
    look: look && (inside => { const theirs = look(inside); return Object.keys(words).find(word => words[word] === theirs) ?? null }),
  }
}
/** An expression in x, such as x^2 + 5x + 6. */
export const sum = (says: Said, look: Look<string>): Thing => ({ kind: 'sum', says, like: 'x^2 + 5x + 6', look })

/** These only read. */
export const counted = (from: number, to: number, says: Said, look: Look<number>, more: Omit<Reading, 'look'> = {}) => count(from, to, says, NOTHING, { look, ...more })
export const measured = (from: number, to: number, says: Said, look: Look<number>, more: Omit<Reading, 'look'> = {}) => amount(from, to, says, NOTHING, { look, ...more })
export const isSo = (says: Said, look: Look<boolean>) => onOff(says, NOTHING, look)

/** The page's own colours, as they are now, each a colour as PhET keeps one: what is under the picture, its lines, its quiet lines, and the two that stand out. */
export const COLOURS = ['paper', 'ink', 'quiet', 'one', 'two'] as const
export type Colours = Readonly<Record<(typeof COLOURS)[number], string>>
const made = new WeakMap<object, { fill: Program; stroke: Program }>()
/** The colours PhET gave a part before we dressed it, so that it can be dressed again when the page turns light or dark. */
export function asMade(part: Program): { fill: Program; stroke: Program } {
  if (!made.has(part)) made.set(part, { fill: part.fill, stroke: part.stroke })
  return made.get(part)!
}
export interface Point { x: number; y: number }
export interface Box { left: number; top: number; right: number; bottom: number }

/** PhET's drawing by itself, as large as the picture and in our colours. Its panels, buttons and bar are not there: what a
 *  learner changes is in the drawing, or is one of our controls under it. */
export interface Stage {
  /** The parts that stay. All others are left out. */
  shows(inside: Inside): Program[]
  /** The piece of it that fills the picture, in the units of PhET's whole screen. */
  frame(inside: Inside): Box
  /** All that stands there now, where a hand can send a part of it out of the picture. The picture opens wider to show it. */
  reaches?(inside: Inside): Box
  /** Where the thing that is dragged stands, so it stays under the finger while the picture opens wider. */
  grip?(inside: Inside): Point
  /** Puts our colours, line widths and sizes on it. `px` is one pixel of the page in its units, so a line can be as thick on a
   *  phone as on a computer. It is called before every picture, because PhET draws some parts anew. */
  dress?(inside: Inside, colours: Readonly<Record<keyof Colours, Program>>, px: number): void
  /** What PhET has no hand for, and is pulled here by our own: where it can be taken hold of, and what a pull that far makes of it. */
  pulls?: { name: string; holds(inside: Inside, at: Point): boolean; by(from: number, moved: Point): number }
  /** What lies there to be moved by a hand, so that the keyboard can move it too: the arrows move one, Space goes to the next and Backspace takes it loose. */
  carries?: {
    /** Said to somebody who hears the page: "atoms". */
    called: string
    all(inside: Inside): Program[]
    named(inside: Inside, one: Program): string
    /** Where it is, and how far its edge is from there. */
    at(inside: Inside, one: Program): Point & { size: number }
    move(inside: Inside, one: Program, by: Point): void
    drop(inside: Inside, one: Program): void
    loose(inside: Inside, one: Program): void
  }
  /** Once it is right: what it does to show how the thing really is. `still`: at once, for somebody who wants no movement. */
  right?(inside: Inside, still: boolean): void
  /** What else is chosen under the picture, where the lesson left it open. */
  picks?(set: Readonly<Record<string, unknown>>, goal: Readonly<Record<string, unknown>>): readonly string[]
  /** A line of writing under the picture with the `held` numbers in it, such as an equation, each part as wide as what is over it. */
  line?(set: Readonly<Record<string, unknown>>): readonly LinePart[]
  /** Where the credit stands when the drawing needs the corner at the bottom left. */
  credit?: 'top right'
  /** What a hand moves in the drawing itself, by its name in `set`. The first has its number under the picture. */
  held: readonly string[]
}

/** A number to set with what it stands in front of, or a sign between two sides. `joined`: a plus stands before it. */
export type LinePart = { name: string; formula: string; wide: number; joined: boolean } | { sign: string; wide: number }

export interface Screen {
  /** PhET's place for it, counted from 1. */
  n: number
  title: string
  /** What stands there before anything is set, and what can be done. It is read off the screen itself: an AI cannot see it,
   *  and would say glass where there is water. */
  opens: string
  /** What PhET would pick by chance, so that every learner has the same one. What a lesson sets goes over it. */
  starts?: Readonly<Record<string, string | number | boolean | readonly number[]>>
  /** With it the page shows the drawing alone. Without it, PhET's whole screen. */
  stage?: Stage
  /** How it can stand when it opens. They are put in this order, so what depends on another comes after it. */
  set?: Readonly<Record<string, Thing>>
  /** What can be read off it besides what `set` names, so that a goal can ask for it. */
  tells?: Readonly<Record<string, Thing>>
  /** Where PhET writes numbers with a decimal. They are whole unless the question needs one. */
  numbers?(inside: Inside): Program[]
  /** Shows the answer where there are too many settings to try, or none. */
  solve?(inside: Inside, goal: Readonly<Record<string, unknown>>): void
  /** What can be left out, because this lesson does not need it. */
  hide?: Readonly<Record<string, { says: Said; find(inside: Inside): Program; /** What nobody can change once it is left out, by its name in `set` or `tells`. */ holds?: readonly string[] }>>
}
/** What a goal can ask for on a screen. */
export const readingsOf = ({ set = {}, tells = {} }: Screen): Readonly<Record<string, Thing>> =>
  Object.fromEntries(Object.entries({ ...set, ...tells }).filter(([, { look }]) => look))

export interface Simulation {
  /** What PhET calls it, for its credit and for a listener. */
  title: string
  /** PhET's file: its version, which is under CC BY 4.0, and the SHA-256 of it. */
  file: { version: string; sha256: string }
  /** The words of a topic it belongs to. An AI is told of it only when its course is about one of them. */
  about: readonly string[]
  /** What it lets a learner see, for the AI that picks one. */
  shows: string
  /** By the name an author writes. The first is the one it opens on when none is named. */
  screens: Readonly<Record<string, Screen>>
}
export type Simulations = Readonly<Record<string, Simulation>>
