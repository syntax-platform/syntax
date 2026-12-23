import { useState } from 'react'
import { ArrowDown, ArrowUp, ChevronRight } from 'lucide-react'
import type { Compared, OverviewAnswer } from './contract'
import { pressLink, Section } from '../ui/page'
import { CapsuleControl } from '../ui/tabs/CapsuleControl'
import { useRead } from './adminData'
import { useAdmin } from './AdminHost'
import { Told } from './adminParts'
import { count, counted, lasting, moved, size } from './adminWords'
import { DayChart } from './DayChart'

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

export function Overview() {
  const [span, setSpan] = useState<Span>('30')
  const [figure, setFigure] = useState<FigureKey>('active')
  const answer = useRead('overview', { days: Number(span) })
  const shown = FIGURES.find(({ key }) => key === figure)!
  return (
    <Told answer={answer} shape={<><span className="sx-shape adm-shape-head" /><span className="sx-shape adm-shape-chart" /></>}>
      {overview => (
        <>
          <p className="adm-today"><strong>{count(overview.people.today)}</strong> {overview.people.today === 1 ? 'person' : 'people'} here today</p>
          <Waiting waiting={overview.waiting} />
          <div className="adm-story">
            <div className="adm-figures" role="group" aria-label="What the Chart Shows">
              {FIGURES.map(({ key, label, of }) => (
                <button key={key} type="button" className="adm-figure" aria-pressed={key === figure} onClick={() => setFigure(key)} data-testid={`admin-figure-${key}`}>
                  <span className="adm-figure-label">{label}</span>
                  <span className="adm-figure-number">{count(of(overview).now)}</span>
                  <Moved of={of(overview)} days={span} />
                </button>
              ))}
            </div>
            <DayChart
              label={shown.label}
              days={overview.days.map(day => ({ day: day.day, value: day[figure] }))}
              say={value => counted(value, shown.one, shown.many)}
              control={<CapsuleControl size="small" choices={SPANS} value={span} onChange={setSpan} ariaLabel="How Far Back" testId="admin-span" />}
            />
          </div>
          <div className="adm-pair">
            <Section title="Most Learned">
              <Ranked
                items={overview.top.map(({ courseId, name, people }) => ({ key: courseId, name, value: people }))}
                say={value => counted(value, 'person', 'people')}
                none="Nobody has finished a lesson yet."
              />
            </Section>
            <Section title="AI Apps">
              <Ranked
                items={overview.ai.apps.map(({ name, people }) => ({ key: name, name, value: people }))}
                say={value => counted(value, 'person', 'people')}
                none="Nobody has connected an AI app yet."
              />
            </Section>
          </div>
          <Section title="All of Syntax">
            <dl className="adm-facts">
              <Fact name="Accounts" value={count(overview.people.total)} />
              <Fact name="Makers" value={count(overview.people.makers)} />
              <Fact name="Published" value={count(overview.courses.published)} />
              <Fact name="Drafts" value={count(overview.courses.drafts)} />
              <Fact name="AI Connections" value={count(overview.ai.connected)} />
              <Fact name="Banned" value={count(overview.people.banned)} />
            </dl>
          </Section>
          <Section title="Server">
            <dl className="adm-facts">
              <Fact name="Running for" value={lasting(overview.server.upSeconds)} />
              <Fact name="Database" value={size(overview.server.databaseBytes)} />
              <Fact name="Memory" value={size(overview.server.memoryBytes)} />
              {overview.server.commit && <Fact name="Version" value={overview.server.commit.slice(0, 7)} />}
            </dl>
          </Section>
        </>
      )}
    </Told>
  )
}

const Fact = ({ name, value }: { name: string; value: string }) => <div><dt>{name}</dt><dd>{value}</dd></div>

/** What needs an admin, on the first screen, and nothing at all when nothing does. */
function Waiting({ waiting }: { waiting: OverviewAnswer['waiting'] }) {
  const { go } = useAdmin()
  const parts = [
    waiting.requests && counted(waiting.requests, 'request from an AI', 'requests from AIs'),
    waiting.courses && counted(waiting.courses, 'new release'),
    waiting.reports && counted(waiting.reports, 'problem'),
  ].filter(Boolean)
  if (!parts.length) return null
  return (
    <a className="adm-waiting" href="/admin/inbox" onClick={event => pressLink(event, () => go('/admin/inbox'))} data-testid="admin-waiting">
      <span><b>Waiting for You</b> {parts.join(', ')}</span>
      <ChevronRight size={20} strokeWidth={2} aria-hidden="true" />
    </a>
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
