// One page, played with the lesson's own engine, frame and words.
import { useState } from 'react'
import { LessonEngine, type LessonAction, type PageDoc } from '@syntax-platform/course'
import { siteCourseKinds } from '../site/course/kinds'
import { canDrawPage, pageContext, renderPage, taskLine } from '../site/course/pages'
import { Note, noteFor } from '../site/lesson/screen/Note'
import { Key } from '../site/ui/key'
import '../site/lesson/screen/lesson.css'

const VERDICTS: Record<string, string> = { right: 'right', hint: 'wrong', reveal: 'shown' }
const start = (page: PageDoc) => new LessonEngine([page], siteCourseKinds, { drawable: canDrawPage })

export function LivePage({ page, name }: { page: PageDoc; name: string }) {
  const [engine, setEngine] = useState(() => start(page))
  const [reading, setReading] = useState(() => engine.read())
  const [round, setRound] = useState(0)
  const send = (action: LessonAction) => setReading(engine.send(action))
  const again = () => {
    const fresh = start(page)
    setEngine(fresh)
    setReading(fresh.read())
    setRound(count => count + 1)
  }

  const words = noteFor(reading)
  const asks = !!siteCourseKinds.get(page.kind)?.question && reading.button !== 'Continue'
  const answered = reading.phase === 'right' || reading.phase === 'reveal'
  const label = reading.button === 'Check' || reading.button === 'Try Again' ? reading.button : 'Start Again'
  const press = () => {
    if (reading.button === 'Check') send({ type: 'check' })
    else if (reading.button === 'Try Again') send({ type: 'try-again' })
    else again()
  }

  return (
    <section className="sx-lesson sx-show-lesson" data-verdict={VERDICTS[reading.phase] ?? ''} aria-label={`${name}, live`}>
      <div className="sx-lesson-frame">
        <div className="sx-lesson-stage">
          <div className="sx-lesson-column">
            {reading.page && taskLine(reading.page) ? <p className="sx-lesson-task">{taskLine(reading.page)}</p> : null}
            <div className="sx-lesson-page" key={`${round}-${reading.visit}`} data-kind={page.kind}>
              {reading.page ? renderPage(reading.page, pageContext(reading, send)) : null}
            </div>
          </div>
        </div>
        {asks || answered ? (
          <div className="sx-lesson-shelf" data-tone={words?.tone}>
            {words ? <div className="sx-lesson-band" key={`${words.icon}-${reading.misses}`} /> : null}
            <Note
              words={words}
              saying={words ? `${words.icon}-${reading.misses}` : ''}
              link={words?.tone === 'wrong' && reading.canShowAnswer ? { label: 'Show Answer', press: () => send({ type: 'show-answer' }) } : null}
            />
            <Key tone={reading.phase === 'right' ? 'right' : 'ink'} waiting={reading.button === 'Check' && !reading.canCheck} onClick={press}>{label}</Key>
          </div>
        ) : null}
      </div>
    </section>
  )
}
