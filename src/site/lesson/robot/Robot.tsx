// Our robot in a lesson. It stands on its keys by the page, reads it, looks at what it reads, points and draws round what
// it speaks of, turns to you for what is not on the page, and says what comes of an answer. It is fetched after the lesson
// is on the screen; RobotPlace.tsx keeps its room.
import { useEffect, useRef, useState, type RefObject } from 'react'
import type { PageDoc } from '@syntax-platform/course'
import { aloud, pageAloud, saidOf, type AloudSentence } from '@syntax-platform/course/aloud'
import { allAloud, momentOfAnswer, saidAt } from '@syntax-platform/course/moments'
import { prefersReducedMotion } from '../../core/theme/reducedMotion'
import { siteLessonTypes } from '../../course/lessonTypes'
import type { Pace } from '../../settings/settingsModel'
import { playLessonSound } from '../screen/sound'
import type { NoteWords } from '../screen/Note'
import { hasCome, inHand, whoComes } from './flight'
import { liftOf } from './lift'
import { hasEdge, readerOf } from './reader'
import { Rich } from '../parts/core/Rich'
import { RobotKeys, type Voice } from './RobotKeys'
import { soon, speakerOf, tellingOf, type Speaker } from './speaker'
import { standRobot, type Standing } from './stage'
import { onNote, openNote } from './told'

/** What it remembers from page to page. */
export interface RobotLife { met: boolean; /** Right answers in a row, each at once. */ row: number; /** The pages it has read. */ read: Set<string>; /** What it answered to last. */ said: string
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
}

/** The page has come in by then, and a move has begun before it speaks of it. */
const [PAGE_MS, REPLY_MS, LISTENS_MS] = [460, 420, 9000]

/** A second answer that comes this soon after the first was not thought about. */
const GUESS_MS = 2400

/** Said, and printed nowhere. */
const greeting = (page: PageDoc, hello: string): AloudSentence[] => (page.aloud?.some(({ when }) => when === 'hello') ? saidAt('hello', page) : aloud(hello)).map(sentence => ({ ...sentence, extra: true, rest: 450 }))

/** As many words as are taken in at a look. */
const AT_A_LOOK = 30
/** A sentence this short stands there whole. */
const WHOLE = 56
/** What its bubble shows of a sentence that is not on the page: the sum it has for it, or the few words it is at. */
function toldOf(sentence: AloudSentence | undefined, at: number): string | undefined {
  if (!sentence?.extra) return undefined
  if (sentence.board) return sentence.board
  const all = sentence.words.map(({ seen }) => seen).join(' ')
  if (all.length <= WHOLE) return all
  const parts: { text: string; to: number }[] = []
  sentence.words.forEach(({ seen }, n) => {
    const last = parts.at(-1)
    if (last && last.text.length + seen.length < AT_A_LOOK) Object.assign(last, { text: `${last.text} ${seen}`, to: n })
    else parts.push({ text: seen, to: n })
  })
  return parts.find(({ to }) => at <= to)?.text
}

interface Body { stand: Standing; speaker: Speaker; say: (sentences: readonly AloudSentence[], on: 'page' | 'reply', after: number) => void; hush: () => void; rests: () => void }

export default function Robot(props: RobotProps) {
  const { lesson, life, courseId, page, next, turn, words, saying, verdict, misses, last, missed, working, ended, talks, onTalks, pace, hello, away, onGone } = props
  const canvas = useRef<HTMLCanvasElement>(null)
  const press = useRef<HTMLButtonElement>(null)
  const lifted = useRef<HTMLDivElement>(null)
  const now = useRef(props)
  now.current = props
  const [speaking, setSpeaking] = useState(false)
  const [canRead, setCanRead] = useState(false)
  const [stands, setStands] = useState(life.met)
  /** What it says just now that is not on the page. */
  const [told, setTold] = useState<string | undefined>()
  /** The page goes on over its head, so its words are beside it. */
  const [under, setUnder] = useState(false)
  const voice = useRef<Voice>(null)
  const body = useRef<Body | null>(null)

  useEffect(() => {
    const on = canvas.current!
    const calm = prefersReducedMotion()
    const speaker = speakerOf(), lift = liftOf(lifted.current!)
    let [asked, timer, line, listens] = [0, 0, -1, 0]
    let reading = false
    let replies = false
    let leaving = new AbortController()
    /** It is in the air: on its way here, or thrown. */
    let isAway = false
    speaker.paced(Number(now.current.pace))

    /** It is on its way here already, falling. */
    const coming = life.met ? null : whoComes()
    const stand = standRobot(on, !life.met && !calm, dt => {
      const said = speaker.now(), { moves } = stand
      if (calm) { if (lift.to !== lift.at) lift.stands(lift.to) } else if (lift.step(dt)) moves.rides(lift.at / on.clientHeight * 150)
      if (said && speaker.held) moves.does('wait')
      else if (said) {
        moves.does('talk')
        moves.hears(said.loud, said.broad)
        if (reading) reader.at(said)
        if (said.line !== line) line = said.line
        const tells = toldOf(speaker.sentence(), said.word)
        // The reply's own title stands beside it and says as much as a word or two would.
        setTold(replies && tells && tells.split(' ').length <= 3 ? undefined : tells)
        voice.current?.(calm ? 0.5 : said.loud)
      } else moves.does(now.current.working ? 'think' : performance.now() < listens ? 'listen' : 'rest')
      return (!!said && !speaker.held) || lift.at !== lift.to
    }, coming?.moves)
    stand.moves.calmly(calm)
    const reader = readerOf(on, stand, lift, calm)

    const hush = () => {
      asked += 1
      line = -1
      leaving.abort()
      window.clearTimeout(timer)
      speaker.stop()
      reader.closes()
      reading = false
      setSpeaking(false)
      setTold(undefined)
      stand.wake()
    }
    /** Nothing more to read: it comes down to the lesson's button. */
    const rests = () => { lift.goes(0, 0); stand.wake() }
    const say = (sentences: readonly AloudSentence[], what: 'page' | 'reply', after: number) => {
      hush()
      replies = what === 'reply'
      if (replies) rests()
      leaving = new AbortController()
      const mine = asked, due = performance.now() + after, telling = tellingOf(sentences, now.current.courseId, leaving.signal)
      void telling.recording(0).then(first => {
        if (mine !== asked) return
        if (!first || !now.current.talks) return rests()
        const begins = () => {
          if (!on.clientWidth) return
          // It speaks once it has landed.
          if (isAway) { timer = window.setTimeout(begins, 120); return }
          const doc = now.current.page
          reading = what === 'page'
          const page = lesson.current?.querySelector<HTMLElement>('[data-stand=here] .sx-lesson-page')
          if (page) setUnder(!hasEdge(on.getBoundingClientRect(), page.getBoundingClientRect(), stand))
          if (reading && doc) reader.opens(page, doc, sentences)
          setSpeaking(true)
          speaker.say(telling, how => {
            hush()
            if (how === 'done') {
              const note = what === 'page' && openNote()
              if (what === 'page') life.read.add(now.current.turn)
              if (note) return say(aloud(note), 'reply', 250)
              rests()
              if (what === 'page') { listens = performance.now() + LISTENS_MS; window.setTimeout(stand.wake, LISTENS_MS + 50) }
              return
            }
            rests()
            // No sound before the first touch. It waves, and begins with that.
            stand.moves.plays('hello'); stand.wake()
            const touched = (event: Event) => { leaves(); if (!(event.target instanceof Element && event.target.closest('.sx-robot'))) say(sentences, what, 0) }
            const leaves = () => { for (const kind of ['pointerup', 'keydown']) window.removeEventListener(kind, touched, true) }
            for (const kind of ['pointerup', 'keydown']) window.addEventListener(kind, touched, true)
            waiting = leaves
          })
          stand.wake()
        }
        timer = window.setTimeout(begins, Math.max(0, due - performance.now()))
      })
    }
    let waiting = () => {}

    /** Where it cannot be seen it cannot be made quiet either, so it says nothing there. */
    const sizes = () => {
      if (!on.clientWidth) return hush()
      stand.size(on.clientWidth, on.clientHeight)
      // The words stand elsewhere now, so the marks go and the voice goes on.
      reader.sized()
      lift.stands(0)
    }
    const sized = new ResizeObserver(sizes)
    sized.observe(on)
    sizes()
    const sounds = (cue: 'lift' | 'drop') => playLessonSound(cue, now.current.sounds)
    const meets = () => { life.met = true; setStands(true) }
    let met = 0
    if (coming) {
      isAway = true
      stand.lends(true)
      coming.lands(on, () => { hasCome(); isAway = false; stand.lends(false); stand.moves.plays('land'); sounds('drop'); meets() })
    } else {
      if (!life.met && !calm) stand.moves.plays('enter')
      met = window.setTimeout(meets, life.met || calm ? 0 : 900)
    }
    const handed = calm ? () => {} : inHand(press.current!, on, {
      stand, hits: hard => { if (hard > 0.25) sounds('drop') },
      away(next) { isAway = next; speaker.holds(next || !now.current.talks); reader.closes(); sounds(next ? 'lift' : 'drop'); stand.wake() },
    })
    stand.wake()
    body.current = { stand, speaker, say, hush, rests }
    const noted = onNote(text => { if (now.current.talks) say(aloud(text), 'reply', 120) })
    return () => { window.clearTimeout(met); coming?.stays(on); handed(); waiting(); noted(); sized.disconnect(); hush(); reader.end(); speaker.end(); stand.end(); body.current = null }
  }, [lesson, life])

  /** What it has to say to this answer, or to this hint. It is worked out once. */
  const replied = useRef<AloudSentence[]>([])
  const lastPage = useRef(page)
  if (page) lastPage.current = page
  const answerTo = ({ tone, body }: NoteWords, verdict: string | undefined): AloudSentence[] => {
    if (!page || tone === 'quiet' || !verdict) return aloud(body)
    const turn = life.spoken++, now = performance.now()
    if (verdict === 'shown') return saidAt('shown', page, { reply: body, turn })
    const right = verdict === 'right', wrongHere = right ? misses : misses - 1
    const moment = momentOfAnswer(right, { wrongHere, missedInLesson: missed, wrongEver: life.wrong, last, guesses: now - life.wrongAt < GUESS_MS })
    if (!right) { life.wrong += 1; life.wrongAt = now }
    return saidAt(moment, page, { reply: body, turn })
  }

  // A page is read when it comes, once. Coming back to it, it is read when asked.
  useEffect(() => {
    if (ended) return
    const sentences = page ? [...(life.read.size || life.met && !whoComes() ? [] : greeting(page, hello)), ...pageAloud(page)] : []
    setCanRead(false)
    const { say, hush, rests } = body.current!
    if (!sentences.length || life.read.has(turn)) { hush(); rests() }
    else say(sentences, 'page', life.met || whoComes() ? PAGE_MS : PAGE_MS + 1100)
    if (!sentences.length) return
    const left = new AbortController()
    void tellingOf(sentences, courseId, left.signal).recording(0).then(first => {
      if (left.signal.aborted) return
      setCanRead(!!first)
      // What it may answer with, and then the next page.
      if (first) soon([...allAloud(page!, siteLessonTypes), ...next ? pageAloud(next).map(saidOf) : []], courseId, left.signal)
    })
    return () => left.abort()
    // Only another page is read anew.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [turn, ended])

  useEffect(() => {
    if (!saying || !words || life.said === saying) return
    life.said = saying
    const { stand, say, hush, rests } = body.current!
    replied.current = answerTo(words, verdict)
    if (verdict === 'right') {
      life.row = misses ? 0 : life.row + 1
      stand.moves.plays(misses ? 'atLast' : life.row % 3 === 0 ? 'great' : 'right')
    } else if (verdict === 'wrong') { life.row = 0; stand.moves.plays('wrong') }
    stand.wake()
    if (now.current.talks) say(replied.current, 'reply', REPLY_MS)
    else { hush(); rests() }
    // One thing said is one reply.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [saying])

  useEffect(() => {
    if (!ended) return
    const { stand, say, hush, rests } = body.current!
    hush()
    rests()
    stand.moves.plays('finish')
    stand.wake()
    if (now.current.talks && lastPage.current) say(saidAt('finished', lastPage.current), 'reply', REPLY_MS * 2)
  }, [ended])
  useEffect(() => { body.current?.stand.wake() }, [working])
  useEffect(() => { body.current?.speaker.paced(Number(pace)) }, [pace])
  useEffect(() => { if (!talks) { const { hush, rests } = body.current!; hush(); rests() } }, [talks])
  useEffect(() => {
    if (!away) return
    const { stand, hush, rests } = body.current!
    hush()
    rests()
    stand.moves.plays('leave')
    stand.wake()
    const timer = window.setTimeout(onGone, prefersReducedMotion() ? 0 : 1180)
    return () => window.clearTimeout(timer)
  }, [away, onGone])

  const heard = speaking && talks
  /** From the beginning: the reply that stands there, or else the page. */
  const tells = () => {
    now.current = { ...now.current, talks: true }
    if (!talks) onTalks(true)
    const { stand, say } = body.current!
    if (words && saying) return say(replied.current, 'reply', 0)
    if (page && canRead) return say(pageAloud(page), 'page', 0)
    stand.moves.plays('hello')
    stand.wake()
  }
  const stops = () => { const { hush, rests } = body.current!; hush(); rests() }
  const label = heard ? 'Stop' : canRead && !ended ? 'Read This Page' : 'Say Hello'
  return (
    <div ref={lifted} className="sx-robot-lift">
      {told ? <div className="sx-robot-says" data-under={under || undefined} aria-hidden="true"><b key={told}><Rich text={told} /></b></div> : null}
      <button ref={press} type="button" className="sx-robot-press" aria-label={label} title={label} data-testid="lesson-robot" data-speaking={heard || undefined}
        onPointerDown={event => event.preventDefault()} onClick={heard ? stops : tells}>
        <canvas ref={canvas} aria-hidden="true" />
      </button>
      {stands && !ended ? <RobotKeys talks={talks} speaking={heard} silent={!canRead && !speaking} tells={!!told} voice={voice} onTalks={talks ? () => onTalks(false) : tells} onAgain={tells} /> : null}
    </div>
  )
}
