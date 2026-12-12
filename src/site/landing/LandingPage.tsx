import { useRef, useState } from 'react'
import { m, useInView, useReducedMotion } from 'framer-motion'
import { ArrowDown, ArrowRight, ArrowUpRight, RotateCcw, X } from 'lucide-react'
import { PixelSema, type PixelSemaState } from '../sema/pixel/PixelSema'
import { LessonGraph } from '../lesson/graph/LessonGraph'
import { buildViewport } from '../lesson/graph/math'
import { Tick } from '../lesson/parts/core/Marks'
import { CourseStudio } from './CourseStudio'
import './landing.css'

function Companion({ state, size }: { state: PixelSemaState; size: number }) {
  const host = useRef<HTMLSpanElement>(null)
  const visible = useInView(host, { margin: '100px' })
  const still = useReducedMotion()
  return <span ref={host} className="land-companion" aria-hidden="true">
    <PixelSema key={still ? state : undefined} decorative interactive={false} showTail={false} size={size}
      state={state === 'sleep' ? 'idle' : state} expression={state === 'sleep' ? 'sleepy' : undefined}
      animationPaused={!visible || !!still} followCursor={visible && !still && state !== 'sleep'} />
  </span>
}

function Flight() {
  const [flying, setFlying] = useState(false)
  const still = useReducedMotion()
  return <>
    <svg className="land-orbit" viewBox="0 0 1440 720" aria-hidden="true" fill="none" stroke="currentColor">
      <defs>
        <pattern id="land-hatch" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(33)">
          <path d="M1 0v5" strokeWidth="1.6"/>
        </pattern>
        <path id="land-star" d="M0 -18C2 -4 4 -2 16 0C4 2 2 4 0 18C-2 4 -4 2 -16 0C-4 -2 -2 -4 0 -18Z" fill="currentColor"/>
      </defs>
      <g strokeWidth="2" strokeDasharray="3 9" strokeLinecap="round">
        <path d="M-30 515C156 543 337 401 252 315S75 446 282 395Q336 380 362 339"/>
        <path d="M1510 380C1337 440 1060 253 1173 141C1250 65 1363 207 1187 226S1040 30 912 98"/>
      </g>
      <g className="land-planet" transform="translate(189 193) rotate(-26)" strokeWidth="3">
        <circle r="60" fill="var(--sx-bg)"/>
        <path d="M-54 26A60 60 0 0 0 46 -39Q53 31 -54 26" fill="url(#land-hatch)" stroke="none"/>
        <path d="M-57 -17C-157 -12 -118 21 0 21S157 -12 57 -17M-60 -10C-122 -4 -96 13 0 13S122 -4 60 -10"/>
        <path d="M-37 -20Q-30 -34 -13 -41" strokeLinecap="round"/>
      </g>
      <g className="land-plane" transform="translate(1174 455) rotate(-12)" strokeWidth="3" strokeLinejoin="round">
        <path fill="var(--sx-bg)" d="M-72 -21L98 -63L-9 63L-23 22L-52 37L-43 0Z"/>
        <path fill="url(#land-hatch)" d="M-52 37L-43 0L98 -63L-29 8Z"/>
        <path d="M-23 22L-29 8L98 -63M-66 49l-65 37m87 -35l-51 35" strokeLinecap="round"/>
      </g>
      <use href="#land-star" x="323" y="125"/><use href="#land-star" x="282" y="555"/>
      <use href="#land-star" x="1080" y="334"/><use href="#land-star" x="1304" y="418"/>
      <g strokeWidth="3"><circle cx="320" cy="166" r="4"/><circle cx="1297" cy="248" r="7"/><circle cx="230" cy="551" r="6"/></g>
    </svg>
    <h1 aria-label="Learn with Sema. Learn by doing.">Lear<span className="land-perch"><span>n</span>
      <span className="land-flight">
        <button aria-label="Fly With Sema" className={flying ? 'land-tour' : ''}
          onClick={() => setFlying(true)} onAnimationEnd={() => setFlying(false)}
          onBlur={() => { if (still) setFlying(false) }}>
          <Companion size={152} state={flying ? 'bobbing' : 'idle'} />
        </button>
      </span>
    </span>
      <span className="land-flip" aria-hidden="true">
        <span>with Sema.</span>
        <span>by doing.</span>
      </span>
    </h1>
  </>
}

const bounds = { xMin: -5, xMax: 5, yMin: -5, yMax: 5 }
const plane = buildViewport(bounds, 'interactive')
const at = (x: number, y: number) => ({
  x: plane.toPxX(x) / plane.width * 100 + '%',
  y: plane.toPxY(y) / plane.height * 100 + '%',
})

function Mission({ rise, launch }: { rise: number; launch: boolean }) {
  const still = useReducedMotion()
  const target = at(-4, -3)
  const position = launch ? at(-4, -rise) : at(0, 0)
  return <>
    <svg aria-hidden="true" className="land-saturn" viewBox="-114 -114 228 228"
      style={{ left: target.x, top: target.y }} stroke="currentColor" strokeWidth="6" fill="none">
      <circle r="57" fill="var(--sx-bg)" />
      <path d="M-54 19A57 57 0 0 0 46 -34Q48 29 -54 19" fill="url(#land-hatch)" stroke="none"/>
      <path d="M-54 -15C-142 -11 -107 21 0 21S142 -11 54 -15" />
    </svg>
    <m.div aria-hidden="true" className="land-pilot" initial={false}
      animate={{ x: position.x, y: position.y }} transition={still ? { duration: 0 } : { type: 'spring', stiffness: 125, damping: 16 }}>
      <Companion state={!launch ? 'guiding' : rise === 3 ? 'celebrate' : 'nudge'} size={58} />
    </m.div>
  </>
}

export function Challenge() {
  const [dragging, setDragging] = useState(false)
  const [rise, setRise] = useState(1)
  const [tried, setTried] = useState(false)
  const hit = rise === 3
  return <section className="land-challenge">
    <svg className="land-stars" aria-hidden="true" viewBox="0 0 1440 900" fill="none" stroke="currentColor">
      <g transform="rotate(-12 720 450)">
        <ellipse cx="710" cy="490" rx="950" ry="446"/>
        <ellipse cx="710" cy="490" rx="980" ry="462" strokeDasharray="4 8"/>
        <circle cx="370" cy="74" r="10" fill="currentColor"/>
        <circle cx="1090" cy="899" r="8" fill="currentColor"/>
      </g>
      <use href="#land-star" x="135" y="170"/><use href="#land-star" x="600" y="768"/>
      <use href="#land-star" x="1300" y="105"/><use href="#land-star" x="1080" y="812"/>
    </svg>
    <div className="land-prompt">
      <h2>Next stop,<br/> <strong>Saturn.</strong></h2>
      <p>Drag the handle on the right to tilt the flight path. Let go to send Sema into orbit.</p>
      <div className="land-reply">
        <div role="status">{dragging ? 'Let go to fly.' : !tried ? 'Saturn is at (−4, −3).' : hit
          ? <><Tick /> Landed! A slope of 3/4 got us there.</>
          : rise < 3 ? 'Raise the handle a little.' : 'Lower the handle a little.'}</div>
      </div>
    </div>
    <div className="land-board">
      <div className="sx-lesson-graph"><LessonGraph scene={{
        ...bounds,
        lines: [{ a: rise, b: -4, c: 0, color: 'blue', width: 3 }],
      }} draggablePoints={[{ id: 'rise', label: 'Rise', x: 4, y: rise, direction: 'vertical',
        constrain: (_, y) => [4, Math.max(-4, Math.min(4, Math.round(y)))] }]}
        onDragStateChange={id => { setDragging(!!id); if (!id) setTried(true) }}
        onDragPoint={(_, __, y) => { setRise(y); setTried(true) }} />
        <Mission rise={rise} launch={tried && !dragging} />
      </div>
      <div className="land-score"><span>Rise <b>{rise}</b></span><span>Run <b>4</b></span>
        <button aria-label="Reset Graph" onClick={() => { setRise(1); setTried(false) }}><RotateCcw size={19}/></button>
      </div>
    </div>
  </section>
}

function Footer() {
  const [awake, setAwake] = useState(false)
  return <footer>
    <a className="land-logo" href="#/">Syntax</a>
    <button className="land-sleeper" aria-label="Back to Top"
      onPointerEnter={() => setAwake(true)} onPointerLeave={() => setAwake(false)}
      onFocus={() => setAwake(true)} onBlur={() => setAwake(false)}
      onClick={() => window.scrollTo({ top: 0 })}>
      <Companion state={awake ? 'bobbing' : 'sleep'} size={116}/>
      {!awake && <span aria-hidden="true">z <sup>Z</sup></span>}
    </button>
    <a href="#/library">Library</a>
  </footer>
}

function ChangeLog() {
  const dialog = useRef<HTMLDialogElement>(null)
  return <>
    <button className="land-log-link" onClick={() => dialog.current?.showModal()}>Changelog</button>
    <dialog ref={dialog} className="land-log" aria-labelledby="land-log-title">
      <button aria-label="Close Changelog" onClick={() => dialog.current?.close()}><X /></button>
      <h2 id="land-log-title">Changelog</h2>
      <time dateTime="2026-12-11">December 11, 2026</time>
      <ul>
        <li>Start over or leave a lesson from its new menu.</li>
        <li>Build answers with tiles or enter them on a maths keypad.</li>
        <li>Drag planets on your profile without losing them under your finger.</li>
        <li>Use Back and Forward to return to the right tab.</li>
      </ul>
      <a href="https://github.com/syntax-platform/syntax/releases">Release Archive <ArrowUpRight size={18}/></a>
    </dialog>
  </>
}

export function LandingPage() {
  const still = useReducedMotion()
  const jump = (selector: string, keyboard: boolean) => {
    const section = document.querySelector(selector)
    if (keyboard) section?.querySelector<HTMLElement>('input, [role="slider"]')?.focus({ preventScroll: true })
    section?.scrollIntoView({ behavior: still ? 'instant' : 'smooth' })
  }
  return <main className="land sx-site-root">
    <header>
      <a className="land-logo" href="#/">Syntax</a>
      <ChangeLog />
      <a href="#/library">Library <ArrowUpRight size={18}/></a>
    </header>
    <section className="land-hero">
      <Flight />
      <p>Try a maths lesson in orbit. Or ask the AI you already use to make a course of your own.</p>
      <div className="land-actions">
        <a className="land-button" href="#/library">Start Learning <ArrowRight size={20}/></a>
        <button className="land-button land-outline" onClick={event => jump('.land-make', event.detail === 0)}>Make a Course</button>
      </div>
      <m.button className="land-next" onClick={event => jump('.land-challenge', event.detail === 0)} whileHover={still ? {} : { y: 4 }}>Try the Lesson <ArrowDown size={18}/></m.button>
    </section>
    <Challenge />
    <CourseStudio />
    <Footer />
  </main>
}
