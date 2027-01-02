// The robot as it stands in a lesson: what it says and when it is still, how it gets there, and what it does meanwhile. It
// knows nothing of React. Robot.tsx tells it what to say, and hears from it what to show.
import type { PageDoc } from '@syntax-platform/course'
import { aloud, type AloudSentence } from '@syntax-platform/course/aloud'
import { prefersReducedMotion } from '../../core/theme/reducedMotion'
import type { Pace } from '../../settings/settingsModel'
import { playLessonSound } from '../screen/sound'
import { hasCome, inHand, whoComes } from './flight'
import { liftOf } from './lift'
import type { Once, Sign } from './moves'
import { hasEdge, readerOf } from './reader'
import { speakerOf, tellingOf } from './speaker'
import { standRobot } from './stage'
import { onNote, openNote } from './told'

/** What the lesson is at. It is asked for each time it matters, so it is never an old one. */
export interface Now { courseId: string; page: PageDoc | undefined; /** Changes with each page that is turned to. */ turn: string; working: boolean; /** It may be heard. */ talks: boolean; pace: Pace; sounds: boolean }
/** It speaks, or was made to wait in the middle of it, or has nothing to say. */
export type Speaking = 'speaks' | 'paused' | null
export interface ActorParts {
  canvas: HTMLCanvasElement
  /** What a hand takes it by. */
  press: HTMLElement
  /** What goes up and down with it. */
  lifted: HTMLElement
  /** The page that is read, as it stands on the screen. */
  sheet: () => HTMLElement | null | undefined
  /** What it remembers: that it has come in, and the pages it has read to the end. */
  life: { met: boolean; read: Set<string> }
  now: () => Now
  /** It has come in. */
  onStands: () => void
  onSpeaking: (speaking: Speaking) => void
  /** What it says just now that is not on the page. */
  onTold: (told: string | undefined) => void
  /** The page goes on over its head, so what it says is shown beside it. */
  onUnder: (under: boolean) => void
  /** How loud it is just now, from 0 to 1. */
  onLoud: (loud: number) => void
}

/** After a page is read it listens for an answer this long. */
const LISTENS_MS = 9000
/** It comes down deep into its knees, and has breath to speak again after this long. */
const UP_MS = 800
/** In the air it cannot speak yet, and looks again this often whether it has landed. */
const LANDED_MS = 120
/** As many words as are taken in at a look. */
const AT_A_LOOK = 30
/** A sentence this short stands there whole. */
const WHOLE = 56
const FEW = 3
/** What a hand does on the page it looks at, and this long after. */
const WATCHES_MS = 1500
/** Words that have moved are looked for again once they have stood still this long. */
const STANDS_MS = 250
/** What its bubble shows of a sentence that is not on the page: the sum it has for it, or the few words it is at. */
export function toldOf(sentence: AloudSentence | undefined, at: number): string | undefined {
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

export function actorOf({ canvas, press, lifted, sheet, life, now, onStands, onSpeaking, onTold, onUnder, onLoud }: ActorParts) {
  const calm = prefersReducedMotion()
  const speaker = speakerOf(), lift = liftOf(lifted)
  /** Counts up with each thing said or stopped: what was asked for before that is nobody's any more. */
  let asked = 0
  let [timer, listens] = [0, 0]
  let says: 'page' | 'reply' = 'page'
  let leaving = new AbortController()
  /** It is in the air: on its way here, or thrown. */
  let isAway = false
  /** When it is on its feet again after it came down. */
  let stoodUp = 0
  let speaking: Speaking = null
  const speaks = (next: Speaking) => { speaking = next; onSpeaking(next) }
  /** Looks for what it reads on the page, now or again. */
  let finds = () => {}
  let found = 0
  const findsSoon = () => { window.clearTimeout(found); found = window.setTimeout(() => { if (speaking && !isAway) finds() }, STANDS_MS) }
  /** Where a hand is at work on the page, and when it last was. */
  let hand = { x: 0, y: 0, when: -Infinity }
  let foot: DOMRect
  let watched = 0
  /** Forgets the touch it waits for. */
  let waiting = () => {}
  speaker.paced(Number(now().pace))

  /** It is on its way here already, falling. */
  const coming = life.met ? null : whoComes()
  const stand = standRobot(canvas, !life.met && !calm, dt => {
    const said = speaker.now(), { moves } = stand
    if (calm) { if (lift.to !== lift.at) lift.stands(lift.to) } else if (lift.step(dt)) moves.rides(lift.at / canvas.clientHeight * 150)
    if (said && speaker.held) moves.does('wait')
    else if (said) {
      moves.does('talk')
      moves.hears(said.loud, said.broad)
      reader.at(said)
      const told = toldOf(speaker.sentence(), said.word)
      // The reply's own title stands beside it and says as much as a word or two would.
      onTold(says === 'reply' && told && told.split(' ').length <= FEW ? undefined : told)
      onLoud(calm ? 0.5 : said.loud)
    } else {
      moves.does(now().working ? 'think' : performance.now() < listens ? 'listen' : 'rest')
      moves.looksAt(performance.now() - hand.when < WATCHES_MS ? stand.aimAt(hand.x, hand.y, foot) : null)
    }
    return (!!said && !speaker.held) || lift.at !== lift.to
  }, coming?.moves)
  stand.moves.calmly(calm)
  const reader = readerOf(canvas, stand, lift, calm)

  const hush = () => {
    asked += 1
    leaving.abort()
    window.clearTimeout(timer)
    window.clearTimeout(found)
    speaker.stop()
    reader.closes()
    speaks(null)
    onTold(undefined)
    stand.wake()
  }
  /** Nothing more to read: it comes down to the lesson's button. */
  const rests = () => { lift.goes(0, 0); stand.wake() }
  const plays = (act: Once) => { stand.moves.plays(act); stand.wake() }

  const say = (sentences: readonly AloudSentence[], what: 'page' | 'reply', after: number) => {
    hush()
    says = what
    if (what === 'reply') rests()
    leaving = new AbortController()
    const mine = asked, due = performance.now() + after, telling = tellingOf(sentences, now().courseId, leaving.signal)
    const ends = (how: 'done' | 'blocked') => {
      hush()
      if (how === 'blocked') {
        rests()
        // No sound before the first touch. It waves, and begins with that.
        plays('hello')
        const touched = (event: Event) => { leaves(); if (!(event.target instanceof Element && event.target.closest('.sx-robot'))) say(sentences, what, 0) }
        const leaves = () => { for (const kind of ['pointerup', 'keydown']) window.removeEventListener(kind, touched, true) }
        for (const kind of ['pointerup', 'keydown']) window.addEventListener(kind, touched, true)
        waiting = leaves
        return
      }
      if (what === 'reply') return rests()
      life.read.add(now().turn)
      const note = openNote()
      if (note) return say(aloud(note), 'reply', 250)
      rests()
      listens = performance.now() + LISTENS_MS
      window.setTimeout(stand.wake, LISTENS_MS + 50)
    }
    const begins = () => {
      if (!canvas.clientWidth) return
      // It speaks once it has landed.
      if (isAway || performance.now() < stoodUp) { timer = window.setTimeout(begins, LANDED_MS); return }
      finds = () => {
        const { page } = now(), on = sheet()
        // Of a reply only what it points at is on the page: its words are not.
        if (page && (what === 'page' || sentences.some(({ point }) => point))) reader.opens(on, page, what === 'page' ? sentences : sentences.map(one => (one.extra ? one : { ...one, words: [] })))
      }
      const on = sheet()
      if (on) onUnder(!hasEdge(canvas.getBoundingClientRect(), on.getBoundingClientRect(), stand))
      finds()
      speaks('speaks')
      speaker.say(telling, ends)
      stand.wake()
    }
    void telling.recording(0).then(first => {
      if (mine !== asked) return
      if (!first || !now().talks) return rests()
      timer = window.setTimeout(begins, Math.max(0, due - performance.now()))
    })
  }

  /** Where it cannot be seen it cannot be made quiet either, so it says nothing there. */
  const sizes = () => {
    if (!canvas.clientWidth) return hush()
    stand.size(canvas.clientWidth, canvas.clientHeight)
    // The words stand elsewhere now, so the marks go and the voice goes on.
    reader.sized()
    findsSoon()
    lift.stands(0)
  }
  const sized = new ResizeObserver(sizes)
  sized.observe(canvas)
  sizes()

  const sounds = (cue: 'lift' | 'drop') => playLessonSound(cue, now().sounds)
  /** What it comes down on gives way under it. */
  const shakes = () => { if (!calm) canvas.closest('.sx-lesson-shelf, .sx-foot-bar')?.animate?.([{ transform: 'none' }, { transform: 'translateY(7px)', offset: 0.16, easing: 'ease-in-out' }, { transform: 'translateY(-2px)', offset: 0.52, easing: 'ease-in-out' }, { transform: 'none' }], { duration: 380, easing: 'ease-out', composite: 'add' }) }
  const meets = () => { life.met = true; onStands() }
  let met = 0
  if (coming) {
    isAway = true
    stand.lends(true)
    coming.lands(canvas, () => { hasCome(); isAway = false; stoodUp = performance.now() + UP_MS; stand.lends(false); stand.moves.plays('land'); shakes(); sounds('drop'); meets() })
  } else {
    if (!life.met && !calm) stand.moves.plays('enter')
    met = window.setTimeout(meets, life.met || calm ? 0 : 900)
  }
  const handed = calm ? () => {} : inHand(press, canvas, {
    stand, hits: hard => { if (hard > 0.25) sounds('drop') },
    away(next) {
      isAway = next
      speaker.holds(next || !now().talks || speaking === 'paused')
      reader.closes()
      if (!next) { shakes(); findsSoon() }
      sounds(next ? 'lift' : 'drop')
      stand.wake()
    },
  })
  const watches = (event: PointerEvent) => {
    if (!event.buttons || event.target instanceof Node && lifted.contains(event.target)) return
    if (performance.now() - hand.when > WATCHES_MS) foot = canvas.getBoundingClientRect()
    hand = { x: event.clientX, y: event.clientY, when: performance.now() }
    window.clearTimeout(watched)
    watched = window.setTimeout(stand.wake, WATCHES_MS + 50)
    stand.wake()
  }
  for (const kind of ['pointerdown', 'pointermove'] as const) window.addEventListener(kind, watches, { passive: true, capture: true })
  stand.wake()
  const noted = onNote(text => { if (now().talks) say(aloud(text), 'reply', 120) })

  return {
    /** Says these `after` so many ms, in place of whatever it says now. A page is read: it looks at each word. A reply only points. */
    say, plays, wake: stand.wake,
    stops() { hush(); rests() },
    /** In the middle of it, it waits, and goes on from the same place. */
    pauses() {
      if (!speaking) return
      const waits = speaking === 'speaks'
      if (waits) { stand.moves.toYou(false); stand.moves.looksAt(null) }
      speaks(waits ? 'paused' : 'speaks')
      speaker.holds(waits || isAway, () => speaks('paused'))
      stand.wake()
    },
    /** Shows on its face what a press on it would do. */
    shows(sign: Sign) { stand.moves.shows(sign); stand.wake() },
    paced(pace: Pace) { speaker.paced(Number(pace)) },
    end() { for (const kind of ['pointerdown', 'pointermove'] as const) window.removeEventListener(kind, watches, true); window.clearTimeout(watched); window.clearTimeout(met); coming?.stays(canvas); handed(); waiting(); noted(); sized.disconnect(); hush(); reader.end(); speaker.end(); stand.end() },
  }
}
export type Actor = ReturnType<typeof actorOf>
