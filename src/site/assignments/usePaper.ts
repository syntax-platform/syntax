// The paper while someone works on it: every change can be taken back, and is written down a moment after it is made.
import { useCallback, useEffect, useRef, useState } from 'react'
import type { Paper, Question } from './model'
import { onElsewhere, readQuestion, writeQuestion } from './store'

/** As many steps back as this. */
const MOST = 200
/** Typing on is one change until there is a pause this long. */
const PAUSE_MS = 900
const SETTLE_MS = 350

export interface History { past: Paper[]; now: Paper; next: Paper[]; tag: string; at: number }
export type Change = (paper: Paper) => Paper

export const startHistory = (paper: Paper): History => ({ past: [], now: paper, next: [], tag: '', at: 0 })

/** A change with the same tag as the one just before it, such as the next letter of a word, joins it. */
export function changed(history: History, change: Change, tag = '', at = Date.now()): History {
  const now = change(history.now)
  if (now === history.now) return history
  const joins = tag !== '' && tag === history.tag && at - history.at < PAUSE_MS && !history.next.length
  return { past: joins ? history.past : [...history.past, history.now].slice(-MOST), now, next: [], tag, at }
}
export function undone(history: History): History {
  const before = history.past.at(-1)
  return before ? { past: history.past.slice(0, -1), now: before, next: [history.now, ...history.next], tag: '', at: 0 } : history
}
export function redone(history: History): History {
  const [after, ...next] = history.next
  return after ? { past: [...history.past, history.now], now: after, next, tag: '', at: 0 } : history
}

export type Saving = 'saved' | 'saving' | 'failed'

export function usePaper(question: Question) {
  const [history, setHistory] = useState(() => startHistory(question.paper))
  const [about, setAbout] = useState(question)
  const [saving, setSaving] = useState<Saving>('saved')
  const latest = useRef({ paper: history.now, about })
  latest.current = { paper: history.now, about }
  const written = useRef({ paper: question.paper, about: question })
  const clock = useRef(0)

  /** False when it could not be written down. */
  const write = useCallback(async (): Promise<boolean> => {
    window.clearTimeout(clock.current)
    clock.current = 0
    const { paper, about } = latest.current
    if (paper === written.current.paper && about === written.current.about) return true
    const before = written.current
    written.current = { paper, about }
    try {
      await writeQuestion({ ...about, paper, changedAt: Date.now() })
      if (latest.current.paper === paper && latest.current.about === about) setSaving('saved')
      return true
    } catch {
      // It is still to be written: the next change, or Try Again, does it.
      if (written.current.paper === paper) written.current = before
      setSaving('failed')
      return false
    }
  }, [])

  useEffect(() => {
    if (history.now === written.current.paper && about === written.current.about) return
    setSaving(was => (was === 'failed' ? was : 'saving'))
    window.clearTimeout(clock.current)
    clock.current = window.setTimeout(() => void write(), SETTLE_MS)
  }, [history.now, about, write])

  useEffect(() => {
    // A phone may end the page without another word once it is out of sight.
    const leaving = () => { if (document.visibilityState === 'hidden') void write() }
    const gone = () => void write()
    document.addEventListener('visibilitychange', leaving)
    window.addEventListener('pagehide', gone)
    return () => {
      document.removeEventListener('visibilitychange', leaving)
      window.removeEventListener('pagehide', gone)
      gone()
    }
  }, [write])

  // The same question in another tab: what was written there is taken over, unless something here is still unwritten.
  useEffect(() => onElsewhere(id => {
    if (id !== null && id !== question.id) return
    void readQuestion(question.id).then(found => {
      if (!found || latest.current.paper !== written.current.paper || latest.current.about !== written.current.about) return
      written.current = { paper: found.paper, about: found }
      setAbout(found)
      setHistory(startHistory(found.paper))
    }).catch(() => undefined)
  }), [question.id])

  const change = useCallback((change: Change, tag = '') => setHistory(was => changed(was, change, tag)), [])
  const undo = useCallback(() => setHistory(undone), [])
  const redo = useCallback(() => setHistory(redone), [])
  return {
    paper: history.now, about, setAbout, change, undo, redo, saving, write,
    canUndo: history.past.length > 0, canRedo: history.next.length > 0,
    /** Taken out: nothing more is to be written. */
    letGo: useCallback(() => {
      window.clearTimeout(clock.current)
      written.current = latest.current
    }, []),
  }
}
export type PaperWork = ReturnType<typeof usePaper>
