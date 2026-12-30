// Where the gaps between the windows of a workspace were left, the same for every lesson.
import { useState } from 'react'

export const SPLIT_KEY = 'syntax.workspace.split.v2'
/** The code's part of the width, the code's part of the height over what it does, and a question's part beside its paper. */
export interface Split { code: number; words: number; question: number }
export const USUAL: Split = { code: 56, words: 58, question: 42 }
export const LEAST: Split = { code: 36, words: 28, question: 30 }
export const MOST: Split = { code: 74, words: 80, question: 62 }

function read(): Split {
  try {
    const { code, words, question } = JSON.parse(localStorage.getItem(SPLIT_KEY) ?? '{}') as Partial<Split>
    const within = (name: keyof Split, at: unknown) => (typeof at === 'number' && at >= LEAST[name] && at <= MOST[name] ? at : USUAL[name])
    return { code: within('code', code), words: within('words', words), question: within('question', question) }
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
