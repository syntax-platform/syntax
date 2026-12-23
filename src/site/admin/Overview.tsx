import { ArrowDown, ArrowUp } from 'lucide-react'
import type { Compared, OverviewAnswer } from './contract'
import { pressLink, Section } from '../ui/page'
import { CapsuleControl } from '../ui/tabs/CapsuleControl'
import { useList, useRead, useView } from './adminData'
import { useAdmin } from './AdminHost'
import { ActionLine, LongList, Rows, Told } from './adminParts'
import { count, counted, lasting, moved, size } from './adminWords'
import { DayChart } from './DayChart'
import { WaitLine } from './Inbox'
import { useWaiting } from './waiting'

const WAITS = 5
const ACTIONS = 4

const SPANS = [
  { value: '7', label: '7 Days' },
  { value: '30', label: '30 Days' },
  { value: '90', label: '90 Days' },
] as const
type Span = (typeof SPANS)[number]['value']

/** The numbers with a story day by day. The chosen one is drawn under them. */
const FIGURES = [
  { key: 'active', label: 'People Here', one: 'person', many: 'people', of: (o: OverviewAnswer) => o.people.active },
  { key: 'joined', label: 'Joined', one: 'person', many: 'people', of: (o: OverviewAnswer) => o.people.joined },
  { key: 'lessons', label: 'Lessons', one: 'lesson', many: 'lessons', of: (o: OverviewAnswer) => o.lessons },
] as const
type FigureKey = (typeof FIGURES)[number]['key']

function Moved({ of, days }: { of: Compared; days: string }) {
  const by = moved(of)
  if (by === null || by === 0) return null
  const Arrow = by > 0 ? ArrowUp : ArrowDown
  return (
    <span className="adm-moved" title={`${count(of.before)} in the ${days} days before`}>
      <Arrow size={14} strokeWidth={2.4} aria-label={by > 0 ? 'Up' : 'Down'} />{count(Math.abs(by))}%
    </span>
  )
}

/** How Syntax is doing, on one screen: the days, what needs an admin, and what was just done. */
export function Overview() {
  const [span, setSpan] = useView<Span>('span', '30')
  const [figure, setFigure] = useView<FigureKey>('figure', 'active')
  const answer = useRead('overview', { days: Number(span) }, true)
  const shown = FIGURES.find(({ key }) => key === figure)!
  return (
    <div className="adm-over">
      <div className="adm-main">
        <Told answer={answer} shape={<><span className="sx-shape adm-shape-head" /><span className="sx-shape adm-shape-chart" /></>}>
          {overview => (
            <>
              <section className="adm-stage" aria-label="Day by Day">
                <header>
                  <p className="adm-today"><strong>{count(overview.people.today)}</strong> {overview.people.today === 1 ? 'person' : 'people'} here today</p>
                  <CapsuleControl size="small" choices={SPANS} value={span} onChange={setSpan} ariaLabel="How Far Back" testId="admin-span" />
                </header>
                <div className="adm-figures" role="group" aria-label="What the Chart Shows">
                  {FIGURES.map(({ key, label, of }) => (
                    <button key={key} type="button" className="adm-figure" aria-pressed={key === figure} onClick={() => setFigure(key)} data-testid={`admin-figure-${key}`}>
                      <span className="adm-figure-label">{label}</span>
                      <span className="adm-figure-number">{count(of(overview).now)}</span>
                      <Moved of={of(overview)} days={span} />
                    </button>
                  ))}
                </div>
                <DayChart label={shown.label} days={overview.days.map(day => ({ day: day.day, value: day[figure] }))} say={value => counted(value, shown.one, shown.many)} />
              </section>
              <div className="adm-halves">
                <Section title="Most Learned" size="small">
                  <Ranked
                    items={overview.top.map(({ courseId, name, people }) => ({ key: courseId, name, value: people }))}
                    say={value => counted(value, 'person', 'people')}
                    none="Nobody has finished a lesson yet."
                  />
                </Section>
                <Section title="AI Apps" size="small">
                  <Ranked
                    items={overview.ai.apps.map(({ name, people }) => ({ key: name, name, value: people }))}
                    say={value => counted(value, 'person', 'people')}
                    none="Nobody has connected an AI app yet."
                  />
                </Section>
              </div>
              <dl className="adm-facts">
                <Fact name="Accounts" value={count(overview.people.total)} />
                <Fact name="Makers" value={count(overview.people.makers)} />
                <Fact name="Published" value={count(overview.courses.published)} />
                <Fact name="Drafts" value={count(overview.courses.drafts)} />
                <Fact name="Banned" value={count(overview.people.banned)} />
                <Fact name="Server Up" value={lasting(overview.server.upSeconds)} />
                <Fact name="Database" value={size(overview.server.databaseBytes)} />
                <Fact name="Memory" value={size(overview.server.memoryBytes)} />
              </dl>
            </>
          )}
        </Told>
      </div>
      <aside className="adm-rail">
        <Waiting />
        <Done />
      </aside>
    </div>
  )
}

const Fact = ({ name, value }: { name: string; value: string }) => <div><dt>{name}</dt><dd>{value}</dd></div>

/** What needs an admin, ready to open. */
function Waiting() {
  const { go } = useAdmin()
  const waiting = useWaiting()
  return (
    <section className="adm-side" aria-label="Waiting for You" data-testid="admin-waiting">
      <h2>Waiting for You {waiting.total > 0 && <span>{count(waiting.total)}</span>}</h2>
      {waiting.state === 'here' && waiting.total === 0 ? <p className="adm-quiet">Nothing. All is looked at.</p> : (
        <LongList list={{ ...waiting, more: undefined }} empty={{ title: 'Nothing Is Waiting' }}>
          {items => <Rows>{items.slice(0, WAITS).map(wait => <WaitLine key={wait.id} wait={wait} />)}</Rows>}
        </LongList>
      )}
      {waiting.total > WAITS && <a className="adm-all" href="/admin/inbox" onClick={event => pressLink(event, () => go('/admin/inbox'))}>See All</a>}
    </section>
  )
}

/** The end of the record. */
function Done() {
  const { go } = useAdmin()
  const list = useList('list_actions', {}, action => action.actionId)
  if (list.state === 'here' && !list.total) return null
  return (
    <section className="adm-side" aria-label="Just Done">
      <h2>Just Done</h2>
      <LongList list={{ ...list, more: undefined }} empty={{ title: 'Nothing Yet' }}>
        {items => <ul className="adm-acts" data-brief="">{items.slice(0, ACTIONS).map(action => <ActionLine key={action.actionId} action={action} brief />)}</ul>}
      </LongList>
      <a className="adm-all" href="/admin/record" onClick={event => pressLink(event, () => go('/admin/record'))}>See the Record</a>
    </section>
  )
}

function Ranked({ items, say, none }: { items: { key: string; name: string; value: number }[]; say: (value: number) => string; none: string }) {
  if (!items.length) return <p className="adm-quiet">{none}</p>
  const most = Math.max(...items.map(item => item.value))
  return (
    <ol className="adm-ranked">
      {items.map(({ key, name, value }) => (
        <li key={key}>
          <span className="adm-ranked-name">{name}</span>
          <span className="adm-ranked-value">{say(value)}</span>
          <span className="adm-ranked-bar" style={{ width: `${Math.max(1, (value / most) * 100)}%` }} aria-hidden="true" />
        </li>
      ))}
    </ol>
  )
}
