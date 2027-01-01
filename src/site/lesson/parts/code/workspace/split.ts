// Where the gaps between the windows of a workspace were left, the same for every lesson.
import { useState, useSyncExternalStore } from 'react'

export const SPLIT_KEY = 'syntax.workspace.split.v3'
/** The code's part of the width, the code's part of the height over what it does, and a question's part beside its paper. */
export interface Split { code: number; words: number; question: number }
export const USUAL: Split = { code: 56, words: 68, question: 42 }
export const LEAST: Split = { code: 36, words: 40, question: 30 }
export const MOST: Split = { code: 74, words: 86, question: 62 }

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

/** A question needs this much to stand in, and the paper beside it the room of its whole bar (paper.css). */
const LEAST_ASKS = 320, LEAST_PAPER = 552
const onWidth = (told: () => void) => { window.addEventListener('resize', told); return () => window.removeEventListener('resize', told) }
const widthNow = () => window.innerWidth

/** How a question and its paper share the window: what the divider between them is given. */
export function useQuestionSplit() {
  const [split, setSplit] = useSplit(), wide = useSyncExternalStore(onWidth, widthNow)
  const most = Math.min(MOST.question, 100 - LEAST_PAPER / wide * 100), least = Math.min(most, Math.max(LEAST.question, LEAST_ASKS / wide * 100))
  return { at: Math.min(most, Math.max(least, split.question)), least, most, usual: USUAL.question, onMove: (at: number, done: boolean) => setSplit('question', at, done) }
}
