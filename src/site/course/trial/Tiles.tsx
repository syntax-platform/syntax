// Trial, structure C. The course is a set of even tiles: itself first, then its lessons.
import { Check, Lock } from 'lucide-react'
import { Key } from '../../ui/key'
import { Art } from './Art'
import { courseArt, type Trial } from './model'

export function Tiles({ trial, phone }: { trial: Trial; phone: boolean }) {
  const { course, stops, picked, pick, action } = trial
  const columns = phone ? 2 : Math.ceil((stops.length + 1) / 2)
  return (
    <div className="cj-tiles" style={{ '--columns': columns } as React.CSSProperties}>
      {!phone && (
        <section className="cj-tile is-course">
          <div className="cj-wall" data-open="wall" />
          <img src={courseArt(course.id)} alt="" data-open="object" draggable={false} />
          <div className="cj-tile-lead" data-open="rest">
            <h1>{course.name}</h1>
            <Key tone="quiet" width="full" onClick={action.press}>{action.word}</Key>
          </div>
        </section>
      )}
      {stops.map((stop, index) => (
        <button key={stop.id} type="button" className="cj-tile" data-standing={stop.standing} data-kind={stop.kind} data-picked={index === picked || undefined}
          aria-current={index === picked ? 'step' : undefined} onClick={() => pick(index)} data-open={phone && index === 0 ? 'wall' : 'rest'}>
          <Art stop={stop} />
          <span className="cj-tile-name">{stop.name}</span>
          {stop.standing === 'finished' && <span className="cj-badge"><Check strokeWidth={3.4} /></span>}
          {stop.standing === 'locked' && <span className="cj-badge is-lock"><Lock strokeWidth={2.6} /></span>}
        </button>
      ))}
    </div>
  )
}
