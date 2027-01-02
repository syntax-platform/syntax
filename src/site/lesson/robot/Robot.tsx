// Our robot in a lesson. It stands by the lesson's button, reads the page, looks at what it reads, points and draws round
// what it speaks of, and says what comes of an answer. Pressed, it reads again, or is quiet. It is fetched after the
// lesson is on the screen; RobotPlace.tsx keeps its room.
import { useEffect, useRef, useState, type RefObject } from 'react'
import { VolumeX } from 'lucide-react'
import type { PageDoc } from '@syntax-platform/course'
import { aloud, pageAloud, type AloudSentence } from '@syntax-platform/course/aloud'
import { logWarn } from '../../core/log'
import { prefersReducedMotion } from '../../core/theme/reducedMotion'
import type { NoteWords } from '../screen/Note'
import { boxOf, inkOn, quiet, type Box, type Ink } from './ink'
import { linesOf, speakerOf, type Line, type Speaker } from './speaker'
import { standRobot, type Standing } from './stage'
import { onNote, openNote } from './told'
import { placesOf, pointsAt, wordsOn } from './words'

/** What it remembers from page to page. */
export interface RobotLife { met: boolean; /** Right answers in a row, each at once. */ row: number; /** The pages it has read. */ read: Set<string>; /** What it answered to last. */ said: string }
export interface RobotProps {
  lesson: RefObject<HTMLElement | null>
  life: RobotLife
  page: PageDoc | undefined
  /** Changes with each page that is turned to. */
  turn: string
  /** What the lesson says now, and a name for that which changes with each thing said. */
  words: NoteWords | null
  saying: string
  verdict: string | undefined
  /** How often this page was answered wrong. */
  misses: number
  working: boolean
  ended: boolean
  /** It may be heard. */
  talks: boolean
  onTalks: (talks: boolean) => void
  /** Put away: it goes, and says when it is gone. */
  away: boolean
  onGone: () => void
}

/** The page has come in by then, and a move has begun before it speaks of it. */
const [PAGE_MS, REPLY_MS, LISTENS_MS] = [460, 420, 9000]
/** It looks up from the page at you between two sentences. */
const LOOKS_UP = 2
/** Somebody who scrolls is left alone this long. */
const LEAVES_MS = 5000

interface Scene { from: DOMRect; on: DOMRect; words: ({ range: Range; box: Box } | null)[][]; shows: Map<number, { rings?: Box; looks?: Box }>[] }

const title = (words: NoteWords) => (words.tone === 'shown' ? "Here's the answer." : `${words.title[0]}${words.title.slice(1).toLowerCase()}.`)
const replyAloud = (words: NoteWords): AloudSentence[] => [...(words.tone === 'quiet' ? [] : aloud(title(words))), ...aloud(words.body)]

export default function Robot(props: RobotProps) {
  const { lesson, life, page, turn, words, saying, verdict, misses, working, ended, talks, onTalks, away, onGone } = props
  const canvas = useRef<HTMLCanvasElement>(null)
  const now = useRef(props)
  now.current = props
  const [speaking, setSpeaking] = useState(false)
  const [canRead, setCanRead] = useState(false)
  const [stands, setStands] = useState(life.met)
  const body = useRef<{ stand: Standing; speaker: Speaker; say: (sentences: readonly AloudSentence[], on: 'page' | 'reply', after: number) => void; hush: () => void } | null>(null)

  useEffect(() => {
    const on = canvas.current!
    const calm = prefersReducedMotion()
    const speaker = speakerOf()
    let ink: Ink | null = null, scene: Scene | null = null, box = on.getBoundingClientRect()
    let [asked, timer, line, word, listens] = [0, 0, -1, -2, 0]
    let reading = false
    /** The page was scrolled since it was measured, and when a person last did that. */
    let [moved, touched] = [false, -1e6]

    /** Everything is measured once, before the voice begins: nothing on the page moves while it is read. */
    const look = (lines: readonly Line[]) => {
      const here = lesson.current?.querySelector<HTMLElement>('[data-stand=here] .sx-lesson-page')
      if (!here) return
      const from = here.getBoundingClientRect()
      box = on.getBoundingClientRect()
      const places = placesOf(lines.map(({ sentence }) => sentence), wordsOn(here))
      if (ink?.page !== here) { ink?.end(); ink = inkOn(here) }
      scene = {
        from, on: box,
        words: places.map(row => row.map(one => one && { range: one.range, box: boxOf(one.bare, from) })),
        shows: places.map(row => new Map([...pointsAt(here, row)].map(([n, shown]): [number, { rings?: Box; looks?: Box }] => {
          if ('rings' in shown) return [n, { rings: boxOf(shown.rings, from) }]
          const { left, top, width, height } = shown.looks.getBoundingClientRect()
          return [n, { looks: { x: left - from.left, y: top - from.top, w: width, h: height } }]
        }))),
      }
    }
    const aimAt = (x: number, y: number) => stand.moves.looksAt(stand.aimAt(x + scene!.from.left, y + scene!.from.top, scene!.on), pointing)
    let pointing = false
    let target: Box | null = null

    /** What is read is brought into sight, unless somebody is scrolling. */
    const follows = ({ range, box }: { range: Range; box: Box }) => {
      const top = scene!.from.top + box.y, low = scene!.on.top - 12
      if (top > 70 && top + box.h < low) return
      if (range.startContainer === followed) return
      followed = range.startContainer
      range.startContainer.parentElement?.scrollIntoView({ block: 'center', behavior: calm ? 'auto' : 'smooth' })
    }
    let followed: Node | null = null

    const reads = (said: NonNullable<ReturnType<Speaker['now']>>) => {
      if (!scene || !ink) return
      if (said.line !== line) { target = null; pointing = false; ink.lets() }
      if (said.line !== line || said.word !== word) {
        if (moved) { moved = false; scene.from = ink.page.getBoundingClientRect() }
        ;[line, word] = [said.line, said.word]
        const row = scene.words[line] ?? [], at = row[word]
        quiet([...row.slice(word + 1), ...scene.words.slice(line + 1).flat()].flatMap(one => (one ? [one.range] : [])))
        ink.at(at?.box ?? null)
        if (at && performance.now() - touched > LEAVES_MS) follows(at)
        const shows = scene.shows[line]?.get(word)
        if (shows?.rings) {
          target = shows.rings
          ink.rings(target, (({ x, y }) => ({ x: x - scene!.from.left, y: y - scene!.from.top }))(stand.finger(scene.on)))
        } else if (shows?.looks) target = shows.looks
        pointing = !!target
        if (!target && at) aimAt(at.box.x + at.box.w / 2, at.box.y + at.box.h / 2)
        else if (word < 0 && line % LOOKS_UP) stand.moves.looksAt(null)
      }
      const pen = ink.goes(performance.now())
      if (pen) aimAt(pen.x, pen.y)
      else if (target) aimAt(target.x + target.w / 2, target.y + target.h / 2)
    }

    const stand = standRobot(on, !life.met && !calm, () => {
      const said = speaker.now(), { moves } = stand
      if (said) {
        moves.does('talk')
        moves.hears(said.loud, said.broad)
        if (reading) reads(said)
      } else moves.does(now.current.working ? 'think' : performance.now() < listens ? 'listen' : 'rest')
      return !!said
    })
    stand.moves.calmly(calm)
    const scrolled = () => { moved = true }, touches = () => { touched = performance.now() }
    window.addEventListener('scroll', scrolled, { capture: true, passive: true })
    for (const kind of ['wheel', 'touchmove']) window.addEventListener(kind, touches, { passive: true })

    const hush = () => {
      asked += 1
      window.clearTimeout(timer)
      speaker.stop()
      ink?.end(); ink = null; scene = null
      reading = false
      stand.moves.looksAt(null)
      setSpeaking(false)
      stand.wake()
    }
    const say = (sentences: readonly AloudSentence[], what: 'page' | 'reply', after: number) => {
      hush()
      const mine = asked, due = performance.now() + after
      void linesOf(sentences).catch(error => { logWarn('lesson', 'lesson.voice_missing', String(error), { pageId: now.current.page?.id }); return null }).then(lines => {
        if (mine !== asked) return
        if (!lines || !now.current.talks) return
        timer = window.setTimeout(() => {
          if (!on.clientWidth) return
          reading = what === 'page'
          ;[line, word] = [-1, -2]
          if (reading) look(lines)
          setSpeaking(true)
          speaker.say(lines, how => {
            hush()
            if (how === 'done') {
              const note = what === 'page' && openNote()
              if (note) { life.read.add(now.current.turn); say(aloud(note), 'reply', 250); return }
              if (what === 'page') { life.read.add(now.current.turn); listens = performance.now() + LISTENS_MS; window.setTimeout(stand.wake, LISTENS_MS + 50) }
              return
            }
            // No sound before the first touch. It waves, and begins with that.
            stand.moves.plays('hello'); stand.wake()
            const begins = () => { leaves(); say(sentences, what, 0) }
            const leaves = () => { for (const kind of ['pointerup', 'keydown']) window.removeEventListener(kind, begins, true) }
            for (const kind of ['pointerup', 'keydown']) window.addEventListener(kind, begins, true)
            waiting = leaves
          })
          stand.wake()
        }, Math.max(0, due - performance.now()))
      })
    }
    let waiting = () => {}

    /** Where it cannot be seen it cannot be made quiet either, so it says nothing there. */
    const sizes = () => {
      if (!on.clientWidth) return hush()
      stand.size(on.clientWidth, on.clientHeight)
      if (!scene) return
      // The words stand elsewhere now, so the marks go and the voice goes on.
      ink?.end(); ink = null; scene = null
      stand.moves.looksAt(null)
    }
    const sized = new ResizeObserver(sizes)
    sized.observe(on)
    sizes()
    if (!life.met && !calm) stand.moves.plays('enter')
    const met = window.setTimeout(() => { life.met = true; setStands(true) }, life.met || calm ? 0 : 900)
    stand.wake()
    body.current = { stand, speaker, say, hush }
    const noted = onNote(text => { if (now.current.talks) say(aloud(text), 'reply', 120) })
    return () => {
      window.removeEventListener('scroll', scrolled, true)
      for (const kind of ['wheel', 'touchmove']) window.removeEventListener(kind, touches)
      window.clearTimeout(met); waiting(); noted(); sized.disconnect(); hush(); speaker.end(); stand.end(); body.current = null }
  }, [lesson, life])

  // A page is read when it comes, once. Coming back to it, it is read when asked.
  useEffect(() => {
    if (ended) return
    const sentences = page ? pageAloud(page) : []
    setCanRead(false)
    const { say, hush } = body.current!
    if (!sentences.length || life.read.has(turn)) hush()
    else say(sentences, 'page', life.met ? PAGE_MS : PAGE_MS + 1100)
    if (!sentences.length) return
    let here = true
    void linesOf(sentences).then(lines => { if (here) setCanRead(!!lines) }, () => undefined)
    return () => { here = false }
    // Only another page is read anew.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [turn, ended])

  useEffect(() => {
    if (!saying || !words || life.said === saying) return
    life.said = saying
    const { stand, say, hush } = body.current!
    if (verdict === 'right') {
      life.row = misses ? 0 : life.row + 1
      stand.moves.plays(misses ? 'atLast' : life.row % 3 === 0 ? 'great' : 'right')
    } else if (verdict === 'wrong') { life.row = 0; stand.moves.plays('wrong') }
    stand.wake()
    if (now.current.talks) say(replyAloud(words), 'reply', REPLY_MS)
    else hush()
    // One thing said is one reply.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [saying])

  useEffect(() => {
    if (!ended) return
    const { stand, hush } = body.current!
    hush()
    stand.moves.plays('finish')
    stand.wake()
  }, [ended])
  useEffect(() => { body.current?.stand.wake() }, [working])
  useEffect(() => { if (!talks) body.current?.hush() }, [talks])
  useEffect(() => {
    if (!away) return
    const { stand, hush } = body.current!
    hush()
    stand.moves.plays('leave')
    stand.wake()
    const timer = window.setTimeout(onGone, prefersReducedMotion() ? 0 : 1180)
    return () => window.clearTimeout(timer)
  }, [away, onGone])

  const press = () => {
    if (speaking) return onTalks(false)
    now.current = { ...now.current, talks: true }
    if (!talks) onTalks(true)
    const { stand, say } = body.current!
    if (words && saying) return say(replyAloud(words), 'reply', 0)
    if (page && canRead) return say(pageAloud(page), 'page', 0)
    stand.moves.plays('hello')
    stand.wake()
  }
  const label = speaking ? 'Stop Talking' : canRead && !ended ? 'Read This Page' : 'Say Hello'
  return (
    <button type="button" className="sx-robot-press" aria-label={label} title={label} data-testid="lesson-robot" data-speaking={speaking || undefined}
      onPointerDown={event => event.preventDefault()} onClick={press}>
      <canvas ref={canvas} aria-hidden="true" />
      {talks || away || !stands ? null : <span className="sx-robot-quiet" aria-hidden="true"><VolumeX strokeWidth={2.4} /></span>}
    </button>
  )
}
