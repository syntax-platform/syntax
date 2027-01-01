import { useEffect, useLayoutEffect, useRef, useState, type ReactNode, type Ref } from 'react'
import { TheS } from '../../shell/TheS'
import { StateBlock, type StateAction } from '../state'
import './loading.css'

/** A wait shorter than this is never seen. */
const QUIET_MS = 150
/** What was seen stays at least this long, so nothing blinks. */
const LEAST_MS = 450
/** How long a shape takes to go (loading.css). */
const LEAVE_MS = 120
/** From here on the wait says in words that it is one. index.html's start-up screen says it as late. */
const SLOW_MS = 10_000
/** And from here on it can be begun again. */
const STUCK_MS = 20_000

/** How long the page you were on stays before a page that is not ready is shown waiting (lessonDoor.ts). */
export const PAGE_WAIT_MS = 300

let quiet = QUIET_MS

/** Somebody who has already waited on the page before is not shown an empty one first. */
export function setPageWaitImmediate(immediate: boolean): void {
  quiet = immediate ? 0 : QUIET_MS
}

export interface PageWaitProps {
  /** What is coming, for a screen reader: "Loading Your Library". */
  label?: string
  /** The shapes of what is coming, each an element with the class `sx-shape`. Without them it is the S, for a whole page. */
  children?: ReactNode
  onTryAgain?: () => void
  leaving?: boolean
  className?: string
  testId?: string
  ref?: Ref<HTMLDivElement>
}

/** What stands on the screen while something is on its way. `Arrive` says when; this alone is for a wait without an end of its own. */
export function PageWait({ label = 'Loading Page', children, onTryAgain, leaving, className, testId = 'page-loading', ref }: PageWaitProps) {
  const [wait] = useState(quiet)
  const [word, setWord] = useState<'none' | 'slow' | 'stuck'>('none')
  useEffect(() => {
    const slow = window.setTimeout(() => setWord('slow'), SLOW_MS)
    const stuck = window.setTimeout(() => setWord('stuck'), STUCK_MS)
    return () => {
      window.clearTimeout(slow)
      window.clearTimeout(stuck)
    }
  }, [])
  return (
    <div
      ref={ref}
      className={`sx-wait${children ? '' : ' is-page'}${className ? ` ${className}` : ''}`}
      style={{ animationDelay: `${wait}ms` }}
      role="status"
      aria-busy="true"
      aria-label={label}
      data-boot-lands={children ? undefined : ''}
      data-leaving={leaving || undefined}
      data-testid={testId}
    >
      {children ?? <TheS className="sx-breathing" />}
      {word !== 'none' && (
        <div className="sx-wait-word">
          <p>{navigator.onLine === false ? 'You are offline. This opens when you are back.' : 'This is taking longer than usual.'}</p>
          {word === 'stuck' && onTryAgain && <button type="button" onClick={onTryAgain}>Try Again</button>}
        </div>
      )}
    </div>
  )
}

export interface ArriveProps extends Omit<PageWaitProps, 'children' | 'leaving' | 'ref'> {
  state: 'here' | 'coming' | 'failed'
  /** The shapes of what is coming, at its real size, so nothing moves when it takes their place. */
  shape?: ReactNode
  /** What happened, in plain words, when it failed. */
  problem?: { title: string; description?: string; wayOut?: StateAction }
  /** What is shown once it is here. A function is only called then. */
  children: ReactNode | (() => ReactNode)
}

/**
 * The one way something that is not there yet gets on the screen. What is here is simply shown. What is coming shows nothing
 * at first, then its shape, which stays long enough to be seen; then it takes the shape's place. What failed says so on the spot.
 */
export function Arrive({ state, shape, problem, children, ...wait }: ArriveProps) {
  const over = state !== 'coming'
  const [phase, setPhase] = useState<'over' | 'wait' | 'leave'>(over ? 'over' : 'wait')
  if (!over && phase !== 'wait') setPhase('wait')
  const box = useRef<HTMLDivElement>(null)
  const shownAt = useRef(0)
  // A page drawn ahead, out of sight, never showed its wait: there is nothing to take away.
  if (over && phase === 'wait' && !shownAt.current) setPhase('over')
  const place = useRef<{ parent: Element; before: Element | null; after: Element | null } | null>(null)

  useLayoutEffect(() => {
    if (!over) {
      shownAt.current = performance.now() + quiet
      const el = box.current
      if (el?.parentElement) place.current = { parent: el.parentElement, before: el.previousElementSibling, after: el.nextElementSibling }
      return
    }
    if (phase === 'over') {
      const came = place.current
      place.current = null
      shownAt.current = 0
      for (let el = came && (came.before ? came.before.nextElementSibling : came.parent.firstElementChild); el && el !== came!.after; el = el.nextElementSibling) {
        el.animate?.([{ opacity: 0 }, { opacity: 1 }], { duration: 200, easing: 'ease-out' })
      }
      return
    }
    const seen = performance.now() - shownAt.current
    if (seen < 0) {
      place.current = null
      return setPhase('over')
    }
    const next = phase === 'wait' ? 'leave' : 'over'
    const timer = window.setTimeout(() => setPhase(next), next === 'over' ? LEAVE_MS : Math.max(0, LEAST_MS - seen))
    return () => window.clearTimeout(timer)
  }, [over, phase])

  if (phase !== 'over') return <PageWait {...wait} ref={box} leaving={phase === 'leave'}>{shape}</PageWait>
  if (state === 'failed') {
    return (
      <StateBlock
        compact
        role="alert"
        art={navigator.onLine === false ? 'offline' : 'failed'}
        title={problem?.title ?? 'This Could Not Be Loaded'}
        description={problem?.description ?? (navigator.onLine === false ? 'You are offline. Reconnect, then try again.' : 'Check your connection, then try again.')}
        primaryAction={wait.onTryAgain && { label: 'Try Again', onClick: wait.onTryAgain }}
        secondaryAction={problem?.wayOut}
      />
    )
  }
  return <>{typeof children === 'function' ? children() : children}</>
}

/** True once `on` has lasted: for a word such as "Saving" that would only blink. */
export function useLasting(on: boolean, ms = 4000): boolean {
  const [lasting, setLasting] = useState(false)
  if (!on && lasting) setLasting(false)
  useEffect(() => {
    if (!on) return
    const timer = window.setTimeout(() => setLasting(true), ms)
    return () => window.clearTimeout(timer)
  }, [on, ms])
  return on && lasting
}
