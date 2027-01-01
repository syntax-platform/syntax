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
  /** Chooses the value that PhET calls this. */
  choose(property: Program, name: string): void
}

type Said = string
export type Setting = { says: Said } & (
  | { kind: 'switch'; put(inside: Inside, value: boolean): void }
  | { kind: 'number'; from: number; to: number; whole: boolean; put(inside: Inside, value: number): void }
  | { kind: 'list'; from: number; to: number; most: number; put(inside: Inside, value: readonly number[]): void }
  | { kind: 'choice'; of: readonly string[]; put(inside: Inside, value: string): void })

/** On or off. */
export const onOff = (says: Said, put: (inside: Inside, value: boolean) => void): Setting => ({ kind: 'switch', says, put })
/** A whole number from one to another. */
export const count = (from: number, to: number, says: Said, put: (inside: Inside, value: number) => void): Setting => ({ kind: 'number', from, to, whole: true, says, put })
/** Any number from one to another. */
export const amount = (from: number, to: number, says: Said, put: (inside: Inside, value: number) => void): Setting => ({ kind: 'number', from, to, whole: false, says, put })
/** Whole numbers, each from one to another, and no more than `most` of them. */
export const list = (from: number, to: number, most: number, says: Said, put: (inside: Inside, value: readonly number[]) => void): Setting => ({ kind: 'list', from, to, most, says, put })
/** One of these words. Where PhET has another name for it, that stands beside it. */
export function oneOf(words: Readonly<Record<string, string>>, says: Said, put: (inside: Inside, theirs: string) => void): Setting {
  return { kind: 'choice', of: Object.keys(words), says, put: (inside, word) => put(inside, words[word]!) }
}

export interface Screen {
  /** PhET's place for it, counted from 1. */
  n: number
  title: string
  /** What stands there before anything is set, and what can be done. It is read off the screen itself: an AI cannot see it,
   *  and would say glass where there is water. */
  opens: string
  /** How it can stand when it opens. They are put in this order, so what depends on another comes after it. */
  set?: Readonly<Record<string, Setting>>
  /** What can be left out, because this lesson does not need it. */
  hide?: Readonly<Record<string, { says: Said; find(inside: Inside): Program }>>
}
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
