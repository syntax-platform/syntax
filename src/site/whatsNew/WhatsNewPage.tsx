import { useState } from 'react'
import { getChannel, type SyntaxChannel } from '../core/channel'
import { switchChannel } from '../core/channelPreference'
import { Key } from '../ui/key'
import { SearchBox } from '../ui/searchBox'
import { byDay, CHANGES, isLarge, latestChangeForChannel, type Change, type ChangeDay } from './changes'
import { labelOf } from './banner/choose'
import { dayName, UpdateBanner, UpdateMeta, UpdateParts, UpdateRow } from './Update'
import { useSeenOnScreen } from './whatsNewState'
import './whatsNew.css'

export interface WhatsNewPageProps {
  channel?: SyntaxChannel
  /** Where Try It on Beta goes instead of leaving the page; tests use it. */
  onTryBeta?: (url: string) => void
}

const ROWS = 8

const saysAll = (change: Change, words: readonly string[]) => {
  const said = [change.name, change.version, labelOf(change).label, change.intro, dayName(change.date), ...change.parts.flatMap(part => [part.title, ...part.points.flatMap(point => [point.lead, point.text])])].join(' ').toLowerCase()
  return words.every(word => said.includes(word))
}

/**
 * Every version of Syntax on a sheet over the picture that Syntax stands in: the newest told in full, then a day at a
 * time, each with its largest update and the small ones as lines that fold out. On Stable, what is only on Beta leads there.
 */
export function WhatsNewPage({ channel = getChannel(), onTryBeta }: WhatsNewPageProps) {
  const [search, setSearch] = useState('')
  useSeenOnScreen(true, channel)
  const tryBeta = channel === 'stable' ? () => switchChannel('beta', { source: 'settings', navigate: onTryBeta }) : undefined

  const latest = latestChangeForChannel(channel)
  const words = search.toLowerCase().split(/\s+/).filter(Boolean)
  const searching = words.length > 0
  const days = byDay(searching ? CHANGES.filter(change => saysAll(change, words)) : CHANGES.filter(change => change !== latest))

  return (
    <div className="sx-news-page" data-testid="page-whats-new">
      <h1>What's New</h1>
      <div className="sx-news-sheet">
        {latest && !searching && (
          <section className="sx-news-row" data-testid="whats-new-latest" data-version={latest.version}>
            <h2 className="sx-news-day">Latest</h2>
            <article className="sx-news-latest">
              <UpdateBanner change={latest} large />
              <div className="sx-news-told">
                <UpdateMeta change={latest} day />
                <h3 className="sx-news-name">{latest.name}</h3>
                {latest.intro && <p className="sx-news-intro">{latest.intro}</p>}
                <UpdateParts change={latest} />
              </div>
            </article>
          </section>
        )}
        <SearchBox className="sx-news-search" value={search} onChange={setSearch} label="Search Updates" testId="whats-new-search" />
        {days.map(day => <Day key={day.date} day={day} whole={searching} onTryBeta={tryBeta} />)}
        {!days.length && <p className="sx-news-none" role="status">No update says that.</p>}
      </div>
    </div>
  )
}

function Day({ day, whole, onTryBeta }: { day: ChangeDay; whole: boolean; onTryBeta?: () => void }) {
  const [all, setAll] = useState(false)
  // The large ones are never the ones left out.
  const more = whole ? 0 : day.changes.slice(ROWS).filter(change => !isLarge(change)).length
  const shown = all || more < 2 ? day.changes : day.changes.filter((change, i) => i < ROWS || isLarge(change))
  return (
    <section className="sx-news-row" data-testid="whats-new-day">
      <h2 className="sx-news-day"><time dateTime={day.date}>{dayName(day.date)}</time></h2>
      <div>
        <ul className="sx-deck">
          {shown.map(change => <UpdateRow key={change.id} change={change} onTryBeta={onTryBeta} />)}
        </ul>
        {more > 1 && (
          <Key className="sx-news-all" size="small" width="words" tone="quiet" aria-expanded={all} data-testid="whats-new-day-all" onClick={() => setAll(!all)}>
            {all ? 'Show Less' : `Show ${more} More`}
          </Key>
        )}
      </div>
    </section>
  )
}
