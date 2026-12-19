import { useCallback, useEffect, useState } from 'react'
import { useLocation, useSearch } from 'wouter'
import { logDebug } from '../core/log'
import type { LessonOrigin } from './lessonOrigin'
import type { LibraryStripState } from './libraryModel'

export type LibraryView = 'yours' | 'community'

export interface LibraryFilters {
  progress: LibraryStripState
  subject: string | null
  origin: LessonOrigin | null
  bundle: string | null
  /** Community only: who made it. */
  maker: string | null
}

interface LibraryVisit {
  view: LibraryView
  filters: LibraryFilters
}

export const NO_FILTERS: LibraryFilters = { progress: 'all', subject: null, origin: null, bundle: null, maker: null }

/** Filters last as long as the browser tab does: a new visit starts with everything showing. */
const VISIT_KEY = 'syntax.library.visit.v1'
const ADDRESS_WORDS = ['view', 'show', 'subject', 'added'] as const

function readVisit(): LibraryVisit {
  try {
    const saved = JSON.parse(sessionStorage.getItem(VISIT_KEY) ?? 'null') as Partial<LibraryVisit> | null
    if (saved) {
      return { view: saved.view === 'community' ? 'community' : 'yours', filters: { ...NO_FILTERS, ...saved.filters } }
    }
  } catch {
    // Nothing readable was kept, so the visit starts fresh.
  }
  return { view: 'yours', filters: NO_FILTERS }
}

function saveVisit(visit: LibraryVisit): void {
  try {
    sessionStorage.setItem(VISIT_KEY, JSON.stringify(visit))
  } catch {
    // The filters still work; they are only not kept across a reload.
  }
}

/** A link can open the Library already narrowed: ?subject=Science, ?show=finished, ?view=community, ?added=id. */
function followAddress(visit: LibraryVisit, search: string): LibraryVisit {
  const words = new URLSearchParams(search)
  if (!ADDRESS_WORDS.some(word => words.has(word))) return visit
  const show = words.get('show')
  return {
    view: words.get('view') === 'community' ? 'community' : 'yours',
    filters: {
      ...NO_FILTERS,
      progress: show === 'in-progress' || show === 'not-started' || show === 'finished' ? show : 'all',
      subject: words.get('subject')?.trim() || null,
    },
  }
}

/** What is chosen on the Library, kept for the visit, and the lesson that was just added, if one was. */
export function useLibraryVisit() {
  const [location, setLocation] = useLocation()
  const search = useSearch()
  const here = location.split('?')[0] === '/library'
  const [visit, setVisit] = useState<LibraryVisit>(() => followAddress(readVisit(), here ? search : ''))
  const [justAddedId, setJustAddedId] = useState<string | null>(null)

  useEffect(() => saveVisit(visit), [visit])

  useEffect(() => {
    if (!here) return
    const words = new URLSearchParams(search)
    if (!ADDRESS_WORDS.some(word => words.has(word))) return
    setVisit(current => followAddress(current, search))
    setJustAddedId(words.get('added'))
    // The choice now lives on the page. Left in the address, a reload would undo what is chosen next.
    for (const word of ADDRESS_WORDS) words.delete(word)
    setLocation(`/library?${words.toString()}`, { replace: true })
  }, [here, search, setLocation])

  const setView = useCallback((view: LibraryView) => {
    logDebug('library', 'library.view_changed', `Opened ${view === 'yours' ? 'Yours' : 'Community'}.`, { view })
    setVisit(current => ({ ...current, view }))
  }, [])

  const choose = useCallback((patch: Partial<LibraryFilters>) => {
    logDebug('library', 'library.filter_changed', 'Changed the Library filters.', { ...patch })
    setVisit(current => ({ ...current, filters: { ...current.filters, ...patch } }))
  }, [])

  return { view: visit.view, filters: visit.filters, justAddedId, setView, choose }
}
