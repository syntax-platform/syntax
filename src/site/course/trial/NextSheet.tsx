// Trial. The phone's panel about the picked lesson: one surface with the tabs, small or swiped up.
import { useState } from 'react'
import { Drawer } from 'vaul'
import { ProgressDonut } from '../../components/ProgressDonut'
import { Key } from '../../ui/key'
import type { Trial } from './model'

const SMALL = '168px'
// Up, it shows the wheel and no more: on a short phone it leaves as much of the stage as it can.
const TALL = `${Math.min(396, Math.max(330, Math.round(window.innerHeight / 2)))}px`

export function NextSheet({ trial, hue }: { trial: Trial; hue: { light: string; dark: string } }) {
  const [snap, setSnap] = useState<number | string | null>(SMALL)
  const stop = trial.stops[trial.picked]
  const tall = snap === TALL
  const lessons = trial.stops.length - 1
  const pages = stop.kind === 'lesson'
  const done = pages ? stop.done : trial.finished
  const total = pages ? stop.pages : lessons
  const unit = pages ? 'Pages' : 'Lessons'
  const donut = {
    mode: 'course' as const,
    total: done,
    slices: [
      { id: 'done', label: `${unit} Done`, count: done, percentage: 0, color: hue },
      { id: 'left', label: `${unit} Left`, count: total - done, percentage: 0, color: { light: '#dfe2ea', dark: '#3a3f4b' } },
    ].filter(slice => slice.count > 0),
  }
  return (
    <Drawer.Root open modal={false} dismissible={false} snapPoints={[SMALL, TALL]} activeSnapPoint={snap} setActiveSnapPoint={setSnap} noBodyStyles disablePreventScroll>
      <Drawer.Portal>
        <Drawer.Content
          className="cj-sheet"
          style={{ '--course-l': hue.light, '--course-d': hue.dark } as React.CSSProperties}
          aria-describedby={undefined}
          onOpenAutoFocus={event => event.preventDefault()}
        >
          <button type="button" className="cj-grab" aria-expanded={tall} aria-label={tall ? 'Show less' : 'Show more about this lesson'} onClick={() => setSnap(tall ? SMALL : TALL)}>
            <span />
          </button>
          <div className="cj-sheet-row">
            <Drawer.Title className="cj-sheet-name" key={stop.id}>{stop.name}</Drawer.Title>
            <Key tone={trial.action.quiet ? 'quiet' : 'course'} width="words" size="small" onClick={trial.action.press}>{trial.action.word}</Key>
          </div>
          <div className="cj-sheet-more" data-shown={tall || undefined} inert={!tall}>
            <ProgressDonut key={stop.id} donut={donut} state="ready" lessonsInAll={total} />
            {/* The wheel says how far into it you are; the words say what it is, never the same thing. */}
            <p><b>{stop.kind === 'card' ? `${lessons} Lessons` : `Lesson ${trial.picked + 1} of ${lessons}`}</b>
              <small>{stop.kind === 'card' ? (stop.standing === 'finished' ? 'All done' : 'Finish every lesson to earn it') : stop.standing === 'locked' ? `Opens after Lesson ${trial.stops.findIndex(item => item.standing === 'current') + 1}` : `${total} pages`}</small></p>
          </div>
        </Drawer.Content>
      </Drawer.Portal>
    </Drawer.Root>
  )
}
