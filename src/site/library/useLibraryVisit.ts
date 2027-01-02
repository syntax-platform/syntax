import { useCallback, useEffect, useState } from 'react'
import { logDebug } from '../core/log'
import type { NavigateOptions } from '../shell/place'

/** The subject chosen lasts as long as the browser tab does: a new visit starts with everything showing. */
const VISIT_KEY = 'syntax.library.visit.v1'
const ADDRESS_WORDS = ['subject', 'added'] as const

function readSubject(): string | null {
  try {
    const saved = JSON.parse(sessionStorage.getItem(VISIT_KEY) ?? 'null') as { filters?: { subject?: unknown } } | null
    return typeof saved?.filters?.subject === 'string' ? saved.filters.subject : null
  } catch {
    return null
  }
}

/** What is chosen on the Library, kept for the visit, and the course that was just added, if one was. A link can choose too: ?subject=Science, ?added=id. */
export function useLibraryVisit(search: string, onNavigate: (path: string, options?: NavigateOptions) => void) {
  const asked = new URLSearchParams(search)
  const [subject, setSubject] = useState(() => asked.get('subject')?.trim() || readSubject())
  const [justAddedId, setJustAddedId] = useState<string | null>(null)

  useEffect(() => {
    try {
      sessionStorage.setItem(VISIT_KEY, JSON.stringify({ filters: { subject } }))
    } catch {
      // The choice still works; it is only not kept across a reload.
    }
  }, [subject])

  useEffect(() => {
    const words = new URLSearchParams(search)
    if (!ADDRESS_WORDS.some(word => words.has(word))) return
    setSubject(words.get('subject')?.trim() || null)
    setJustAddedId(words.get('added'))
    // The choice now lives on the page. Left in the address, a reload would undo what is chosen next.
    for (const word of ADDRESS_WORDS) words.delete(word)
    onNavigate(`/library?${words.toString()}`, { replace: true, quiet: true })
  }, [search, onNavigate])

  const choose = useCallback((next: string | null) => {
    logDebug('library', 'library.subject_changed', 'Changed the subject of the Library.', { subject: next })
    setSubject(next)
  }, [])

  return { subject, justAddedId, choose }
}
