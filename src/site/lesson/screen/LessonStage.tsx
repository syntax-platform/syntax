// One page of a lesson, in a stage of its own. The page being read is `here`. The one after it is made `ready` under it,
// at its real size, while the learner reads the note, so Continue only has to start the movement. The one before is
// `gone`: it stays as it was and fades.
import { useLayoutEffect, useRef, type CSSProperties, type ReactNode } from 'react'
import { useBehind } from '../../shell/behind'
import { useFittedPage, type Sides } from './fit'
import type { QuestionSide } from '../../settings/settingsModel'
import { pageArrives, pageLeaves, showAnswers, useRestingHeight } from './moves'
import { ReplyRuler, type NoteWords } from './Note'

export type Stand = 'ready' | 'here' | 'gone'

export interface LessonStageProps {
  stand: Stand
  /** How tall the stage is while the shelf under it is another page's. */
  height?: number
  /** The first page of a lesson is there with it. Every later one comes in. */
  arrives: boolean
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
  onRest(height: number): void
  onGone(): void
  children: ReactNode
}

const NONE: readonly NoteWords[] = []

export function LessonStage({ stand: stands, height, arrives, said, replies = NONE, beside, side, onSides, end, onRest, onGone, children }: LessonStageProps) {
  const stage = useRef<HTMLDivElement>(null)
  const column = useRef<HTMLDivElement>(null)
  // Behind the cover of its lesson the first page is made ready as every later one is under the page before it.
  const stand = useBehind() ? 'ready' : stands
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

  // A new page comes in from the right and takes the focus from the button.
  useLayoutEffect(() => {
    if (stand === 'gone') return pageLeaves(stage.current, onGone)
    const page = column.current
    if (stand !== 'here' || !page) return
    if (arrives) pageArrives(page)
    const target = page.querySelector<HTMLElement>('.sx-keypad-slot:not([aria-readonly="true"])')
      ?? page.querySelector<HTMLElement>('.sx-question, .sx-page-prompt, .sx-page-title, .sx-page-text, .sx-leaf[data-open], h1')
      ?? page
    if (!target.hasAttribute('tabindex')) target.tabIndex = -1
    // To take the focus is to ask for every style, so it is taken where the browser works them out anyway.
    const asked = requestAnimationFrame(() => target.focus({ preventScroll: true }))
    return () => cancelAnimationFrame(asked)
    // Each stand is taken once.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stand])

  useRestingHeight(column, stands !== 'ready' && !said, onRest)
  useLayoutEffect(() => {
    if (here && said) return showAnswers(stage.current, column.current, /^(?:right|shown)-/.test(said))
  }, [here, said])

  return (
    <div className={end ? 'sx-lesson-stage sx-lesson-stage-end sx-course-colors' : 'sx-lesson-stage'} ref={stage} data-stand={stands} data-beside={beside || undefined} data-said={said ? '' : undefined}
      style={end || height !== undefined ? { ...end, height } : undefined} aria-hidden={stands !== 'here' || undefined}>
      <ReplyRuler notes={replies} />
      <div className="sx-lesson-column" ref={column}>{children}</div>
    </div>
  )
}
