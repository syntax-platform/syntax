import { useEffect, useState } from 'react'
import { ChevronDown } from 'lucide-react'
import type { CourseDoc } from '@syntax-platform/course'
import { chainInWords, chainOf, placeSaid, type Chain, type ChainLesson, type ChainPage, type ChainStep, type FilePlan, type Trail } from '@syntax-platform/course/trail'
import { CopyKey } from '../../../logs/LogView'
import { Arrive } from '../../../ui/loading'
import { callAction, callServer } from '../../server'
import { logWarn } from '../../log'
import './made.css'

type Read = { state: 'coming' } | { state: 'failed'; why: string } | { state: 'here'; chain: Chain }

/** From the file it was put in with, or from this Dev's server for one that an AI made here. */
async function readMade(id: string, doc: CourseDoc | null): Promise<Chain> {
  if (doc) {
    const answer = await fetch(`/__syntax-dev/made/${encodeURIComponent(id)}`)
    if (!answer.ok) throw new Error(`Dev answered ${answer.status}.`)
    const { plan, trail } = await answer.json() as { plan?: FilePlan; trail?: Trail }
    return chainOf(doc, trail ?? null, plan ?? null)
  }
  const [trail, course] = await Promise.all([callServer<{ trail: Trail }>('GET', `/api/courses/${encodeURIComponent(id)}/trail`), callAction('read_course', { courseId: id })])
  if (!trail.ok) throw new Error(trail.say)
  return chainOf(course.ok ? course.value.course as CourseDoc : null, trail.value.trail)
}

/** How a course was made, a line for each page: what it teaches, what it uses, and what was refused on the way. */
export function Made({ id, doc }: { id: string; doc: CourseDoc | null }) {
  const [read, setRead] = useState<Read>({ state: 'coming' })
  useEffect(() => {
    let gone = false
    readMade(id, doc).then(chain => { if (!gone) setRead({ state: 'here', chain }) }, error => {
      logWarn('dev', 'dev.made_not_read', `How the course "${id}" was made could not be read.`, { id, reason: String(error) })
      if (!gone) setRead({ state: 'failed', why: error instanceof Error ? error.message : String(error) })
    })
    return () => { gone = true }
  }, [id, doc])
  return (
    <Arrive state={read.state} label="Reading how it was made" problem={read.state === 'failed' ? { title: 'This Could Not Be Read', description: read.why } : undefined}>
      {() => read.state === 'here' && <Whole chain={read.chain} />}
    </Arrive>
  )
}

const day = (at: number) => new Date(at).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
const time = (at: number) => new Date(at).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', second: '2-digit' })
const count = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`

function Whole({ chain }: { chain: Chain }) {
  const minutes = chain.from !== null && chain.to !== null ? Math.max(1, Math.round((chain.to - chain.from) / 60_000)) : null
  return (
    <article className="dv-course dv-made" data-testid="dev-made">
      <h2>How It Was Made</h2>
      <p className="dv-made-name">{chain.name}</p>
      {chain.asked && <blockquote>{chain.asked}</blockquote>}
      <ul className="dv-made-facts">
        {chain.ai.length > 0 && <li>Made by <b>{chain.ai.join(', ')}</b></li>}
        {chain.from !== null && <li>{day(chain.from)}{chain.kept && minutes !== null && `, in ${count(minutes, 'minute')}`}</li>}
        {chain.kept && <li>Refused <b>{count(chain.refused, 'time')}</b></li>}
        {chain.untaught > 0 && <li data-bad="">{count(chain.untaught, 'thing')} used that no page taught</li>}
        {chain.early > 0 && <li data-bad="">{count(chain.early, 'page')} asked alone too early</li>}
        {chain.guidance.length > 0 && <li>Guidance {chain.guidance.join(', ')}</li>}
      </ul>
      {!chain.kept && <p className="dv-quiet">No record was kept while it was made, so what was refused is not known.</p>}
      {chain.full && <p className="dv-quiet">The record filled up, so what came last is not here.</p>}
      <div className="dv-doings"><CopyKey words={() => chainInWords(chain)} label="Copy All for an AI" tone="ink" testId="dev-made-copy" /></div>

      {chain.before.length > 0 && (
        <section>
          <h3>Before the Lessons</h3>
          <ol className="dv-made-before">
            {chain.before.map((one, n) => <li key={n}><time>{time(one.at)}</time><div><b>{one.title}</b><Says says={one.says} /></div></li>)}
          </ol>
        </section>
      )}
      {chain.starts && <section><h3>Where It Starts</h3><p>{chain.starts}</p></section>}
      {chain.known.length > 0 && <section><h3>Known Before the First Page</h3><p>{chain.known.join(', ')}</p></section>}
      {chain.lessons.map((lesson, n) => <Lesson key={lesson.id || n} lesson={lesson} number={n + 1} />)}
    </article>
  )
}

const Says = ({ says }: { says: readonly { problem: string; fix?: string }[] }) => says.map(({ problem, fix }, n) => <p key={n}>{problem}{fix && <small>{fix}</small>}</p>)

const ENDED = { saved: null, 'not-saved': 'Never saved', 'not-written': 'Not written' } as const

function Lesson({ lesson, number }: { lesson: ChainLesson; number: number }) {
  const ended = ENDED[lesson.state]
  return (
    <section data-testid={`dev-made-lesson-${number}`}>
      <h3>{number}. {lesson.name}</h3>
      <p className="dv-quiet">
        {[ended, lesson.tries.length > 0 && `${count(lesson.tries.length, 'try', 'tries')}`, lesson.can].filter(Boolean).join(' · ')}
      </p>
      {(lesson.says.length > 0 || lesson.notes.length > 0) && (
        <details className="dv-made-whole">
          <summary>{[lesson.says.length > 0 && `${count(lesson.says.length, 'problem')} with the whole lesson`, lesson.notes.length > 0 && `${count(lesson.notes.length, 'thing')} Syntax put right`].filter(Boolean).join(', ')}<Arrow /></summary>
          <Says says={lesson.says} />
          {lesson.notes.map((note, n) => <p key={n}>{note}</p>)}
        </details>
      )}
      <ol className="dv-made-pages">{lesson.pages.map(page => <li key={page.number}><Page page={page} lesson={number} /></li>)}</ol>
      {lesson.pages.length === 0 && <p className="dv-quiet">The plan does not say its pages.</p>}
    </section>
  )
}

const Arrow = () => <ChevronDown size={16} strokeWidth={2.2} aria-hidden="true" />

function Page({ page, lesson }: { page: ChainPage; lesson: number }) {
  const refused = page.story.filter(({ what }) => what === 'refused').length
  const changed = page.story.filter(({ what }) => what === 'changed' || what === 'edited').length
  const line = (
    <>
      <span className="dv-made-number">{page.number}</span>
      <span className="dv-made-words">
        <b>{page.teaches ?? page.shows ?? 'Nothing is said of this page'}{page.way && <small>{page.way}</small>}</b>
        {(page.uses.length > 0 || page.lacks.length > 0) && (
          <span className="dv-made-uses">
            {page.uses.map(({ what, from }, n) => (
              <span key={n} data-bad={from === null || undefined}>Uses {what}<small>{from === null ? 'no page taught it' : from === 'known' ? 'known before' : placeSaid(from, lesson)}</small></span>
            ))}
            {page.lacks.length > 0 && <span data-bad="">Alone too early<small>no page before it {page.lacks.join(' or ')}</small></span>}
          </span>
        )}
        {page.because && <span className="dv-made-because">{page.because}</span>}
      </span>
      <span className="dv-made-marks">
        {refused > 0 && <span data-bad="">Refused{refused > 1 && ` ${refused} times`}</span>}
        {changed > 0 && <span>Changed{changed > 1 && ` ${changed} times`}</span>}
      </span>
    </>
  )
  if (!page.first.length && !page.story.length && !page.does && !(page.teaches && page.shows)) return <div className="dv-made-line">{line}</div>
  return (
    <details>
      <summary className="dv-made-line">{line}<Arrow /></summary>
      <div className="dv-made-story">
        {page.does && <><h4>The Plan</h4><p>{page.does}</p></>}
        {page.teaches && page.shows && <><h4>The Page Now</h4><p>{page.shows}</p></>}
        {page.first.length > 0 && <><h4>As First Sent</h4><dl>{page.first.map(({ field, after }, n) => <div key={n}><dt>{field}</dt><dd>{after}</dd></div>)}</dl></>}
        {page.story.map((step, n) => <Step key={n} step={step} />)}
      </div>
    </details>
  )
}

const DID = { refused: 'Refused', 'second-look': 'Sent Back to Be Explained Again', changed: 'Changed', added: 'Added', edited: 'Edited After It Was Saved' } as const

function Step({ step }: { step: ChainStep }) {
  return (
    <>
      <h4 data-bad={step.what === 'refused' || undefined}>{DID[step.what]}<time>{time(step.at)}</time></h4>
      <Says says={step.says} />
      {step.changes.length > 0 && (
        <dl>
          {step.changes.map(({ field, before, after }, n) => (
            <div key={n}><dt>{field}</dt>{before && <dd data-was=""><span className="sx-sr-only">Before: </span>{before}</dd>}<dd><span className="sx-sr-only">After: </span>{after ?? 'Taken out'}</dd></div>
          ))}
        </dl>
      )}
    </>
  )
}
