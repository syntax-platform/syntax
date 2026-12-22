import { startTransition, useEffect, useState } from 'react'
import { whenCalm } from '../core/whenCalm'
import { onRouteWanted, pageFiles } from './routePreload'

/** The pages that stay on the page once they were there, in the order they are made ready. Home sees to itself (Home.tsx). */
const KEPT = { library: '/library', community: '/community', profile: '/profile' } as const
export type KeptPage = keyof typeof KEPT

/**
 * Which of the kept pages are mounted. The open one always is. The others are made ready ahead, so the press that opens
 * one only shows it: one at a time in quiet moments after a load, or at once when somebody points at the way to it.
 */
export function useKeptPages(open: KeptPage | null, ahead: boolean): Readonly<Partial<Record<KeptPage, true>>> {
  const [mounted, setMounted] = useState<Readonly<Partial<Record<KeptPage, true>>>>(() => (open ? { [open]: true } : {}))
  if (open && !mounted[open]) setMounted({ ...mounted, [open]: true })

  useEffect(() => {
    if (!ahead) return
    const mount = (page: KeptPage) =>
      void Promise.resolve(pageFiles(KEPT[page])).then(() => startTransition(() => setMounted(old => (old[page] ? old : { ...old, [page]: true }))))
    return onRouteWanted(key => {
      if (key in KEPT) mount(key as KeptPage)
    })
  }, [ahead])

  const next = (Object.keys(KEPT) as KeptPage[]).find(page => !mounted[page])
  useEffect(() => {
    if (!ahead || !next) return
    let left = false
    const cancel = whenCalm(() => {
      void Promise.resolve(pageFiles(KEPT[next])).then(() => {
        if (!left) startTransition(() => setMounted(old => ({ ...old, [next]: true })))
      })
    })
    return () => {
      left = true
      cancel()
    }
  }, [ahead, next])

  return mounted
}
