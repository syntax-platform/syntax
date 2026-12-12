import { useRef, useState } from 'react'
import { m, useInView, useReducedMotion } from 'framer-motion'
import { ArrowDown, ArrowRight, ArrowUpRight, RotateCcw } from 'lucide-react'
import { PixelSema, type PixelSemaState } from '../sema/pixel/PixelSema'
import { LessonGraph } from '../lesson/graph/LessonGraph'
import { Tick } from '../lesson/parts/core/Marks'
import './landing.css'

export function Companion({ state, size }: { state: PixelSemaState; size: number }) {
  const host = useRef<HTMLSpanElement>(null)
  const visible = useInView(host, { margin: '100px' })
  const still = useReducedMotion()
  return <span ref={host} className="land-companion" aria-hidden="true">
    <PixelSema decorative interactive={false} showTail={false} size={size} state={state}
      animationPaused={!visible || !!still} followCursor={visible && !still && state !== 'sleep'} />
  </span>
}

function Flight() {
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
        <path d="M1510 380C1337 440 1060 253 1173 141C1250 65 1363 207 1187 226S1040 30 854 108"/>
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
    <h1>Learn <span className="land-perch"><span>b</span><span className="land-flight"><Companion size={152} state="idle" /></span></span>y<br/><strong>doing.</strong></h1>
  </>
}

export function Challenge() {
  const [rise, setRise] = useState(1)
  const [tried, setTried] = useState(false)
  const hit = rise === 3
  return <section className="land-challenge">
    <div className="land-prompt">
      <h2>Hit the<br/> <strong>target.</strong></h2>
      <p>Drag the blue handle up or down. Can you get the line through the centre of the rings?</p>
      <div className="land-reply">
        <Companion size={96} state={!tried ? 'guiding' : hit ? 'celebrate' : 'nudge'} />
        <div role="status">{!tried ? 'Aim for (−4, −3).' : hit
          ? <><Tick /> Bullseye! Up 3 for every 4 across.</>
          : rise < 3 ? 'Raise the handle a little.' : 'Lower the handle a little.'}</div>
      </div>
    </div>
    <div className="land-board">
      <div className="sx-lesson-graph"><LessonGraph scene={{
        xMin: -5, xMax: 5, yMin: -5, yMax: 5,
        circles: [0.75, 0.44, 0.13].map(r => ({ cx: -4, cy: -3, r, color: hit ? 'blue' : 'ink' })),
        lines: [{ a: rise, b: -4, c: 0, color: 'blue', width: 3 }],
      }} draggablePoints={[{ id: 'rise', label: 'Rise', x: 4, y: rise, direction: 'vertical',
        constrain: (_, y) => [4, Math.max(-4, Math.min(4, Math.round(y)))] }]}
        onDragPoint={(_, __, y) => { setRise(y); setTried(true) }} /></div>
      <div className="land-score"><span>Rise <b>{rise}</b></span><span>Run <b>4</b></span>
        <button aria-label="Reset Graph" onClick={() => { setRise(1); setTried(false) }}><RotateCcw size={19}/></button>
      </div>
    </div>
  </section>
}

export function LandingPage() {
  const still = useReducedMotion()
  const jump = (selector: string) => document.querySelector(selector)?.scrollIntoView({ behavior: still ? 'instant' : 'smooth' })
  return <main className="land sx-site-root">
    <header>
      <a className="land-logo" href="#/">Syntax</a>
      <a href="#/library">Library <ArrowUpRight size={18}/></a>
    </header>
    <section className="land-hero">
      <Flight />
      <p>Solve hands-on challenges or make your own course with the AI you already use.</p>
      <div className="land-actions">
        <a className="land-button" href="#/library">Start Learning <ArrowRight size={20}/></a>
        <button className="land-button land-outline" onClick={() => jump('.land-make')}>Make a Course</button>
      </div>
      <m.button className="land-next" onClick={() => jump('.land-challenge')} whileHover={still ? {} : { y: 4 }}>Try One <ArrowDown size={18}/></m.button>
    </section>
    <Challenge />
  </main>
}
