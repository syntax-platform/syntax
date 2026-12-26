import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react'
import { whenIdle } from '../core/whenIdle'
import { pageFiles } from '../frame/routePreload'

const AskMakes = lazy(() => import('../create/AskMakes'))

/**
 * Gets the next place ready to be drawn before anyone asks for it: its files, and for Create which of its two pages it is.
 * `onReady` draws the whole app, so however long an answer took, it is told in a quiet moment and never under a finger.
 */
export function NextPlace({ path, onReady }: { path: string; onReady: () => void }) {
  const [asking, setAsking] = useState(false)
  const idle = useRef(() => {})
  const ready = useCallback(() => {
    idle.current()
    idle.current = whenIdle(onReady)
  }, [onReady])
  useEffect(() => {
    let off = false
    idle.current = whenIdle(() => void Promise.resolve(pageFiles(path)).then(() => {
      if (off) return
      if (path === '/create') setAsking(true)
      else ready()
    }))
    return () => {
      off = true
      idle.current()
    }
  }, [path, ready])
  return asking ? <Suspense fallback={null}><AskMakes onReady={ready} /></Suspense> : null
}
