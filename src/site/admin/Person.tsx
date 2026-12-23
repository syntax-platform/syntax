import { useRef, useState } from 'react'
import type { PersonAnswer, PersonRow } from './contract'
import { Key } from '../ui/key'
import { MenuItem, MenuPanel } from '../ui/menu'
import { Row, RowList, Section } from '../ui/page'
import { useRead } from './adminData'
import { useAdmin } from './AdminHost'
import type { Ask } from './AskSheet'
import { ActionLine, CourseLine, Face, Mark, Named, PersonMarks, RowShapes, Rows, Told } from './adminParts'
import { calendarDay, counted, nameOf, onDay, since } from './adminWords'

const WEEKS = 13

/** `still`: only to look at, under what is being decided about them. */
export function Person({ personId, still }: { personId: string; still?: boolean }) {
  const answer = useRead('read_person', { personId })
  const { go } = useAdmin()
  return (
    <Told answer={answer} shape={<><span className="sx-shape adm-shape-head" /><RowShapes rows={4} /></>} wayOut={{ label: 'Go to People', onClick: () => go('/admin/people') }}>
      {found => <Found {...found} still={still} />}
    </Told>
  )
}

function Found({ person, courses, connections, actions, days, still }: PersonAnswer & { still?: boolean }) {
  const email = person.account?.email
  return (
    <article className="adm-one">
      <header className="adm-who">
        <Face person={person} large />
        <div className="adm-who-words">
          <h2><Named name={nameOf(person)} official={person.official} /><PersonMarks person={person} /></h2>
          <p className="adm-quiet">{[email, `Joined ${onDay(person.joinedAt)}`, person.lastSeenAt && `here ${since(person.lastSeenAt)}`].filter(Boolean).join(' · ')}</p>
        </div>
        {!still && <Doings person={person} connected={connections.length > 0} />}
      </header>
      {person.bannedUntil !== null && (
        <p className="adm-notice" role="note"><b>{person.bannedForever ? 'Banned with no end.' : `Banned until ${onDay(person.bannedUntil)}.`}</b> {person.banReason}</p>
      )}
      <div className="adm-pair">
        <Section title="Days Here" size="small">
          <Days days={days} />
          <p className="adm-quiet">{days.length ? `${counted(days.length, 'day')} of the last 90` : 'Not here in the last 90 days'}{person.lessonsFinished > 0 && `, ${counted(person.lessonsFinished, 'lesson')} finished in all`}</p>
        </Section>
        <Section title="AI Apps" size="small">
          {connections.length === 0 ? <p className="adm-quiet">None connected.</p> : (
            <RowList>
              {connections.map(({ name, scope, channel, since: from, lastUsedAt }) => (
                <Row key={`${name} ${from}`} title={name} meta={lastUsedAt ? `Used ${since(lastUsedAt)}` : `Connected ${since(from)}`} end={<>{scope === 'admin' && <Mark>Admin</Mark>}{channel === 'beta' && <Mark>Beta</Mark>}</>} />
              ))}
            </RowList>
          )}
        </Section>
      </div>
      <Section title="Courses" size="small">
        {courses.length === 0 ? <p className="adm-quiet">None made yet.</p> : <Rows>{courses.map(course => <CourseLine key={course.courseId} course={course} hideMaker />)}</Rows>}
      </Section>
      {actions.length > 0 && <Section title="Record" size="small"><ul className="adm-acts">{actions.map(action => <ActionLine key={action.actionId} action={action} onThis />)}</ul></Section>}
    </article>
  )
}

/** What this admin may do about this account. The server holds the same rules, and has the last word. */
function Doings({ person, connected }: { person: PersonRow; connected: boolean }) {
  const { act, ask, power } = useAdmin()
  const { personId } = person
  const name = nameOf(person)
  // Nobody acts on themselves, and an admin is always out of their own reach: owners by all, admins by all but owners.
  const reachable = person.power === null || (person.power === 'admin' && power === 'owner')
  const owner = reachable && power === 'owner'
  const official = person.name !== null && (person.power === null || power === 'owner')

  if (!reachable && !official) return null
  return (
    <div className="adm-doings">
      {reachable && person.power === null && (person.bannedUntil !== null
        ? <Key size="small" width="words" onClick={() => void act('lift_ban', { personId }, 'Ban lifted')}>Lift Ban</Key>
        : (
          <Key size="small" width="words" tone="danger" data-testid="admin-ban" onClick={() => ask({
            title: `Ban ${name}`, does: 'Ban', name: 'ban_person', input: { personId }, said: `${name} is banned`, reason: true, length: true,
            body: 'They can still learn, but not make, share or use AI. What they published is hidden.',
          })}>Ban</Key>
        ))}
      {official && (
        <Key size="small" width="words" tone="quiet" onClick={() => void act('set_official', { personId, official: !person.official }, person.official ? 'Official check taken away' : 'Official check given')}>
          {person.official ? 'Remove Official' : 'Make Official'}
        </Key>
      )}
      <More>
        {[
          reachable && connected && {
            label: 'Disconnect AI Apps',
            ask: { title: 'Disconnect Their AI Apps', does: 'Disconnect', name: 'disconnect_ai', input: { personId }, said: 'Disconnected', reason: true, body: `Every AI app ${name} connected stops working at once. They can connect them again.` },
          },
          owner && person.power === 'admin' && {
            label: 'Remove Admin',
            ask: { title: `Stop ${name} Being an Admin`, does: 'Stop', name: 'set_admin', input: { personId, admin: false }, said: `${name} is no longer an admin`, body: 'They lose the portal, and their admin AI apps are disconnected.' },
          },
          owner && person.power === null && person.bannedUntil === null && {
            label: 'Make Admin',
            ask: { title: `Make ${name} an Admin`, does: 'Make Admin', calm: true, name: 'set_admin', input: { personId, admin: true }, said: `${name} is an admin`, body: 'They can ban people, take down courses and connect an AI that does the same. They cannot make admins or delete accounts.' },
          },
          owner && person.power === null && {
            label: 'Delete Account', danger: true,
            ask: { title: `Delete ${name}`, does: 'Delete for Good', name: 'erase_person', input: { personId }, said: 'Account deleted', reason: true, write: 'delete', body: 'The account, its courses and its progress are gone for good. This cannot be undone.' },
          },
        ]}
      </More>
    </div>
  )
}

interface Choice { label: string; danger?: boolean; ask: Ask }

/** What is rarely done. It is not there when there is nothing in it. */
function More({ children }: { children: (Choice | false)[] }) {
  const { ask } = useAdmin()
  const [open, setOpen] = useState(false)
  const button = useRef<HTMLButtonElement>(null)
  const choices = children.filter(choice => choice !== false)
  if (!choices.length) return null
  return (
    <span className="adm-menu">
      <Key ref={button} size="small" width="words" tone="quiet" aria-haspopup="menu" aria-expanded={open} data-testid="admin-more" onClick={() => setOpen(now => !now)}>More</Key>
      <MenuPanel open={open} ariaLabel="More" align="start" initialFocus="panel" anchorRef={button} onClose={back => { setOpen(false); if (back) button.current?.focus() }}>
        {choices.map(choice => <MenuItem key={choice.label} danger={choice.danger} onSelect={() => { setOpen(false); ask(choice.ask) }}>{choice.label}</MenuItem>)}
      </MenuPanel>
    </span>
  )
}

/** The last 13 weeks, a column each. A filled square is a day they were here. */
function Days({ days }: { days: string[] }) {
  const here = new Set(days)
  const today = new Date()
  const start = Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate() - today.getUTCDay() - (WEEKS - 1) * 7)
  const last = Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate())
  return (
    <div className="adm-days" role="img" aria-label={`Here on ${counted(days.length, 'day')} of the last 90`}>
      {Array.from({ length: WEEKS * 7 }, (_, at) => {
        const time = start + at * 86_400_000
        const day = new Date(time).toISOString().slice(0, 10)
        return <i key={day} data-here={here.has(day) || undefined} data-later={time > last || undefined} title={time > last ? undefined : calendarDay(day, true)} />
      })}
    </div>
  )
}
