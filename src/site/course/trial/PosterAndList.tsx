// Trial, structure B. The course is a poster; its lessons are one quiet list with one open row.
import type { PointerEvent } from 'react'
import { Check, Lock } from 'lucide-react'
import { Key } from '../../ui/key'
import { Art } from './Art'
import { courseArt, type Trial } from './model'

export function tilt(event: PointerEvent<HTMLElement>) {
  if (event.pointerType !== 'mouse') return
  const box = event.currentTarget.getBoundingClientRect()
  event.currentTarget.style.setProperty('--rx', `${((event.clientY - box.top) / box.height - 0.5) * -7}deg`)
  event.currentTarget.style.setProperty('--ry', `${((event.clientX - box.left) / box.width - 0.5) * 9}deg`)
}
export function untilt(event: PointerEvent<HTMLElement>) {
  event.currentTarget.style.removeProperty('--rx')
  event.currentTarget.style.removeProperty('--ry')
}

export function PosterAndList({ trial, phone }: { trial: Trial; phone: boolean }) {
  const { course, stops, picked, pick, action } = trial
  const row = phone ? 68 : 72
  const open = phone ? 196 : 212
  return (
    <div className="cj-pl">
      <div className="cj-poster-spot" onPointerMove={tilt} onPointerLeave={untilt}>
        <div className="cj-poster">
          <div className="cj-wall" data-open="wall" />
          <img src={courseArt(course.id)} alt="" data-open="object" draggable={false} />
          <div className="cj-poster-words" data-open="rest">
            {!phone && <h1>{course.name}</h1>}
            <div className="cj-bar" role="img" aria-label={`${trial.finished} of ${stops.length - 1} lessons finished`}>
              {stops.slice(0, -1).map(stop => <i key={stop.id} style={{ '--done': stop.pages ? stop.done / stop.pages : 0 } as React.CSSProperties} />)}
            </div>
          </div>
        </div>
      </div>
      <div className="cj-list" style={{ height: row * stops.length + open - row }}>
        <div className="cj-plate" style={{ height: open, transform: `translateY(${picked * row}px)` }} data-open="rest" />
        {stops.map((stop, index) => {
          const isOpen = index === picked
          return (
            <div key={stop.id} className="cj-row" data-standing={stop.standing} data-kind={stop.kind} data-picked={isOpen || undefined}
              style={{ height: isOpen ? open : row, transform: `translateY(${index * row + (index > picked ? open - row : 0)}px)` }}>
              <button type="button" className="cj-row-press" aria-current={isOpen ? 'step' : undefined} aria-label={stop.name} onClick={() => pick(index)} />
              <span className="cj-row-mark" data-open="rest">
                {stop.standing === 'finished' ? <Check strokeWidth={3.4} /> : stop.standing === 'locked' ? <Lock strokeWidth={2.4} /> : null}
              </span>
              <span className="cj-row-name" data-open="rest">{stop.name}</span>
              <Art stop={stop} className="cj-row-art" />
              {!phone && <span className="cj-row-key" inert={!isOpen}><Key tone={action.quiet ? 'quiet' : 'course'} width="words" onClick={action.press}>{isOpen ? action.word : 'Start'}</Key></span>}
            </div>
          )
        })}
      </div>
    </div>
  )
}
