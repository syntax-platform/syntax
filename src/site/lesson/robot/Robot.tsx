// Our robot in a lesson. It stands on its keys by the page, says the page's own line when it opens, points and draws round
// what it speaks of, and says what comes of an answer. It never reads the page out. It is fetched after the lesson
// is on the screen; RobotPlace.tsx keeps its room.
import { useEffect, useRef, useState, type RefObject } from 'react'
import type { PageDoc } from '@syntax-platform/course'
import { aloud, ownLine, pageAloud, saidOf, type AloudSentence } from '@syntax-platform/course/aloud'
import { allAloud, isStuck, momentOfAnswer, saidAt } from '@syntax-platform/course/moments'
import { prefersReducedMotion } from '../../core/theme/reducedMotion'
import { siteLessonTypes } from '../../course/lessonTypes'
import type { Pace } from '../../settings/settingsModel'
import type { NoteWords } from '../screen/Note'
import { actorOf, type Actor, type Speaking } from './actor'
import { whoComes } from './flight'
import { Rich } from '../parts/core/Rich'
import { RobotKeys, type Voice } from './RobotKeys'
import { soon, tellingOf } from './speaker'

/** What it remembers from page to page. */
export interface RobotLife { met: boolean; /** Right answers in a row, each at once. */ row: number; /** The pages it has read. */ read: Set<string>; /** The pages where it asked its question back by itself. */ helped: Set<string>; /** What it answered to last. */ said: string
  /** Wrong answers in this lesson, when the last one was given, and how many answers it has spoken of. */
  wrong: number; wrongAt: number; spoken: number }
export interface RobotProps {
  lesson: RefObject<HTMLElement | null>
  life: RobotLife
  courseId: string
  page: PageDoc | undefined
  /** The page after it, so its words are made before they are needed. */
  next: PageDoc | undefined
  /** Changes with each page that is turned to. */
  turn: string
  /** What the lesson says now, and a name for that which changes with each thing said. */
  words: NoteWords | null
  saying: string
  verdict: string | undefined
  /** How often this page was answered wrong. */
  misses: number
  /** Nothing is left to answer after this, and how many questions were missed, this time or before. */
  last: boolean
  missed: number
  working: boolean
  ended: boolean
  /** It may be heard. That it is muted is remembered. */
  talks: boolean
  onTalks: (talks: boolean) => void
  pace: Pace
  /** What it says before the first page. */
  hello: string
  sounds: boolean
  /** Put away: it goes, and says when it is gone. */
  away: boolean
  onGone: () => void
  /** The page's help is open under it, and how to open it. */
  helping: boolean
  onHelp: () => void
}

/** The page has come in by then, and a move has begun before it speaks of it. */
const [PAGE_MS, REPLY_MS] = [460, 420]

/** A second answer that comes this soon after the first was not thought about. */
const GUESS_MS = 2400

/** Said before the first page of a lesson that has no line of its own. */
const greeting = (page: PageDoc, hello: string): AloudSentence[] => (page.say ? [] : ownLine(hello).map(sentence => ({ ...sentence, rest: 450 })))

export default function Robot(props: RobotProps) {
  const { lesson, life, courseId, page, next, turn, words, saying, verdict, misses, last, missed, working, ended, talks, onTalks, pace, hello, away, onGone, helping, onHelp } = props
  const canvas = useRef<HTMLCanvasElement>(null)
  const press = useRef<HTMLButtonElement>(null)
  const lifted = useRef<HTMLDivElement>(null)
  const now = useRef(props)
  now.current = props
  const [speaking, setSpeaking] = useState<Speaking>(null)
  const [hovered, setHovered] = useState(false)
  const [voiced, setVoiced] = useState(false)
  const [stands, setStands] = useState(() => life.met || !!whoComes())
  /** What it says just now that is not on the page. */
  const [told, setTold] = useState<string | undefined>()
  /** The page goes on over its head, so its words are beside it. */
  const [under, setUnder] = useState(false)
  const voice = useRef<Voice>(null)
  const actor = useRef<Actor | null>(null)

  useEffect(() => {
    const made = actor.current = actorOf({
      canvas: canvas.current!, press: press.current!, lifted: lifted.current!, life, now: () => now.current,
      sheet: () => lesson.current?.querySelector<HTMLElement>('[data-stand=here] .sx-lesson-page'),
      onStands: () => setStands(true), onSpeaking: setSpeaking, onTold: setTold, onUnder: setUnder, onLoud: loud => voice.current?.(loud),
    })
    return () => { made.end(); actor.current = null }
  }, [lesson, life])

  /** What it has to say to this answer, or to this hint. It is worked out once. */
  const replied = useRef<AloudSentence[]>([])
  const lastPage = useRef(page)
  if (page) lastPage.current = page
  const answerTo = ({ tone, body }: NoteWords, verdict: string | undefined): AloudSentence[] => {
    if (page?.help && body === page.help.ask) return saidAt('help', page)
    if (!page || tone === 'quiet' || !verdict) return aloud(body)
    const spoken = life.spoken++, now = performance.now()
    if (verdict === 'shown') return saidAt('shown', page, { reply: body, turn: spoken })
    const right = verdict === 'right', wrongHere = right ? misses : misses - 1
    const moment = momentOfAnswer(right, { wrongHere, missedInLesson: missed, wrongEver: life.wrong, last, guesses: now - life.wrongAt < GUESS_MS })
    if (!right) { life.wrong += 1; life.wrongAt = now }
    // Parts to press light up once somebody asks for help, so that question is not asked before.
    const stuck = isStuck(moment, { wrongHere }) && !page.help?.pick && !life.helped.has(turn)
    if (stuck) life.helped.add(turn)
    return saidAt(moment, page, { reply: body, turn: spoken, stuck })
  }

  const opening = page ? pageAloud(page) : []
  // What a page has to say is said when it comes, once. Coming back to it, it is said when asked.
  useEffect(() => {
    if (ended) return
    const sentences = page ? [...(life.read.size || life.met && !whoComes() ? [] : greeting(page, hello)), ...opening] : []
    setVoiced(false)
    if (!sentences.length || life.read.has(turn)) actor.current!.stops()
    else actor.current!.say(sentences, 'page', life.met || whoComes() ? PAGE_MS : PAGE_MS + 1100)
    if (!page) return
    const left = new AbortController()
    void tellingOf(sentences.length ? sentences : saidAt('right', page), courseId, left.signal).recording(0).then(first => {
      if (left.signal.aborted) return
      setVoiced(!!first)
      // What it may answer with, and then the next page.
      if (first) soon([...allAloud(page, siteLessonTypes), ...next ? pageAloud(next).map(saidOf) : []], courseId, left.signal)
    })
    return () => left.abort()
    // Only another page is read anew.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [turn, ended])

  useEffect(() => {
    if (!saying || !words || life.said === saying) return
    life.said = saying
    const { say, stops, plays } = actor.current!
    replied.current = answerTo(words, verdict)
    if (verdict === 'right') {
      life.row = misses ? 0 : life.row + 1
      plays(misses ? 'atLast' : life.row % 3 === 0 ? 'great' : 'right')
    } else if (verdict === 'wrong') { life.row = 0; plays('wrong') }
    if (now.current.talks) say(replied.current, 'reply', REPLY_MS)
    else stops()
    // One thing said is one reply.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [saying])

  useEffect(() => {
    if (!ended) return
    const { say, stops, plays } = actor.current!
    stops()
    plays('finish')
    if (now.current.talks && lastPage.current) say(saidAt('finished', lastPage.current), 'reply', REPLY_MS * 2)
  }, [ended])
  useEffect(() => { actor.current?.wake() }, [working])
  useEffect(() => { actor.current?.paced(pace) }, [pace])
  useEffect(() => { if (!talks) actor.current!.stops() }, [talks])
  useEffect(() => {
    if (!away) return
    const { stops, plays } = actor.current!
    stops()
    plays('leave')
    const timer = window.setTimeout(onGone, prefersReducedMotion() ? 0 : 1180)
    return () => window.clearTimeout(timer)
  }, [away, onGone])

  const heard = talks ? speaking : null
  const sign = heard === 'paused' ? 'play' : heard && hovered ? 'pause' : null
  useEffect(() => { actor.current?.shows(sign) }, [sign])
  /** A press on it after a wrong answer opens the page's help, as the Hint button does. */
  const helps = !!page?.help && !helping && misses > 0 && verdict !== 'right' && verdict !== 'shown'
  const unmutes = () => {
    now.current = { ...now.current, talks: true }
    if (!talks) onTalks(true)
  }
  /** From the beginning: the reply that stands there, or else the page's line. */
  const tells = () => {
    unmutes()
    const { say, plays } = actor.current!
    if (words && saying) return say(replied.current, 'reply', 0)
    if (opening.length && voiced) return say(opening, 'page', 0)
    plays('hello')
  }
  const again = voiced && (!!(words && saying) || opening.length > 0)
  const pressed = () => {
    if (heard) return actor.current!.pauses()
    if (helps) onHelp()
    else tells()
  }
  const label = heard ? (heard === 'paused' ? 'Go On' : 'Pause') : helps ? 'Ask for Help' : again && !ended ? 'Say That Again' : 'Say Hello'
  return (
    <div ref={lifted} className="sx-robot-lift">
      {told && !helping ? <div className="sx-robot-says" data-under={under || undefined} aria-hidden="true"><b key={told}><Rich text={told} /></b></div> : null}
      <button ref={press} type="button" className="sx-robot-press" aria-label={label} title={label} data-testid="lesson-robot" data-speaking={heard ?? undefined}
        onPointerEnter={({ pointerType }) => setHovered(pointerType === 'mouse')} onPointerLeave={() => setHovered(false)}
        onPointerDown={event => event.preventDefault()} onClick={pressed}>
        <canvas ref={canvas} aria-hidden="true" />
      </button>
      {stands && !ended ? <RobotKeys talks={talks} speaking={heard === 'speaks'} silent={!again && !speaking} tells={!!told} voice={voice} onTalks={talks ? () => onTalks(false) : tells} onAgain={tells} /> : null}
    </div>
  )
}
