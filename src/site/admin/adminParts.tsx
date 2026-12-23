// The portal's own small parts.
import { useEffect, useState, type ReactNode } from 'react'
import type { ActionRow, CourseRow, PersonRow } from './contract'
import { InitialPicture } from '../profile/InitialPicture'
import { OfficialMark } from '../components/OfficialMark'
import { HUE_BASE_HEX } from '../pixelCards/palette'
import type { CourseCoverHue } from '../library/libraryModel'
import { Button } from '../ui/action'
import { Arrive } from '../ui/loading'
import { pressLink } from '../ui/page'
import { StateBlock } from '../ui/state'
import { refreshAdmin, type Answer } from './adminData'
import { useAdmin } from './AdminHost'
import { coursePath, personPath } from './adminPath'
import { Line } from './Panes'
import { atTime, counted, didWhat, nameOf, since } from './adminWords'

const HUES = Object.keys(HUE_BASE_HEX) as CourseCoverHue[]
/** One person is one colour everywhere in the portal. */
const hueOf = (id: string) => HUES[[...id].reduce((sum, letter) => (sum * 31 + letter.charCodeAt(0)) >>> 0, 7) % HUES.length]!

export function Face({ person, large }: { person: Pick<PersonRow, 'personId' | 'name' | 'account'>; large?: boolean }) {
  const [broken, setBroken] = useState(false)
  const picture = person.account?.picture
  return (
    <span className="adm-face" data-large={large || undefined}>
      {picture && !broken
        ? <img src={picture} alt="" referrerPolicy="no-referrer" onError={() => setBroken(true)} />
        : <InitialPicture name={nameOf(person)} colour={hueOf(person.personId)} />}
    </span>
  )
}

export const Mark = ({ tone, children }: { tone?: 'bad' | 'wait'; children: ReactNode }) => <span className="adm-mark" data-tone={tone}>{children}</span>

export function PersonMarks({ person }: { person: PersonRow }) {
  return (
    <>
      {person.power && <Mark>{person.power === 'owner' ? 'Owner' : 'Admin'}</Mark>}
      {person.bannedUntil !== null && <Mark tone="bad">Banned</Mark>}
    </>
  )
}

export const CourseMarks = ({ course }: { course: CourseRow }) => (
  <>
    {course.status === 'taken_down' && <Mark tone="bad">Taken Down</Mark>}
    {course.waiting && <Mark tone="wait">New Release</Mark>}
    {course.status === 'draft' && <Mark>Draft</Mark>}
  </>
)

/** A name, with the official check after it. */
export const Named = ({ name, official }: { name: string; official?: boolean }) => (
  <span className="adm-named"><span>{name}</span>{official && <OfficialMark size={16} />}</span>
)

export function PersonLine({ person }: { person: PersonRow }) {
  return (
    <Line
      to={personPath(person.personId)}
      icon={<Face person={person} />}
      title={<Named name={nameOf(person)} official={person.official} />}
      meta={person.lastSeenAt ? `Here ${since(person.lastSeenAt)}` : 'Not here yet'}
      end={<PersonMarks person={person} />}
      testId="admin-person"
    />
  )
}

export function CourseLine({ course, hideMaker }: { course: CourseRow; hideMaker?: boolean }) {
  const by = course.maker.name ?? 'a maker with no name'
  return (
    <Line
      to={coursePath(course.courseId)}
      title={<Named name={course.name} official={course.maker.official} />}
      meta={[hideMaker ? null : by, course.learners > 0 ? counted(course.learners, 'learner') : null, since(course.publishedAt ?? course.updatedAt)].filter(Boolean).join(' · ')}
      end={<CourseMarks course={course} />}
      testId="admin-course"
    />
  )
}

/** One line of the record. */
export function ActionLine({ action, onThis, brief }: { action: ActionRow; onThis?: boolean; brief?: boolean }) {
  const { act, go } = useAdmin()
  const { before, name, after } = didWhat(action)
  const to = action.target.kind === 'person' && action.action !== 'erase_person' ? personPath(action.target.id) : action.target.kind === 'course' ? coursePath(action.target.id) : null
  const who = action.byHand ? (action.mine ? 'You' : action.admin) : action.aiName ?? 'An AI'
  return (
    <li className="adm-act" data-undone={action.undone || undefined} data-testid="admin-action">
      <div className="adm-act-words">
        <p>
          <b>{who}</b> {before} {to && !onThis ? <a href={to} onClick={event => pressLink(event, () => go(to))}>{name}</a> : <b>{name}</b>}{after && ` ${after}`}
        </p>
        {brief ? <p className="adm-quiet">{since(action.at)}</p> : (
          <p className="adm-quiet">
            {[onThis ? since(action.at) : atTime(action.at), action.byHand ? action.aiName && `${action.aiName} asked` : `for ${action.mine ? 'you' : action.admin}`, action.undone && 'undone'].filter(Boolean).join(' · ')}
          </p>
        )}
        {action.reason && !brief && <p className="adm-act-why">{action.reason}</p>}
      </div>
      {action.canUndo && !brief && <Button variant="quiet" size="compact" onClick={() => void act('undo_action', { actionId: action.actionId }, 'Undone')}>Undo</Button>}
    </li>
  )
}

/** Rows that are not there yet, at their real height. */
export const RowShapes = ({ rows = 6 }: { rows?: number }) => (
  <div className="adm-shapes">{Array.from({ length: rows }, (_, at) => <span key={at} className="sx-shape" />)}</div>
)

/** What the server was asked for, once it is here. */
export function Told<T>({ answer, shape, wayOut, children }: { answer: Answer<T>; shape?: ReactNode; wayOut?: { label: string; onClick: () => void }; children: (value: T) => ReactNode }) {
  return (
    <Arrive state={answer.state} shape={shape ?? <RowShapes />} label="Loading" onTryAgain={refreshAdmin} problem={{ title: 'This Could Not Be Loaded', description: answer.say, wayOut }}>
      {() => (answer.value === undefined ? null : children(answer.value))}
    </Arrive>
  )
}

interface ListOf<T> { state: Answer<unknown>['state']; say?: string; items: T[]; more?: () => void; loading: boolean }

export function LongList<T>({ list, empty, children }: { list: ListOf<T>; empty: { title: string; description?: string; art?: 'empty' | 'search' }; children: (items: T[]) => ReactNode }) {
  return (
    <Told answer={{ value: list.state === 'here' ? list.items : undefined, state: list.state, say: list.say }}>
      {items => items.length === 0
        ? <StateBlock compact art={empty.art ?? 'empty'} title={empty.title} description={empty.description} />
        : (
          <>
            {children(items)}
            {(list.more || list.loading) && <Button className="adm-more" disabled={list.loading} onClick={list.more}>{list.loading ? 'Loading' : 'Show More'}</Button>}
          </>
        )}
    </Told>
  )
}

export const Rows = ({ children }: { children: ReactNode }) => <div className="adm-lines">{children}</div>

/** Words being looked for, once the person has stopped typing for a moment. */
export function useSettled(words: string): string {
  const [settled, setSettled] = useState(words)
  useEffect(() => {
    const timer = window.setTimeout(() => setSettled(words), words ? 220 : 0)
    return () => window.clearTimeout(timer)
  }, [words])
  return settled.trim()
}
