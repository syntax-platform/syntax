// The lesson's foot as a bar over the page: one glass across the whole width, solid behind the buttons and thinner away
// from them, never gone. On a phone it is solid. What the lesson says comes up in it. A page asks for it in course/pages.tsx
// (`foot`), gives it a place with onFoot, and leaves room for it at the end of whatever scrolls: `--bar` on the place's
// parent is how high it stands.
import { useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { prefersReducedMotion } from '../../core/theme/reducedMotion'
import type { PageMarks } from '../../course/pageTypes'
import { Words, type NoteProps, type NoteWords } from './Note'
import './footBar.css'

export const BAR_MOVE = 'sx-foot-bar'
const MOVE_MS = 260
const EASE = 'cubic-bezier(.2, .8, .2, 1)'

export interface FootBarProps extends NoteProps {
  /** The tests of the last check, each as it came in. */
  marks: PageMarks | null
  /** The tests are running, and have been for long enough to say so. */
  running: boolean
  children: ReactNode
}
interface Said { words: NoteWords | null; saying: string; link: NoteProps['link']; marks: PageMarks | null }

const RUNNING: NoteWords = { tone: 'quiet', icon: 'info', title: 'Running the Tests', body: '' }

export function FootBar({ words, saying, link, marks, running, children }: FootBarProps) {
  const box = useRef<HTMLDivElement>(null)
  const keys = useRef<HTMLDivElement>(null)
  const said = useRef<HTMLDivElement>(null)
  const now: Said | null = words ? { words, saying, link, marks } : running ? { words: RUNNING, saying: 'running', link: null, marks } : null
  // What was said last stays in it until it has gone down.
  const [last, setLast] = useState<Said | null>(now)
  if (now && (last?.saying !== now.saying || last.words?.body !== now.words?.body || last.marks !== now.marks || last.link?.label !== now.link?.label)) setLast(now)
  const shown = now ?? last
  const open = !!now
  const was = useRef<{ high: number; open: boolean; alone: boolean } | null>(null)

  useLayoutEffect(() => {
    const el = box.current!
    const full = el.offsetHeight
    // Put aside while someone types on a phone.
    if (!full) return
    const { paddingTop, paddingBottom } = getComputedStyle(el)
    const rest = keys.current!.offsetHeight + parseFloat(paddingTop) + parseFloat(paddingBottom)
    const to = open ? full : rest
    const from = was.current?.high ?? to
    // Whether the big key stands alone now, as footBar.css has it.
    const side = keys.current!.querySelector<HTMLElement>('.sx-lesson-side-key')
    const alone = !!side && getComputedStyle(side).position === 'absolute'
    const turns = !!side && !!was.current && was.current.alone !== alone
    const moved = !!was.current && (was.current.open !== open || from !== to)
    was.current = { high: to, open, alone }
    // On a phone the robot has a row of its own on it (robot/phone.css).
    el.parentElement?.parentElement?.style.setProperty('--bar', `calc(${to}px + var(--robot-row, 0px))`)
    el.style.setProperty('--rest-high', `${rest}px`)
    el.style.setProperty('--keys-wide', `${[...keys.current!.children].reduce((wide, key) => wide + (key as HTMLElement).offsetWidth + 8, 0)}px`)
    if (said.current) said.current.scrollTop = 0
    const done = () => { if (!open) setLast(null) }
    if (!moved || typeof el.animate !== 'function') return done()
    const calm = prefersReducedMotion()
    const timing: KeyframeAnimationOptions = { id: BAR_MOVE, duration: calm ? 120 : MOVE_MS, easing: calm ? 'linear' : EASE, fill: 'both' }
    const [first, end] = open ? [0, 1] : [1, 0]
    const fade = [{ opacity: first }, { opacity: 1, offset: open ? 0.4 : 0.6 }, { opacity: end }]
    const say = said.current!.parentElement!
    const moves = [el.querySelector('.sx-foot-bar-tint')!, say].map(part => part.animate(calm ? [{ opacity: first }, { opacity: end }] : fade, timing))
    if (!calm) {
      moves.push(el.querySelector('.sx-foot-bar-tint > div')!.animate([{ transform: `translateY(${full - from}px)` }, { transform: `translateY(${full - to}px)` }], timing))
      // The words are seen as far as the colour has come.
      const seen = (high: number) => `inset(${Math.max(0, full - high - say.offsetTop)}px 0 0 0)`
      moves.push(say.animate([{ clipPath: seen(from) }, { clipPath: seen(to) }], timing))
      const robot = keys.current!.querySelector<HTMLElement>('.sx-robot')
      // Where it stands on the bar it goes up with it. In the bar it stays on the floor.
      if (robot && robot.offsetTop < 0) moves.push(robot.animate([{ transform: `translateY(${full - from}px)` }, { transform: `translateY(${full - to}px)` }], timing))
      for (const part of say.children) moves.push(part.animate([{ transform: `translateY(${open ? 12 : 0}px)` }, { transform: `translateY(${open ? 0 : 12}px)` }], timing))
    }
    if (turns) moves.push(side!.animate(alone
      ? [{ opacity: 1, visibility: 'visible' }, { opacity: 0, visibility: 'visible', offset: 0.35 }, { opacity: 0, visibility: 'hidden' }]
      : [{ opacity: 0 }, { opacity: 0, offset: 0.5 }, { opacity: 1 }], timing))
    // Where the keys share the whole width, the big one takes the room of the other.
    const big = keys.current!.querySelector<HTMLElement>('.sx-key:not(.sx-lesson-side-key)')
    if (turns && open && !calm && big && getComputedStyle(big).flexGrow === '1') {
      const room = side!.offsetWidth + 8, round = getComputedStyle(big).borderRadius
      moves.push(big.animate([{ clipPath: `inset(0 0 0 ${room}px round ${round})` }, { clipPath: `inset(0 round ${round})` }], timing))
      for (const word of big.querySelectorAll('.sx-foot-bar-word')) moves.push(word.animate([{ transform: `translateX(${room / 2}px)` }, { transform: 'none' }], timing))
    }
    let left = false
    void Promise.all(moves.map(move => move.finished)).then(() => {
      if (left) return
      done()
      moves.forEach(move => move.cancel())
    }, () => undefined)
    return () => {
      left = true
      moves.forEach(move => move.cancel())
    }
    // What is said decides its height; the buttons keep theirs.
  }, [open, shown?.saying, shown?.words?.body])

  return (
    <div ref={box} className="sx-foot-bar" data-open={open || undefined} data-full={shown ? '' : undefined} data-running={shown?.saying === 'running' || undefined} data-tone={shown?.words?.tone}>
      <div className="sx-foot-bar-glass" />
      <div className="sx-foot-bar-tint"><div /></div>
      <div className="sx-foot-bar-say">
        <div ref={said} className="sx-lesson-said" role="status" data-testid="lesson-note" aria-hidden={!open || undefined}>
          {shown?.words ? <Words key={shown.saying} words={shown.words} seen marks={shown.marks && shown.words.tone !== 'shown' && shown.words.icon !== 'lamp' ? <Marks marks={shown.marks} /> : null} /> : null}
        </div>
        {shown?.link ? <button type="button" className="sx-lesson-link" tabIndex={open ? undefined : -1} data-testid={shown.link.label === 'Show Answer' ? 'lesson-show-answer' : 'lesson-next-hint'} onClick={shown.link.press}>{shown.link.label}</button> : null}
      </div>
      <div ref={keys} className="sx-foot-bar-keys">{children}</div>
    </div>
  )
}

/** A small block for each test. The results say the same in words. */
function Marks({ marks }: { marks: PageMarks }) {
  return <span className="sx-foot-bar-marks" aria-hidden="true">{marks.map((mark, i) => <i key={i} data-mark={mark === null ? undefined : mark ? 'pass' : 'not-yet'} style={{ '--n': i } as CSSProperties} />)}</span>
}
