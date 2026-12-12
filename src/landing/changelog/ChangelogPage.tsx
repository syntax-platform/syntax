// The changelog: every change merged into Syntax, newest first, read live from GitHub (N60 item 5).
// A date rail on the left, each day's changes on the right, and the work a learner never sees
// folded away under each day.
import { useMemo, useState } from 'react'
import { ChevronDown } from 'lucide-react'
import {
  KIND_LABEL,
  formatDay,
  groupByDay,
  readPulls,
  type ChangeItem,
  type ChangeKind,
  type MergedPull,
} from '../shared/changelogModel'
import { readLive, usePulls } from '../shared/github'
import { GITHUB_PULLS_URL, GITHUB_REPO } from '../shared/links'
import { SiteFooter } from '../shared/SiteFooter'
import { SiteHeader } from '../shared/SiteHeader'
import './changelog.css'

type Filter = 'all' | Exclude<ChangeKind, 'behind'>
const FILTERS: Filter[] = ['all', 'new', 'fixed', 'better', 'faster']

function Item({ item }: { item: ChangeItem }) {
  return (
    <li className="cl-item">
      {item.kind !== 'behind' && (
        <span className="lp-kind" data-kind={item.kind}>
          {KIND_LABEL[item.kind]}
        </span>
      )}
      <span className="cl-item-text">
        <a href={item.url} target="_blank" rel="noreferrer">
          {item.text}
        </a>
        {item.area && <span className="cl-area">{item.area}</span>}
      </span>
    </li>
  )
}

/** How many changes a day shows before "Show all", so a busy day does not bury the days after it. */
export const DAY_CAP = 8

function DayItems({ items }: { items: ChangeItem[] }) {
  const [all, setAll] = useState(false)
  const visible = all ? items : items.slice(0, DAY_CAP)
  return (
    <>
      <ul className="cl-items">
        {visible.map(item => (
          <Item key={item.number} item={item} />
        ))}
      </ul>
      {!all && items.length > DAY_CAP && (
        <button type="button" className="lp-text-btn cl-show-all" onClick={() => setAll(true)}>
          Show all {items.length} changes from this day
        </button>
      )}
    </>
  )
}

export function ChangelogPage() {
  const first = usePulls(1)
  const [older, setOlder] = useState<MergedPull[]>([])
  const [olderPage, setOlderPage] = useState(1)
  const [olderState, setOlderState] = useState<'idle' | 'loading' | 'done' | 'failed'>('idle')
  const [filter, setFilter] = useState<Filter>('all')

  const pulls = useMemo(() => (first.state === 'ready' ? [...first.value, ...older] : []), [first, older])
  const days = useMemo(() => groupByDay(pulls), [pulls])
  const shown = days
    .map(day => ({ ...day, items: filter === 'all' ? day.items : day.items.filter(i => i.kind === filter) }))
    .filter(day => day.items.length > 0 || (filter === 'all' && day.behind.length > 0))

  const loadOlder = async () => {
    const page = olderPage + 1
    setOlderState('loading')
    const next = await readLive(
      `pulls.${page}`,
      `/repos/${GITHUB_REPO}/pulls?state=closed&base=next&sort=updated&direction=desc&per_page=100&page=${page}`,
      readPulls,
    )
    if (next.state !== 'ready') {
      setOlderState('failed')
      return
    }
    setOlder(prev => [...prev, ...next.value.filter(p => !prev.some(q => q.number === p.number))])
    setOlderPage(page)
    setOlderState(next.value.length === 0 ? 'done' : 'idle')
  }

  return (
    <div className="lp-page">
      <a className="lp-skip" href="#main">
        Skip to the changes
      </a>
      <SiteHeader current="changelog" />
      <main id="main" className="cl-main">
        <div className="lp-section-inner">
          <h1 className="lp-h1 cl-title">Changelog</h1>
          <p className="lp-sub cl-lead">
            Every change to Syntax, newest first. The list comes straight from GitHub, so nobody has to keep it up to date by
            hand.
          </p>

          <div className="lp-chips cl-filters" role="radiogroup" aria-label="Show">
            {FILTERS.map(f => (
              <button
                key={f}
                type="button"
                role="radio"
                aria-checked={filter === f}
                className="lp-chip"
                onClick={() => setFilter(f)}
              >
                {f !== 'all' && <span className="lp-kind-dot" data-kind={f} aria-hidden="true" />}
                {f === 'all' ? 'All' : KIND_LABEL[f]}
              </button>
            ))}
          </div>

          {first.state === 'loading' && (
            <div className="cl-days" aria-busy="true" aria-label="Loading the changes">
              {[0, 1, 2].map(i => (
                <div key={i} className="cl-day">
                  <div className="cl-rail">
                    <span className="cl-skel" style={{ width: 120 }} />
                  </div>
                  <div className="cl-body">
                    <span className="cl-skel" style={{ width: '70%' }} />
                    <span className="cl-skel" style={{ width: '52%' }} />
                    <span className="cl-skel" style={{ width: '61%' }} />
                  </div>
                </div>
              ))}
            </div>
          )}

          {first.state === 'failed' && (
            <div className="cl-state">
              <p className="cl-state-title">GitHub could not be reached just now.</p>
              <p className="lp-quiet">
                The changes are always on GitHub too. <a href={GITHUB_PULLS_URL}>See them there</a>.
              </p>
            </div>
          )}

          {first.state === 'ready' && (
            <>
              {first.stale && (
                <p className="lp-quiet cl-stale">
                  GitHub is busy, so this is the list from{' '}
                  {new Date(first.at).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })}.
                </p>
              )}
              {shown.length === 0 ? (
                <div className="cl-state">
                  <p className="cl-state-title">Nothing of this kind yet.</p>
                </div>
              ) : (
                <ol className="cl-days">
                  {shown.map(day => (
                    <li key={day.day} className="cl-day">
                      <div className="cl-rail">
                        <span className="cl-dot" aria-hidden="true" />
                        <h2 className="cl-date">{formatDay(day.day)}</h2>
                      </div>
                      <div className="cl-body">
                        {day.items.length > 0 && <DayItems key={filter} items={day.items} />}
                        {filter === 'all' && day.behind.length > 0 && (
                          <details className="cl-behind">
                            <summary>
                              <ChevronDown size={16} aria-hidden="true" className="cl-chev" />
                              Behind the scenes
                              <span className="cl-count">{day.behind.length}</span>
                            </summary>
                            <ul className="cl-items">
                              {day.behind.map(item => (
                                <Item key={item.number} item={item} />
                              ))}
                            </ul>
                          </details>
                        )}
                      </div>
                    </li>
                  ))}
                </ol>
              )}
              <div className="cl-more">
                {olderState === 'done' ? (
                  <p className="lp-quiet">That is everything so far.</p>
                ) : (
                  <button type="button" className="lp-btn lp-btn-outline" onClick={loadOlder} disabled={olderState === 'loading'}>
                    <span className="lp-btn-face">{olderState === 'loading' ? 'Loading' : 'Show Older Changes'}</span>
                  </button>
                )}
                {olderState === 'failed' && (
                  <p className="lp-quiet">
                    The older changes could not be loaded. <a href={GITHUB_PULLS_URL}>See them on GitHub</a>.
                  </p>
                )}
              </div>
            </>
          )}
        </div>
      </main>
      <SiteFooter />
    </div>
  )
}
