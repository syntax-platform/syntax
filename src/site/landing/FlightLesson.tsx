import { useRef, useState, type CSSProperties } from 'react'
import { RotateCcw } from 'lucide-react'
import { getSiteCourses } from '../courses'
import { LessonGraph } from '../lesson/graph/LessonGraph'
import { buildViewport } from '../lesson/graph/math'
import { Companion } from './Companion'

const bounds = { xMin: -5, xMax: 5, yMin: -5, yMax: 5 }
const plane = buildViewport(bounds, 'interactive')
const at = (x: number, y: number) => ({
  x: plane.toPxX(x) / plane.width * 100 + '%',
  y: plane.toPxY(y) / plane.height * 100 + '%',
})

const stops = [
  { name: 'Saturn', rise: 3 },
  { name: 'Mars', rise: -2 },
]

function StartCourse() {
  const available = getSiteCourses().courses.filter(course => course.enabled && course.lessons.length)
  const course = available.find(item => item.lessons[0].pages?.length)
    ?? available.find(item => item.cover.art === 'orbit') ?? available[0]
  if (!course) return <a className="land-button land-outline" href="#/add">Add a Course</a>
  const lesson = course.lessons.find(item => !course.progress.completedLessonIds.includes(item.id)) ?? course.lessons[0]
  const path = '#/course/' + encodeURIComponent(course.id) + '/lesson/' + encodeURIComponent(lesson.id)
  return <a className="land-button land-outline" href={path}>Start {course.name}</a>
}

function Mission({ stop, rise, launch }: { stop: number; rise: number; launch: boolean }) {
  const target = at(-4, -stops[stop].rise)
  const hit = launch && rise === stops[stop].rise
  const origin = at(0, 0)
  const pass = at(-5.2, -rise * 1.3)
  const flight = {
    '--home-x': origin.x, '--home-y': origin.y,
    '--pass-x': pass.x, '--pass-y': pass.y,
    '--end-x': target.x, '--end-y': target.y,
  } as CSSProperties
  return <>
    <svg aria-hidden="true" className="land-destination" viewBox="-114 -114 228 228"
      style={{ left: target.x, top: target.y }} stroke="currentColor" strokeWidth="6" fill="none">
      <circle r="57" fill="var(--sx-bg)" />
      {hit && <circle className="land-fill" r="56" fill="currentColor" stroke="none" />}
      <path d="M-54 19A57 57 0 0 0 46 -34Q48 29 -54 19" fill="url(#land-hatch)" stroke="none"/>
      {stop === 0
        ? <path className="land-rings" d="M-54 -15C-142 -11 -107 21 0 21S142 -11 54 -15" />
        : <g className="land-craters"><circle cx="-18" cy="15" r="13"/><circle cx="22" cy="-14" r="9"/></g>}
      {hit && <g stroke="none">
        <use href="#land-star" x="-78" y="-75" />
        <use href="#land-star" x="98" y="-37" />
        <use href="#land-star" x="40" y="90" />
      </g>}
    </svg>
    <div aria-hidden="true" style={flight} className={`land-pilot ${hit ? 'arrived' : launch ? 'missed' : ''}`}>
      <Companion state={hit ? 'bobbing' : launch ? 'nudge' : 'guiding'} size={54} />
    </div>
  </>
}

export function Challenge() {
  const [stop, setStop] = useState(0)
  const [dragging, setDragging] = useState(false)
  const [rise, setRise] = useState(1)
  const [tried, setTried] = useState(false)
  const graph = useRef<HTMLDivElement>(null)
  const destination = stops[stop]
  const hit = tried && !dragging && rise === destination.rise
  const reset = () => {
    setRise(1)
    setTried(false)
    graph.current?.querySelector<SVGElement>('[role="slider"]')?.focus({ preventScroll: true })
  }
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
      <h2>Next stop,<br/> <strong>{destination.name}.</strong></h2>
      <p>{stop === 0 ? 'Drag the handle on the right to tilt the flight path. Let go to send Sema into orbit.'
        : 'Mars is above us. Which way should the line tilt this time?'}</p>
      <div className="land-reply">
        <div role="status">{dragging ? 'Let go to fly.' : !tried
          ? `${destination.name} is at (−4, ${-destination.rise}).`
          : hit ? `Landed! The slope is ${rise}/4.`
          : rise < destination.rise ? 'Raise the handle a little.' : 'Lower the handle a little.'}</div>
        {hit && (stop === 0
          ? <button className="land-button land-outline" onClick={() => { setStop(1); reset() }}>Next Stop, Mars</button>
          : <StartCourse />)}
      </div>
    </div>
    <div className="land-board" ref={graph} data-hit={hit} data-nudge={!tried && !dragging}>
      <div className="sx-lesson-graph">
        <LessonGraph scene={{ ...bounds, lines: [{ a: rise, b: -4, c: 0, color: 'blue', width: 3 }] }}
          draggablePoints={[{ id: 'rise', x: 4, y: rise, direction: 'vertical',
            constrain: (_, y) => [4, Math.max(-4, Math.min(4, Math.round(y)))] }]}
          onDragStateChange={id => { setDragging(!!id); if (!id) setTried(true) }}
          onDragPoint={(_, __, y) => { setRise(y); setTried(true) }} />
        <Mission key={rise} rise={rise} stop={stop} launch={tried && !dragging} />
      </div>
      <div className="land-score">
        <span>Rise <b>{rise}</b></span><span>Run <b>4</b></span>
        <button aria-label="Reset Graph" onClick={reset}><RotateCcw size={19}/></button>
      </div>
    </div>
  </section>
}
