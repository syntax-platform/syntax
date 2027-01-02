// Cuts a program into lines, and each line into the pieces it is drawn from.
import type { PlacedNote } from '@syntax-platform/course/parts/core/code'

export type Tone = 'word' | 'text' | 'number' | 'name' | 'plain' | 'quiet' | 'sign'
export interface Piece { from: number; to: number; tone: Tone }
/** Text of one tone. A mark is the part a note points at, and holds the text of one or more tones. */
interface Bit { text: string; tone?: Tone }
interface Run { mark?: number; bits: Bit[] }
export interface CodeLine { number: number; indent: number; runs: Run[]; empty: boolean }

const lineOf = (code: string, at: number) => code.slice(0, at).split('\n').length

/** The marks to draw. Where two notes point at the same code, the open one wins, then the one read first. */
export function marksShown(placed: readonly PlacedNote[], open: number | null): PlacedNote[] {
  const kept: PlacedNote[] = []
  for (const note of [...placed].sort((a, b) => Number(b.index === open) - Number(a.index === open) || a.index - b.index)) {
    if (kept.every(other => note.to <= other.from || note.from >= other.to)) kept.push(note)
  }
  return kept
}

export function linesOf(code: string, pieces: readonly Piece[], marks: readonly { index: number; from: number; to: number }[]): CodeLine[] {
  let start = 0
  return code.split('\n').map((text, i) => {
    const from = start
    const to = from + text.length
    start = to + 1
    const indent = /^\s*/.exec(text)![0].length
    const here = marks.filter(mark => mark.from <= to && mark.to >= from && (mark.to > mark.from ? mark.from < to && mark.to > from : true))
      .map(mark => ({ index: mark.index, from: Math.max(mark.from, mark.from < from ? from + indent : from), to: Math.min(mark.to, to) }))
      .sort((a, b) => a.from - b.from)
    const bits = (a: number, b: number): Bit[] => {
      const out: Bit[] = []
      let at = a
      for (const piece of pieces) {
        if (piece.to <= at || piece.from >= b) continue
        if (piece.from > at) out.push({ text: code.slice(at, piece.from) })
        const end = Math.min(piece.to, b)
        out.push({ text: code.slice(Math.max(piece.from, at), end), tone: piece.tone })
        at = end
      }
      if (at < b) out.push({ text: code.slice(at, b) })
      return out
    }
    const runs: Run[] = []
    let at = from + indent
    for (const mark of here) {
      if (mark.from > at) runs.push({ bits: bits(at, mark.from) })
      runs.push({ mark: mark.index, bits: bits(mark.from, mark.to) })
      at = mark.to
    }
    if (at < to) runs.push({ bits: bits(at, to) })
    return { number: i + 1, indent, runs, empty: !text.trim() }
  })
}

/** The letters of the longest line, with what may go in a gap at its longest and the room at its sides. */
export const lettersIn = (lines: readonly CodeLine[], gap: (at: number) => number) =>
  Math.max(...lines.map(({ indent, runs }) => indent + runs.reduce((sum, { mark, bits }) => sum + (mark === undefined ? bits.reduce((all, { text }) => all + text.length, 0) : gap(mark) + 1.5), 0)))

/** The program with one note's change made, and every note where it then stands. */
export function withChange(code: string, placed: readonly PlacedNote[], index: number): { code: string; placed: PlacedNote[] } {
  const at = placed.find(note => note.index === index)
  if (!at?.note.try) return { code, placed: [...placed] }
  const { put } = at.note.try
  const next = code.slice(0, at.from) + put + code.slice(at.to)
  const by = put.length - (at.to - at.from)
  return {
    code: next,
    placed: placed.flatMap(note => {
      if (note !== at && note.from < at.to && note.to > at.from && !(note.from <= at.from && note.to >= at.to)) return []
      const from = note.from >= at.to ? note.from + by : note.from
      const to = note.to >= at.to ? note.to + by : note.to
      return [{ ...note, from, to, firstLine: lineOf(next, from), lastLine: lineOf(next, to) }]
    }),
  }
}

export const lineCount = (code: string) => code.split('\n').length
export const longestLine = (code: string) => Math.max(...code.split('\n').map(line => line.length))
