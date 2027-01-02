// One page of a lesson, in a stage of its own. The page being read is `here`. The one after it is made `ready` under it,
// at its real size, while the learner reads the note, so Continue only has to start the movement. The one before is
// `gone`: it stays as it was and fades.
import { useEffect, useLayoutEffect, useRef, type CSSProperties, type ReactNode } from 'react'
import { useFittedPage, type Sides } from './fit'
import type { QuestionSide } from '../../settings/settingsModel'
import { pageArrives, pageLeaves, showAnswers, useRestingHeight } from './moves'
import { ReplyRuler, type NoteWords } from './Note'

export type Stand = 'ready' | 'here' | 'gone'

export interface LessonStageProps {
  stand: Stand
  /** How tall the stage is while the shelf under it is another page's. */
  height?: number
  /** The side it comes in from. The first page of a lesson is there with it. */
  arrives: 'left' | 'right' | null
  /** Something stands in the shelf: what it is, or nothing. */
  said: string
  /** What may be said about it later, for its place to be kept. */
  replies?: readonly NoteWords[]
  /** The passage it is about stands open at its left. */
  beside?: boolean
  /** Where its question is wanted. */
  side?: QuestionSide
  onSides?(ask: () => Sides): void
  end?: CSSProperties
  /** There is more of the page under what is seen. */
  onMore?(more: boolean): void
  onRest(height: number): void
  onGone(): void
  children: ReactNode
}

const NONE: readonly NoteWords[] = []

export function LessonStage({ stand, height, arrives, said, replies = NONE, beside, side, onSides, end, onMore, onRest, onGone, children }: LessonStageProps) {
  const stage = useRef<HTMLDivElement>(null)
  const column = useRef<HTMLDivElement>(null)
  const here = stand === 'here'

  useFittedPage(stage, column, stand, side, onSides)

  // What moves when a page is new waits for the page to be seen.
  const waiting = useRef<Animation[]>([])
  useLayoutEffect(() => {
    const el = stage.current
    if (stand === 'ready' && el?.getAnimations) {
      waiting.current = el.getAnimations({ subtree: true })
      for (const move of waiting.current) move.pause()
    }
    if (stand === 'here') {
      for (const move of waiting.current.splice(0)) move.play()
      if (el?.inert) el.inert = false
    }
    if (stand !== 'ready') return
    // Being inert is a style of everything in the page, and taking it off would hold Continue up. The page lies under
    // the one being read, so only Tab could reach it, and only Tab takes it out of reach.
    const tab = (event: KeyboardEvent) => { if (event.key === 'Tab') el!.inert = true }
    window.addEventListener('keydown', tab, true)
    return () => window.removeEventListener('keydown', tab, true)
  }, [stand])

  // The foot of the page is watched, so nothing is measured while it scrolls.
  const foot = useRef<HTMLElement>(null)
  useEffect(() => {
    if (!here || !onMore || typeof IntersectionObserver === 'undefined') return
    const watch = new IntersectionObserver(seen => onMore(!seen.at(-1)!.isIntersecting), { root: stage.current, rootMargin: '0px 0px 3px' })
    // The empty place of what a program will print is nothing to go down to.
    watch.observe(stage.current?.querySelector('.sx-code-room:empty') ?? foot.current!)
    return () => { watch.disconnect(); onMore(false) }
  }, [here, onMore])

  // A new page comes in from the right and takes the focus from the button.
  useLayoutEffect(() => {
    if (stand === 'gone') return pageLeaves(stage.current, onGone)
    const page = column.current
    if (stand !== 'here' || !page) return
    if (arrives) pageArrives(page, arrives)
    const target = page.querySelector<HTMLElement>('.sx-keypad-slot:not([aria-readonly="true"])')
      ?? page.querySelector<HTMLElement>('.sx-question, .sx-page-prompt, .sx-page-title, .sx-page-text, .sx-leaf[data-open], h1')
      ?? page
    if (!target.hasAttribute('tabindex')) target.tabIndex = -1
    target.focus({ preventScroll: true })
    // Each stand is taken once.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stand])

  useRestingHeight(column, stand !== 'ready' && !said, onRest)
  useLayoutEffect(() => {
    if (here && said) return showAnswers(stage.current, column.current, /^(?:right|shown)-/.test(said))
  }, [here, said])

  return (
    <div className={end ? 'sx-lesson-stage sx-lesson-stage-end sx-course-colors' : 'sx-lesson-stage'} ref={stage} data-stand={stand} data-beside={beside || undefined} data-said={said ? '' : undefined}
      style={end || height !== undefined ? { ...end, height } : undefined} aria-hidden={!here || undefined}>
      <ReplyRuler notes={replies} />
      <div className="sx-lesson-column" ref={column}>{children}<i ref={foot} className="sx-lesson-foot" aria-hidden="true" /></div>
    </div>
  )
}
