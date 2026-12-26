// Where the gaps between the windows of a workspace were left, the same for every lesson.
import { useState } from 'react'

export const SPLIT_KEY = 'syntax.workspace.split.v1'
/** The code's part of the width, and the explaining's part of the height beside it. */
export interface Split { code: number; words: number }
export const USUAL: Split = { code: 56, words: 50 }
export const LEAST: Split = { code: 36, words: 18 }
export const MOST: Split = { code: 74, words: 76 }

function read(): Split {
  try {
    const { code, words } = JSON.parse(localStorage.getItem(SPLIT_KEY) ?? '{}') as Partial<Split>
    const within = (name: keyof Split, at: unknown) => (typeof at === 'number' && at >= LEAST[name] && at <= MOST[name] ? at : USUAL[name])
    return { code: within('code', code), words: within('words', words) }
  } catch {
    return USUAL
  }
}

export function useSplit(): [Split, (name: keyof Split, at: number, done: boolean) => void] {
  const [split, setSplit] = useState(read)
  return [split, (name, at, done) => {
    const next = { ...split, [name]: at }
    setSplit(next)
    if (!done) return
    // A browser that keeps nothing still has the gap where it was put.
    try { localStorage.setItem(SPLIT_KEY, JSON.stringify(next)) } catch { /* nothing to do */ }
  }]
}
