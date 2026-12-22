import { useCallback, useEffect, useRef, useState } from 'react'
import { logInfo } from '../core/log'
import type { Draft, StepId } from './flow'

/** The key this flow uses in the browser's history entry; the rest of the entry is left alone. */
const HISTORY_KEY = 'syntaxOnboarding'

interface Place {
  /** Which flow this belongs to, so another flow's place is never opened. */
  arrival: string
  step: StepId
  draft: Draft
  /** How many screens this flow has added to the history, so Back never leaves it by surprise. */
  depth: number
}

function readPlace(arrival: string): Place | null {
  const saved = (window.history.state as Record<string, unknown> | null)?.[HISTORY_KEY] as Place | undefined
  return saved && saved.arrival === arrival ? saved : null
}

function writePlace(place: Place, how: 'push' | 'replace'): void {
  const state = { ...((window.history.state as object | null) ?? {}), [HISTORY_KEY]: place }
  try {
    if (how === 'push') window.history.pushState(state, '')
    else window.history.replaceState(state, '')
  } catch {
    // Some embedded browsers refuse history changes. The flow still works; only Back and reload forget.
  }
}

/**
 * The screen and choices, kept in the browser's history: each screen is its own entry, so the
 * browser's Back and Forward move between screens, and a reload opens the same screen.
 */
export function useFlow(arrival: string, first: () => { step: StepId; draft: Draft }) {
  const resumedStepRef = useRef<StepId | null>(null)
  const [place, setPlace] = useState<Place>(() => {
    const saved = readPlace(arrival)
    if (saved) {
      resumedStepRef.current = saved.step
      return saved
    }
    const fresh = { arrival, depth: 0, ...first() }
    writePlace(fresh, 'replace')
    return fresh
  })

  useEffect(() => {
    if (!resumedStepRef.current) return
    const step = resumedStepRef.current
    resumedStepRef.current = null
    logInfo('welcome', 'onboarding.resumed', 'Opened onboarding where it was left.', { step })
  }, [])

  useEffect(() => {
    const onPop = () => {
      const saved = readPlace(arrival)
      if (saved) setPlace(saved)
    }
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [arrival])

  // History is written here, never inside a state updater, which React may run twice.
  const goTo = useCallback((step: StepId, draft: Draft) => {
    const next = { arrival, step, draft, depth: place.depth + 1 }
    writePlace(next, 'push')
    setPlace(next)
  }, [arrival, place.depth])

  const choose = useCallback((draft: Draft) => {
    const next = { ...place, draft }
    writePlace(next, 'replace')
    setPlace(next)
  }, [place])

  /** Back one screen: the browser's own Back when this flow added the entry, so both stay in step. */
  const back = useCallback((previous: StepId) => {
    if (place.depth > 0) {
      window.history.back()
      return
    }
    // Opened on a later screen (a preview, a reload in an old browser): step back in place.
    const next = { ...place, step: previous }
    writePlace(next, 'replace')
    setPlace(next)
  }, [place])

  return { step: place.step, draft: place.draft, goTo, choose, back }
}
