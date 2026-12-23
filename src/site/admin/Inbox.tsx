import { useEffect, useRef, useState } from 'react'
import { BookOpen, MessageSquareWarning, Sparkles } from 'lucide-react'
import type { ReportRow, RequestRow } from './contract'
import { notify } from '../notice/notify'
import { Key } from '../ui/key'
import { StateBlock } from '../ui/state'
import { decideAdmin } from './adminData'
import { useAdmin } from './AdminHost'
import { LongList, Rows } from './adminParts'
import { waitPath } from './adminPath'
import { asksTo, since } from './adminWords'
import { Course } from './Course'
import { Line, Panes } from './Panes'
import { Person } from './Person'
import { useWaiting, type Wait } from './waiting'

const ICON = { size: 19, strokeWidth: 2, 'aria-hidden': true } as const

export function WaitLine({ wait }: { wait: Wait }) {
  const to = waitPath(wait.id)
  if (wait.kind === 'request') {
    const { request } = wait
    return <Line to={to} testId="admin-wait" icon={<span className="adm-kind" data-kind="request"><Sparkles {...ICON} /></span>} title={asksTo(request)} meta={`${request.aiName} asks · ${since(request.askedAt)}`} />
  }
  if (wait.kind === 'course') {
    const { course } = wait
    return <Line to={to} testId="admin-wait" icon={<span className="adm-kind"><BookOpen {...ICON} /></span>} title={course.name} meta={`New release · ${since(course.publishedAt ?? course.updatedAt)}`} />
  }
  const { report } = wait
  return <Line to={to} testId="admin-wait" icon={<span className="adm-kind"><MessageSquareWarning {...ICON} /></span>} title={report.words ?? 'Sent without words'} meta={`Problem · ${since(report.receivedAt)}`} />
}

/** One thing after another: what is decided leaves the list, and the next one is there. */
export function Inbox({ id }: { id: string | null }) {
  const { go, wide } = useAdmin()
  const waiting = useWaiting()
  const { items, state, total } = waiting
  const chosen = items.find(item => item.id === id) ?? null
  const shown = chosen ?? (wide && !id ? items[0] ?? null : null)

  const place = useRef(0)
  if (shown) place.current = items.indexOf(shown)
  const gone = id !== null && state === 'here' && !chosen
  const next = gone && wide ? items[Math.min(place.current, items.length - 1)] : undefined
  const nextPath = next ? waitPath(next.id) : '/admin/inbox'
  useEffect(() => {
    if (gone) go(nextPath, { replace: true })
  }, [gone, nextPath, go])

  if (state === 'here' && !total) {
    return <div className="adm-alone"><StateBlock title="Nothing Is Waiting" description="New releases, problems and what your AI asks for come here." secondaryAction={{ label: 'See the Record', onClick: () => go('/admin/record') }} testId="admin-inbox-empty" /></div>
  }
  return (
    <Panes
      name="Inbox"
      open={shown ? waitPath(shown.id) : null}
      list={<LongList list={waiting} empty={{ title: 'Nothing Is Waiting' }}>{items => <Rows>{items.map(wait => <WaitLine key={wait.id} wait={wait} />)}</Rows>}</LongList>}
    >
      {shown?.kind === 'request' && <Request request={shown.request} />}
      {shown?.kind === 'course' && <Course courseId={shown.course.courseId} />}
      {shown?.kind === 'report' && <Report report={shown.report} />}
    </Panes>
  )
}

/** What an AI may not do by itself, with the account or course it is about under it. */
function Request({ request }: { request: RequestRow }) {
  const [busy, setBusy] = useState(false)
  const word = (key: string) => (typeof request.input[key] === 'string' ? (request.input[key] as string) : null)
  const reason = word('reason')
  const personId = word('personId')
  const courseId = word('courseId')
  const answer = async (agree: boolean) => {
    if (busy) return
    setBusy(true)
    const reply = await decideAdmin(request.requestId, agree)
    setBusy(false)
    if (!reply.ok) notify(reply.say, { tone: 'error' })
    else notify(agree ? 'Done' : 'It will not happen', { tone: 'success' })
  }
  return (
    <>
      <article className="adm-asked" data-testid="admin-request">
        <p className="adm-quiet">{request.aiName} asks · {since(request.askedAt)}</p>
        <h2>{asksTo(request)}</h2>
        {reason && <blockquote>{reason}</blockquote>}
        <div className="adm-doings">
          <Key size="small" width="words" tone={request.action === 'erase_person' ? 'danger' : 'ink'} disabled={busy} onClick={() => void answer(true)}>Allow</Key>
          <Key size="small" width="words" tone="quiet" disabled={busy} onClick={() => void answer(false)}>Refuse</Key>
        </div>
      </article>
      {personId && <Person personId={personId} still />}
      {courseId && <Course courseId={courseId} still />}
    </>
  )
}

function Report({ report }: { report: ReportRow }) {
  const { act } = useAdmin()
  return (
    <article className="adm-asked" data-testid="admin-report">
      <p className="adm-quiet">{['Problem', since(report.receivedAt), report.page && `on ${report.page}`, report.version].filter(Boolean).join(' · ')}</p>
      <h2 data-none={report.words === null || undefined}>{report.words ?? 'Sent without words'}</h2>
      <div className="adm-doings">
        <Key size="small" width="words" onClick={() => void act('finish_report', { reportId: report.reportId }, 'Finished')}>Done</Key>
      </div>
      {report.lines.length > 0 && <pre tabIndex={0} aria-label="What Happened">{report.lines.join('\n')}</pre>}
    </article>
  )
}
