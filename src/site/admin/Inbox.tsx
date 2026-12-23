import { useState } from 'react'
import type { ReportRow, RequestRow } from './contract'
import { notify } from '../notice/notify'
import { Key } from '../ui/key'
import { pressLink, Section } from '../ui/page'
import { StateBlock } from '../ui/state'
import { Button } from '../ui/action'
import { decideAdmin, useList, useRead } from './adminData'
import { useAdmin } from './AdminHost'
import { CourseLine, LongList, Rows, Told } from './adminParts'
import { personPath } from './adminPath'
import { asksTo, since } from './adminWords'

/** Everything that waits for an admin, the most pressing first. */
export function Inbox() {
  const requests = useRead('list_requests')
  const courses = useList('find_courses', { show: 'waiting' }, course => course.courseId)
  const reports = useList('list_reports', { show: 'open' }, report => report.reportId)
  const states = [requests.state, courses.state, reports.state]
  const state = states.includes('failed') ? 'failed' : states.includes('coming') ? 'coming' : 'here'
  const { go } = useAdmin()

  return (
    <Told answer={{ value: state === 'here' ? true : undefined, state, say: requests.say ?? courses.say ?? reports.say }}>
      {() => {
        if (!requests.value?.total && !courses.total && !reports.total) {
          return <StateBlock title="Nothing Is Waiting" description="New releases, problems and what your AI asks for come here." secondaryAction={{ label: 'See the Record', onClick: () => go('/admin/record') }} testId="admin-inbox-empty" />
        }
        return (
          <>
            {requests.value!.total > 0 && (
              <Section title="Your AI Asks">
                <ul className="adm-cards">{requests.value!.items.map(request => <Request key={request.requestId} request={request} />)}</ul>
              </Section>
            )}
            {courses.total > 0 && (
              <Section title="New Releases">
                <LongList list={courses} empty={{ title: 'No New Releases' }}>{items => <Rows>{items.map(course => <CourseLine key={course.courseId} course={{ ...course, waiting: false }} />)}</Rows>}</LongList>
              </Section>
            )}
            {reports.total > 0 && (
              <Section title="Problems">
                <LongList list={reports} empty={{ title: 'No Problems' }}>{items => <ul className="adm-cards">{items.map(report => <Report key={report.reportId} report={report} />)}</ul>}</LongList>
              </Section>
            )}
          </>
        )
      }}
    </Told>
  )
}

function Request({ request }: { request: RequestRow }) {
  const { go } = useAdmin()
  const [busy, setBusy] = useState(false)
  const reason = typeof request.input.reason === 'string' ? request.input.reason : null
  const personId = typeof request.input.personId === 'string' ? request.input.personId : null
  const answer = async (agree: boolean) => {
    if (busy) return
    setBusy(true)
    const reply = await decideAdmin(request.requestId, agree)
    setBusy(false)
    if (!reply.ok) notify(reply.say, { tone: 'error' })
    else notify(agree ? 'Done' : 'It will not happen', { tone: 'success' })
  }
  return (
    <li className="adm-card" data-testid="admin-request">
      <div>
        <h3>{asksTo(request)}</h3>
        {reason && <p>{reason}</p>}
        <p className="adm-quiet">
          {request.aiName}, {since(request.askedAt)}
          {personId && <> · <a href={personPath(personId)} onClick={event => pressLink(event, () => go(personPath(personId)))}>See the Account</a></>}
        </p>
      </div>
      <div className="adm-card-keys">
        <Key size="small" width="words" tone="quiet" disabled={busy} onClick={() => void answer(false)}>Refuse</Key>
        <Key size="small" width="words" tone={request.action === 'erase_person' ? 'danger' : 'ink'} disabled={busy} onClick={() => void answer(true)}>Allow</Key>
      </div>
    </li>
  )
}

function Report({ report }: { report: ReportRow }) {
  const { act } = useAdmin()
  return (
    <li className="adm-card" data-testid="admin-report">
      <div>
        <h3 data-none={report.words === null || undefined}>{report.words ?? 'Sent without words'}</h3>
        <p className="adm-quiet">{[since(report.receivedAt), report.page && `on ${report.page}`, report.version].filter(Boolean).join(' · ')}</p>
        {report.lines.length > 0 && (
          <details>
            <summary>What Happened</summary>
            <pre tabIndex={0}>{report.lines.join('\n')}</pre>
          </details>
        )}
      </div>
      <div className="adm-card-keys">
        <Button size="compact" onClick={() => void act('finish_report', { reportId: report.reportId }, 'Finished')}>Done</Button>
      </div>
    </li>
  )
}
