// A voice reads the page. What is still to come is quiet, a soft mark goes from word to word, and a pen circles the part
// of the program the voice speaks of. It goes on with the next page until it is turned off.
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from 'react'
import { createPortal } from 'react-dom'
import { Volume2 } from 'lucide-react'
import { logWarn } from '../../core/log'
import { prefersReducedMotion } from '../../core/theme/reducedMotion'
import { pointsAt, wordsOn } from './words'
import './voice.css'

interface Recording { src: string; /** When each word begins and ends, in seconds. */ words: readonly (readonly [number, number])[] }
interface Box { x: number; y: number; w: number; h: number }
interface Scene { page: HTMLElement; ranges: Range[]; boxes: Box[]; pens: Map<number, Box> }

const AHEAD = 'sx-unsaid'
/** The page has come in by then. */
const ARRIVES_MS = 420
/** A mark is at its word as the word begins, not after it. */
const EARLY = 0.06

/** All of it that stands on the line it begins on. */
const boxOf = (range: Range, from: DOMRect): Box => {
  const [first, ...rest] = range.getClientRects()
  if (!first) return { x: 0, y: 0, w: 0, h: 0 }
  const line = [first, ...rest.filter(({ top, bottom }) => top < first.bottom && bottom > first.top)]
  const left = Math.min(...line.map(one => one.left)), right = Math.max(...line.map(one => one.right))
  return { x: left - from.left, y: first.top - from.top, w: right - left, h: first.height }
}

/** Everything is measured once, before the voice begins: nothing on the page moves while it is read. */
function sceneOf(page: HTMLElement): Scene {
  const from = page.getBoundingClientRect()
  const words = wordsOn(page)
  return {
    page, ranges: words.map(({ range }) => range), boxes: words.map(({ bare }) => boxOf(bare, from)),
    pens: new Map([...pointsAt(page, words)].map(([n, range]) => [n, boxOf(range, from)])),
  }
}

const quiet = (ranges: readonly Range[]) => {
  if (typeof Highlight === 'undefined' || !CSS.highlights) return
  if (ranges.length) CSS.highlights.set(AHEAD, new Highlight(...ranges))
  else CSS.highlights.delete(AHEAD)
}

const place = (el: HTMLElement, { x, y, w, h }: Box, out: number) => {
  el.style.transform = `translate(${x - out}px, ${y}px)`
  el.style.width = `${w + out * 2}px`
  el.style.height = `${h}px`
}

/** The last one that is not after it, or -1. */
const lastBefore = (times: readonly number[], now: number) => {
  let last = -1
  while (last + 1 < times.length && times[last + 1]! <= now) last += 1
  return last
}

interface Reading {
  lesson: RefObject<HTMLElement | null>
  /** Where the recordings of this lesson are. */
  from: string | null
  pageId: string | undefined
  /** Changes with each page that is turned to. */
  turn: string
  /** The learner has answered, and the voice gives way to what is said of it. */
  answered: boolean
}

/** The button that starts and stops it, for wherever the page has its buttons, and what it draws on the page. Without `from`
 *  nothing is read. */
export function useReadAloud({ lesson, from, pageId, turn, answered }: Reading): { key: ReactNode; ink: ReactNode } {
  const [voice] = useState(() => new Audio())
  const [on, setOn] = useState(false)
  const [speaking, setSpeaking] = useState(false)
  const [found, setFound] = useState<{ turn: string; recording: Recording } | null>(null)
  const [page, setPage] = useState<HTMLElement | null>(null)
  const mark = useRef<HTMLDivElement>(null)
  const pen = useRef<SVGSVGElement>(null)
  const recording = found?.turn === turn ? found.recording : null

  useEffect(() => {
    if (!pageId || from === null) return
    const stop = new AbortController()
    void fetch(`${from}/${pageId}.json`, { signal: stop.signal })
      .then(async answer => (answer.ok && /json/.test(answer.headers.get('content-type') ?? '') ? await answer.json() as Recording : null))
      .then(got => setFound(got && { turn, recording: got }))
      .catch(error => { if (!stop.signal.aborted) logWarn('lesson', 'lesson.voice_missing', String(error), { pageId }) })
    return () => stop.abort()
  }, [from, pageId, turn])

  useLayoutEffect(() => () => {
    voice.pause()
    quiet([])
  }, [voice, turn])
  useEffect(() => { if (answered) voice.pause() }, [voice, answered])

  useEffect(() => {
    const starts = () => setSpeaking(true)
    const stops = () => setSpeaking(false)
    voice.addEventListener('play', starts)
    voice.addEventListener('pause', stops)
    return () => {
      voice.removeEventListener('play', starts)
      voice.removeEventListener('pause', stops)
    }
  }, [voice])

  const play = (recording: Recording) => {
    voice.src = `${from}/${recording.src}`
    void voice.play().catch(() => setOn(false))
  }

  useEffect(() => {
    if (!on || !recording) return
    const timer = window.setTimeout(() => play(recording), ARRIVES_MS)
    return () => window.clearTimeout(timer)
    // A page is read once when it comes, and again only when it is asked for.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [turn, recording])

  useEffect(() => {
    if (!speaking || !recording) return
    const here = lesson.current?.querySelector<HTMLElement>('[data-stand=here] .sx-lesson-page')
    if (!here) return
    setPage(here)
    let scene = sceneOf(here)
    const fits = scene.ranges.length === recording.words.length
    const begins = recording.words.map(([from]) => from)
    let at = -2
    let frame = 0
    const draw = () => {
      frame = requestAnimationFrame(draw)
      if (!fits || !mark.current || !pen.current) return
      const time = voice.currentTime + EARLY
      const now = lastBefore(begins, time)
      if (now === at) return
      at = now
      quiet(scene.ranges.slice(now + 1))
      const box = scene.boxes[now]
      mark.current.toggleAttribute('data-shown', !!box)
      if (box) {
        place(mark.current, box, 3)
        // Along one line it goes from word to word. To the next line it does not fly across the page.
        const last = scene.boxes[now - 1]
        if (last && last.y === box.y && !prefersReducedMotion()) {
          const to = mark.current.style.transform
          mark.current.animate([{ transform: `translate(${last.x - 3}px, ${last.y}px) scaleX(${(last.w + 6) / (box.w + 6)})` }, { transform: `${to} scaleX(1)` }], { duration: 120, easing: 'cubic-bezier(.2, .8, .2, 1)' })
        }
      }
      // It stays where it was put until the voice speaks of something else.
      const of = [...scene.pens.keys()].filter(n => n <= now).at(-1)
      const circled = of === undefined ? undefined : scene.pens.get(of)
      pen.current.toggleAttribute('data-shown', !!circled)
      if (circled && pen.current.dataset.of !== String(of)) {
        pen.current.dataset.of = String(of)
        place(pen.current as unknown as HTMLElement, { ...circled, y: circled.y - 5, h: circled.h + 10 }, 9)
        const ring = pen.current.firstElementChild!
        ring.getAnimations().forEach(move => move.cancel())
        if (!prefersReducedMotion()) ring.animate([{ opacity: 0, transform: 'scale(1.18) rotate(-3deg)' }, { opacity: 1, transform: 'none' }], { duration: 240, easing: 'cubic-bezier(.2, .8, .2, 1)' })
      }
    }
    draw()
    const measure = () => {
      scene = sceneOf(here)
      at = -2
    }
    window.addEventListener('resize', measure)
    return () => {
      window.removeEventListener('resize', measure)
      cancelAnimationFrame(frame)
      quiet([])
      setPage(null)
    }
  }, [speaking, recording, lesson, voice])

  if (!recording) return { key: null, ink: null }
  const press = () => {
    if (speaking) {
      setOn(false)
      return voice.pause()
    }
    setOn(true)
    if (voice.src.endsWith(`${from}/${recording.src}`) && !voice.ended && voice.currentTime > 0) void voice.play()
    else play(recording)
  }
  return {
    key: (
      <button type="button" className="sx-key-tool sx-turn-back sx-voice-key" aria-label={speaking ? 'Stop Reading' : 'Read Aloud'} aria-pressed={speaking} data-testid="lesson-voice" onPointerDown={event => event.preventDefault()} onClick={press}>
        <span>{speaking ? <i className="sx-voice-bars" aria-hidden="true"><i /><i /><i /></i> : <Volume2 strokeWidth={2.4} aria-hidden="true" />}</span>
      </button>
    ),
    ink: page ? createPortal(
      <div className="sx-voice-ink" aria-hidden="true">
        <div ref={mark} className="sx-voice-mark" />
        <svg ref={pen} className="sx-voice-pen" viewBox="0 0 100 100" preserveAspectRatio="none"><path d="M52 4C22 3 3 22 4 51c1 29 22 45 49 45s44-20 43-48C95 20 74 6 40 8" /></svg>
      </div>, page) : null,
  }
}
